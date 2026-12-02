import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { seedDatabase } from '../src/utils/seedData.js';
import { generateToken } from '../src/utils/jwt.js';
import { clearRateLimits } from '../src/middleware/rateLimitMiddleware.js';

let mongod;
let server;
let baseUrl;

let adminToken;
let teacherToken;
let otherTeacherToken;
let learnerToken;
let learner2Token;

let adminUser;
let teacherUser;
let learnerUser;
let learner2User;
let seededVideoId;

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, json };
}

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await seedDatabase();

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });

  const login = async (email, password) => {
    const res = await api('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    assert.equal(res.status, 200, `Login failed for ${email}`);
    return res.json.data;
  };

  const adminLogin = await login('admin@skillwave.edu', 'Admin@123');
  adminToken = adminLogin.token;
  adminUser = adminLogin.user;

  const teacherLogin = await login('teacher@skillwave.edu', 'Teacher@123');
  teacherToken = teacherLogin.token;
  teacherUser = teacherLogin.user;

  const learnerLogin = await login('learner@skillwave.edu', 'Learner@123');
  learnerToken = learnerLogin.token;
  learnerUser = learnerLogin.user;

  const reg2 = await api('/auth/register', {
    method: 'POST',
    body: {
      name: 'Learner Two',
      email: 'learner2@skillwave.edu',
      password: 'Password@123',
      role: 'admin', // should be ignored for public registration
    },
  });
  assert.equal(reg2.status, 201);
  assert.equal(reg2.json.data.user.role, 'learner');
  learner2Token = reg2.json.data.token;
  learner2User = reg2.json.data.user;

  const otherTeacherReg = await api('/auth/register', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Other Teacher',
      email: 'teacher2@skillwave.edu',
      password: 'Password@123',
      role: 'teacher',
    },
  });
  assert.equal(otherTeacherReg.status, 201);
  assert.equal(otherTeacherReg.json.data.user.role, 'teacher');
  otherTeacherToken = otherTeacherReg.json.data.token;

  const videosRes = await api('/videos', { token: learnerToken });
  assert.equal(videosRes.status, 200);
  assert.ok(videosRes.json.data.length > 0);
  seededVideoId = videosRes.json.data[0].id;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

test('BUG-002 & BUG-006: IDOR protection and admin self-demotion guard', async () => {
  const idorUser = await api(`/users/${learner2User._id}`, { token: learnerToken });
  assert.equal(idorUser.status, 403);

  const idorPrefs = await api(`/users/${learner2User._id}/preferences`, { token: learnerToken });
  assert.equal(idorPrefs.status, 403);

  const selfDemote = await api(`/users/${adminUser._id}`, {
    method: 'PUT',
    token: adminToken,
    body: { role: 'learner', status: 'Suspended' },
  });
  assert.equal(selfDemote.status, 400);
});

test('BUG-012: Concurrent video like toggles remain atomic', async () => {
  const before = await api(`/videos/${seededVideoId}?incrementView=false`, { token: learner2Token });
  const baseLikes = before.json.data.likeCount;
  const baseUsersLen = before.json.data.likedUsers.length;

  const [r1, r2, r3] = await Promise.all([
    api(`/videos/${seededVideoId}/like`, { method: 'POST', token: learner2Token }),
    api(`/videos/${seededVideoId}/like`, { method: 'POST', token: learner2Token }),
    api(`/videos/${seededVideoId}/like`, { method: 'POST', token: learner2Token }),
  ]);
  assert.equal(r1.status, 200);
  assert.equal(r2.status, 200);
  assert.equal(r3.status, 200);

  const video = await api(`/videos/${seededVideoId}?incrementView=false`, { token: learner2Token });
  assert.equal(video.status, 200);
  const userEntries = video.json.data.likedUsers.filter(
    (u) => u.userId?.toString() === learner2User._id.toString() || u.email === learner2User.email
  );
  assert.ok(userEntries.length <= 1, 'User should appear at most once in likedUsers');
  assert.equal(
    video.json.data.likeCount - baseLikes,
    video.json.data.likedUsers.length - baseUsersLen
  );
});

test('BUG-015: Integer ratings 1-5 and incrementView=false', async () => {
  const badRating = await api(`/videos/${seededVideoId}/rate`, {
    method: 'POST',
    token: learnerToken,
    body: { rating: 3.5 },
  });
  assert.equal(badRating.status, 400);

  const goodRating = await api(`/videos/${seededVideoId}/rate`, {
    method: 'POST',
    token: learnerToken,
    body: { rating: 5 },
  });
  assert.equal(goodRating.status, 200);

  const v1 = await api(`/videos/${seededVideoId}?incrementView=false`, { token: learnerToken });
  const viewsBefore = v1.json.data.views;
  const v2 = await api(`/videos/${seededVideoId}?incrementView=false`, { token: learnerToken });
  assert.equal(v2.json.data.views, viewsBefore);
});

test('BUG-011 & BUG-013: Report RBAC, admin-wide reports, and comment delete videoId check', async () => {
  const reportRes = await api(`/videos/${seededVideoId}/report`, {
    method: 'POST',
    token: learnerToken,
    body: { reason: 'Audio sync issue' },
  });
  assert.equal(reportRes.status, 201);
  const reportId = reportRes.json.data._id;

  const learnerReports = await api('/reports', { token: learnerToken });
  assert.equal(learnerReports.status, 403);

  const otherTeacherReports = await api(`/videos/${seededVideoId}/reports`, {
    token: otherTeacherToken,
  });
  assert.equal(otherTeacherReports.status, 403);

  const ownerTeacherReports = await api(`/videos/${seededVideoId}/reports`, {
    token: teacherToken,
  });
  assert.equal(ownerTeacherReports.status, 200);
  assert.ok(ownerTeacherReports.json.data.length >= 1);

  const adminReports = await api('/reports', { token: adminToken });
  assert.equal(adminReports.status, 200);
  assert.ok(adminReports.json.data.some((r) => r.id === reportId));

  const patchReport = await api(`/reports/${reportId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'Reviewed' },
  });
  assert.equal(patchReport.status, 200);
  assert.equal(patchReport.json.data.status, 'Reviewed');

  const commentRes = await api(`/videos/${seededVideoId}/comments`, {
    method: 'POST',
    token: learnerToken,
    body: { comment: 'Great video!' },
  });
  assert.equal(commentRes.status, 201);
  const commentId = commentRes.json.data.id || commentRes.json.data._id;

  const wrongVideoId = new mongoose.Types.ObjectId().toString();
  const wrongDelete = await api(`/videos/${wrongVideoId}/comments/${commentId}`, {
    method: 'DELETE',
    token: learnerToken,
  });
  assert.equal(wrongDelete.status, 404);

  const validDelete = await api(`/videos/${seededVideoId}/comments/${commentId}`, {
    method: 'DELETE',
    token: learnerToken,
  });
  assert.equal(validDelete.status, 200);
});

test('BUG-019: Event RSVP rejects closed/cancelled events', async () => {
  const closedEvent = await api('/events', {
    method: 'POST',
    token: teacherToken,
    body: {
      title: 'Past Deadline Event',
      description: 'Should block RSVP',
      eventDate: new Date(Date.now() + 86400000).toISOString(),
      registrationClosingDate: new Date(Date.now() - 86400000).toISOString(),
      eventType: 'Workshop',
      mode: 'Online',
      location: 'Zoom',
      organizedBy: 'SkillWave',
    },
  });
  assert.equal(closedEvent.status, 201);

  const rsvp = await api(`/events/${closedEvent.json.data.id}/rsvp`, {
    method: 'POST',
    token: learnerToken,
  });
  assert.equal(rsvp.status, 400);
});

test('BUG-023, BUG-024 & BUG-025: ReDoS-safe search, pagination clamp, and schema bounds', async () => {
  const redos = await api('/videos?search=' + encodeURIComponent('([a-z+)+$'), {
    token: learnerToken,
  });
  assert.equal(redos.status, 200);

  const paged = await api('/users?page=-5&limit=9999', { token: adminToken });
  assert.equal(paged.status, 200);

  const emptyRoadmap = await api('/roadmaps', {
    method: 'POST',
    token: learnerToken,
    body: {},
  });
  assert.equal(emptyRoadmap.status, 400);

  const oversizedRoadmap = await api('/roadmaps', {
    method: 'POST',
    token: learnerToken,
    body: {
      title: 'x'.repeat(250),
      topic: 'React',
      roadmap: { phases: [{ title: 'Phase 1', steps: [] }] },
    },
  });
  assert.equal(oversizedRoadmap.status, 400);
});

test('BUG-026: AI auth, rate limiting, and production JWT_SECRET requirement', async () => {
  const unauthChat = await api('/ai/chat', {
    method: 'POST',
    body: { message: 'hello' },
  });
  assert.equal(unauthChat.status, 401);

  clearRateLimits();
  process.env.AI_RATE_LIMIT_MAX = '2';
  // Note: aiRoutes created aiRateLimiter at module load with default 20; test 21 requests
  let got429 = false;
  for (let i = 0; i < 21; i++) {
    const res = await api('/ai/chat', {
      method: 'POST',
      token: learnerToken,
      body: {}, // hits validation 400 after rate limiter until 21st triggers 429
    });
    if (res.status === 429) {
      got429 = true;
      break;
    }
  }
  assert.equal(got429, true, 'Expected 429 from AI rate limiter');
  clearRateLimits();

  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    assert.throws(() => generateToken(adminUser._id, 'admin'), /JWT_SECRET/);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
  }
});

test('BUG-033: Malformed JSON returns 400 across API endpoints without leaking details', async () => {
  const endpoints = [
    { path: '/auth/login' },
    { path: '/auth/register' },
    { path: '/videos', token: teacherToken },
    { path: '/roadmaps', token: learnerToken },
  ];

  for (const ep of endpoints) {
    const headers = { 'Content-Type': 'application/json' };
    if (ep.token) headers.Authorization = `Bearer ${ep.token}`;
    const res = await fetch(`${baseUrl}${ep.path}`, {
      method: 'POST',
      headers,
      body: '{"broken": ',
    });
    const json = await res.json();
    assert.equal(res.status, 400, `Expected 400 for ${ep.path}, got ${res.status}`);
    assert.equal(json.success, false);
    assert.equal(json.message, 'Invalid JSON payload');
  }
});

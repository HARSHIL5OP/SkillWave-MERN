import dotenv from 'dotenv';
dotenv.config();
import { checkContentModeration } from '../utils/contentModeration.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'deepseek/deepseek-r1:free';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';

const getGeminiApiKey = () => process.env.GEMINI_API_KEY || '';
const getOpenRouterApiKey = () => process.env.OPENROUTER_API_KEY || '';
const getGroqApiKey = () => process.env.GROQ_API_KEY || '';

export const callGemini = async (
  messages,
  { model = DEFAULT_GEMINI_MODEL, temperature = 0.7, responseMimeType } = {}
) => {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const systemParts = [];
  const contents = [];

  for (const msg of messages) {
    const text = String(msg.content || '').trim();
    if (!text) continue;

    if (msg.role === 'system') {
      systemParts.push({ text });
      continue;
    }

    const geminiRole = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last && last.role === geminiRole) {
      last.parts.push({ text });
    } else {
      contents.push({ role: geminiRole, parts: [{ text }] });
    }
  }

  if (contents.length === 0) {
    throw new Error('At least one non-empty user message is required');
  }

  const payload = {
    contents,
    generationConfig: {
      temperature,
      ...(responseMimeType ? { responseMimeType } : {}),
    },
  };

  if (systemParts.length > 0) {
    payload.systemInstruction = { parts: systemParts };
  }

  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const text = (data.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini API returned an empty response');
  }

  return text;
};

export const callOpenRouter = async (messages, model = DEFAULT_OPENROUTER_MODEL, temperature = 0.7) => {
  const apiKey = getOpenRouterApiKey();
  const response = await fetch(OPENROUTER_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://skillwave.edu',
      'X-Title': 'SkillWave LMS',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`OpenRouter API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
};

export const callGroq = async (messages, model = DEFAULT_GROQ_MODEL, temperature = 0.7) => {
  const apiKey = getGroqApiKey();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured');
  }
  const response = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
};

const callAI = async (messages, options = {}) => {
  if (getGeminiApiKey()) {
    try {
      return await callGemini(messages, options);
    } catch (err) {
      console.warn('[AIService] Gemini call failed, trying Groq fallback:', err.message);
    }
  }
  if (getGroqApiKey()) {
    try {
      return await callGroq(messages, DEFAULT_GROQ_MODEL, options.temperature ?? 0.7);
    } catch (err) {
      console.warn('[AIService] Groq fallback failed:', err.message);
      if (!getOpenRouterApiKey()) throw err;
    }
  }
  return await callOpenRouter(messages, DEFAULT_OPENROUTER_MODEL, options.temperature ?? 0.7);
};

export const summarizeContent = async ({ topic, mode = 'explanation', language = 'English', focus = 'both' }) => {
  const moderation = await checkContentModeration(topic);
  if (moderation.isInappropriate) {
    const err = new Error(moderation.message);
    err.statusCode = 400;
    throw err;
  }

  const normalizedMode = String(mode || 'explanation').toLowerCase();
  let promptInstruction = '';
  if (normalizedMode === 'summary') {
    promptInstruction = `Provide a concise, high-level summary of "${topic}". Highlight core concepts and architecture in a clean, easily digestible overview.`;
  } else if (normalizedMode === 'keypoints') {
    promptInstruction = `Provide 6 to 10 essential key points and takeaways for "${topic}". Output ONLY bullet lines starting with "- ", one point per line, with no intro or outro text.`;
  } else {
    promptInstruction = `Provide a comprehensive, in-depth explanation of "${topic}". Cover fundamental principles, real-world examples, component workflows, and common pitfalls.`;
  }

  if (focus === 'code') {
    promptInstruction += ` Focus heavily on practical code examples, syntax, implementation patterns, and code structure.`;
  } else if (focus === 'theory') {
    promptInstruction += ` Focus on core theory, algorithms, concepts, and conceptual definitions without heavy code snippets.`;
  }

  promptInstruction += ` Respond exclusively in ${language}. Keep the formatting clean and easy to read.`;

  try {
    const content = await callAI([
      {
        role: 'system',
        content:
          'You are an expert computer science educator and tech mentor on the SkillWave learning platform. Refuse any sexually explicit, pornographic, abusive, or vulgar requests politely and ask for an appropriate educational topic instead.',
      },
      { role: 'user', content: promptInstruction },
    ]);
    return content;
  } catch (err) {
    console.warn('[AIService] Summarization fallback triggered:', err.message);
    return `### ${topic} (${mode.toUpperCase()})\n\n**Overview**:\n${topic} is a vital concept in modern software engineering. This section outlines key principles, best practices, and practical implementation patterns.\n\n- **Core Foundation**: Understand the architectural fundamentals of ${topic}.\n- **Implementation**: Follow modular design and clean coding principles.\n- **Scalability**: Design for maintainability, security, and performance.`;
  }
};

export const generateRoadmapAI = async (topic, duration = '4 weeks') => {
  const moderation = await checkContentModeration(topic);
  if (moderation.isInappropriate) {
    const err = new Error(moderation.message);
    err.statusCode = 400;
    throw err;
  }

  const prompt = `Create a structured learning roadmap for "${topic}" spanning ${duration}.
If "${topic}" is sexually explicit, pornographic, abusive, vulgar, or inappropriate for an educational platform, return ONLY:
{ "blocked": true, "reason": "Inappropriate or vulgar topics are not allowed on SkillWave." }
Otherwise, return a VALID JSON object (and nothing else) matching this exact schema:
{
  "title": "${topic} Roadmap",
  "topic": "${topic}",
  "duration": "${duration}",
  "phases": [
    {
      "id": "phase-1",
      "title": "Phase 1: Foundations",
      "duration": "Week 1",
      "description": "Core concepts and environment setup",
      "steps": [
        {
          "id": "p1-s1",
          "title": "Introduction & Setup",
          "description": "Learn the basics and set up your workspace",
          "resources": [
            { "title": "Official Documentation", "url": "https://developer.mozilla.org/" },
            { "title": "Interactive Guide", "url": "https://www.freecodecamp.org/" }
          ],
          "estimatedHours": 6
        }
      ]
    }
  ]
}
Rules:
- Include between 3 to 5 realistic phases with 2 to 4 detailed steps each.
- Every resource MUST be an object with "title" and a real, genuine public HTTPS "url" (such as official docs like docs.python.org, react.dev, developer.mozilla.org, nodejs.org, kubernetes.io, roadmap.sh, freecodecamp.org, etc.).
- NEVER use placeholder domains like skillwave.edu or example.com.
- Output ONLY valid raw JSON without markdown code fences.`;

  const normalizeResources = (resources, stepTitle) => {
    if (!Array.isArray(resources)) return [];
    return resources
      .map((res) => {
        if (typeof res === 'string') {
          const title = res.trim();
          if (!title) return null;
          return {
            title,
            url: `https://www.google.com/search?q=${encodeURIComponent(`${topic} ${title}`)}`,
          };
        }
        if (res && typeof res === 'object') {
          const title = String(res.title || res.name || `${stepTitle} Guide`).trim();
          const rawUrl = String(res.url || res.link || '').trim();
          const isValidPublicUrl =
            /^https?:\/\//i.test(rawUrl) &&
            !/skillwave\.edu/i.test(rawUrl) &&
            !/example\.com/i.test(rawUrl);
          return {
            title,
            url: isValidPublicUrl
              ? rawUrl
              : `https://www.google.com/search?q=${encodeURIComponent(`${topic} ${title}`)}`,
          };
        }
        return null;
      })
      .filter(Boolean);
  };

  try {
    const raw = await callAI(
      [
        {
          role: 'system',
          content: 'You are an expert curriculum designer. You output only strict JSON format without markdown wraps.',
        },
        { role: 'user', content: prompt },
      ],
      { responseMimeType: 'application/json', temperature: 0.7 }
    );

    const cleaned = raw.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    if (parsed?.blocked) {
      const modErr = new Error(
        parsed.reason || 'Inappropriate, vulgar, or sexually explicit content is not allowed on SkillWave.'
      );
      modErr.statusCode = 400;
      throw modErr;
    }
    if (!parsed || !Array.isArray(parsed.phases) || parsed.phases.length === 0) {
      throw new Error('Invalid roadmap JSON structure');
    }

    parsed.phases = parsed.phases.map((phase) => ({
      ...phase,
      steps: (phase.steps || []).map((step) => ({
        ...step,
        resources: normalizeResources(step.resources, step.title || phase.title || topic),
      })),
    }));

    return parsed;
  } catch (err) {
    if (err.statusCode === 400) {
      throw err;
    }
    console.warn('[AIService] Roadmap generation fallback triggered:', err.message);
    return {
      title: `${topic} Complete Mastery Roadmap`,
      topic,
      duration,
      phases: [
        {
          id: 'phase-1',
          title: 'Phase 1: Fundamentals & Environment',
          duration: 'Week 1',
          description: `Master core terminology, environment setup, and fundamental concepts of ${topic}.`,
          steps: [
            {
              id: 'p1-s1',
              title: 'Getting Started & Environment Setup',
              description: 'Install required tooling, configure local workspace and runtime dependencies.',
              resources: normalizeResources(['Official Documentation', 'Beginner Getting Started Guide'], 'Setup'),
              estimatedHours: 5,
            },
            {
              id: 'p1-s2',
              title: 'Core Principles & Syntax',
              description: 'Learn foundational syntax, data models, and core execution flow.',
              resources: normalizeResources(['Core Concepts Tutorial', 'Cheatsheet & Reference'], 'Core Syntax'),
              estimatedHours: 8,
            },
          ],
        },
        {
          id: 'phase-2',
          title: 'Phase 2: Intermediate Implementation & Projects',
          duration: 'Week 2-3',
          description: `Build real-world components, master design patterns, and integrate APIs for ${topic}.`,
          steps: [
            {
              id: 'p2-s1',
              title: 'Building Real-World Modules',
              description: 'Implement reusable modules, state management, and edge-case handling.',
              resources: normalizeResources(['Practical Project Examples', 'Design Patterns Guide'], 'Projects'),
              estimatedHours: 10,
            },
            {
              id: 'p2-s2',
              title: 'API Integration & Data Flow',
              description: 'Connect to external endpoints, handle async operations, and validate inputs.',
              resources: normalizeResources(['REST API Integration Guide', 'Testing Best Practices'], 'API Integration'),
              estimatedHours: 8,
            },
          ],
        },
        {
          id: 'phase-3',
          title: 'Phase 3: Production, Optimization & Capstone',
          duration: 'Week 4',
          description: `Performance optimization, security best practices, and capstone deployment for ${topic}.`,
          steps: [
            {
              id: 'p3-s1',
              title: 'Performance & Security Best Practices',
              description: 'Audit for vulnerabilities, memory efficiency, and response optimization.',
              resources: normalizeResources(['OWASP Security Guidelines', 'Performance Optimization Guide'], 'Security'),
              estimatedHours: 6,
            },
            {
              id: 'p3-s2',
              title: 'Capstone Project Delivery',
              description: 'Publish and present a complete, tested application portfolio piece.',
              resources: normalizeResources(['Deployment Checklist', 'Portfolio Project Ideas'], 'Capstone'),
              estimatedHours: 12,
            },
          ],
        },
      ],
    };
  }
};

export const chatWithAI = async (messages) => {
  const userTexts = messages
    .filter((m) => m.sender === 'user' || m.role === 'user')
    .map((m) => m.text || m.content || '');
  const moderation = await checkContentModeration(userTexts);
  if (moderation.isInappropriate) {
    const err = new Error(moderation.message);
    err.statusCode = 400;
    throw err;
  }

  const formatted = [
    {
      role: 'system',
      content:
        'You are WaveBot, the helpful and knowledgeable AI learning assistant for the SkillWave educational platform. You assist learners and teachers with web development, data science, coding challenges, and study strategies. Keep replies clear, friendly, and concise in plain readable text. Strictly refuse any sexually explicit, pornographic, abusive, or vulgar requests.',
    },
    ...messages.map((m) => ({
      role: m.sender === 'user' || m.role === 'user' ? 'user' : 'assistant',
      content: m.text || m.content || '',
    })),
  ];

  try {
    return await callAI(formatted, { temperature: 0.7 });
  } catch (err) {
    console.warn('[AIService] Chat fallback triggered:', err.message);
    return "I am currently experiencing higher than usual traffic, but I'm here to help! You can explore video courses, coding challenges, or use the AI Summarizer and Roadmap generator on SkillWave.";
  }
};

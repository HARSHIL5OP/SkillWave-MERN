import React, { Suspense, lazy } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import ProtectedRoute from "./components/ProtectedRoute";

import LHome from "./Landing/LHome";
import DashboardLayout from "./Teacher/TComponents/Layouts/Dashboard-Layout";
import DashboardLayout1 from "./Learner/LComponents/Layouts/DashboardLayout";
import Admin from "./Admin/admin/Admin";

const LAbout = lazy(() => import("./Landing/LAbout"));
const LContact = lazy(() => import("./Landing/LContact"));
const RegisterPage = lazy(() => import("./Landing/Register"));
const LoginPage = lazy(() => import("./Teacher/TPages/Login"));

const Dashboard = lazy(() => import("./Teacher/TPages/Dashboard"));
const Videos = lazy(() => import("./Teacher/TPages/Videos"));
const HostEvent = lazy(() => import("./Teacher/TPages/HostEvent"));
const VideoPlayer = lazy(() => import("./Teacher/TPages/VideoPlayer"));
const Challenges = lazy(() => import("./Teacher/TPages/Challenges"));
const UploadChallenge = lazy(() => import("./Teacher/TPages/UploadChallenge"));
const UploadVideo = lazy(() => import("./Teacher/TPages/UploadVideo"));

const VideosPage = lazy(() => import("./Learner/LPages/VideosPage"));
const VideoPlayerPage = lazy(() => import("./Learner/LPages/VideoPlayerPage"));
const ChallengesPage = lazy(() => import("./Learner/LPages/ChallengesPage"));
const PreferencesPage = lazy(() => import("./Learner/LPages/PreferencesPage"));
const AISummarizePage = lazy(() => import("./Learner/LPages/AISummarizePage"));
const RoadmapPage = lazy(() => import("./Learner/LPages/RoadmapPage"));
const EventsPage = lazy(() => import("./Learner/LPages/EventsPage"));
const MainCodeEditor = lazy(() => import("./CodeEditor/MainCodeEditor"));
const ChatBot = lazy(() => import("./chatbot/ChatBot"));

const AdminDashboard = lazy(() => import("./Admin/admin/components/Dashboard"));
const ContentManagement = lazy(() => import("./Admin/admin/components/ContentManagement"));
const Settings = lazy(() => import("./Admin/admin/components/Settings"));
const Analytics = lazy(() => import("./Admin/admin/components/Analytics"));
const Support = lazy(() => import("./Admin/admin/components/Support"));
const Profile = lazy(() => import("./Admin/admin/components/Profile"));
const UserManagement = lazy(() => import("./Admin/admin/components/UserManagement"));
const TeacherRequests = lazy(() => import("./Admin/admin/components/TeacherRequests"));
const AddUserForm = lazy(() =>
  import("./Admin/components/users/AddUserForm").then((m) => ({
    default: m.AddUserForm,
  }))
);

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-700">
    <div className="flex flex-col items-center gap-3">
      <div className="w-9 h-9 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-sm text-gray-500">Loading page...</p>
    </div>
  </div>
);

const AppRoutes = () => {
  const { user, isAuthenticated, loading } = useAuth();

  const getRoleRedirect = () => {
    if (!isAuthenticated || !user) return "/home";
    if (user.role === "admin") return "/admin";
    if (user.role === "teacher") return "/teacher/dashboard";
    return "/learner/videos";
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-400 text-sm">Loading SkillWave...</p>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
      {/* Public Routes */}
      <Route
        path="/home"
        element={
          isAuthenticated ? <Navigate to={getRoleRedirect()} replace /> : <LHome />
        }
      />
      <Route path="/home/about" element={<LAbout />} />
      <Route path="/home/contact" element={<LContact />} />
      <Route
        path="/login"
        element={
          isAuthenticated ? <Navigate to={getRoleRedirect()} replace /> : <LoginPage />
        }
      />
      <Route
        path="/register"
        element={
          isAuthenticated ? <Navigate to={getRoleRedirect()} replace /> : <RegisterPage />
        }
      />

      {/* Teacher Protected Routes */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["teacher"]} layout={DashboardLayout}>
            <Outlet />
          </ProtectedRoute>
        }
      >
        <Route path="/teacher/dashboard" element={<Dashboard />} />
        <Route path="/teacher/videos" element={<Videos />} />
        <Route path="/teacher/videos/:id" element={<VideoPlayer />} />
        <Route path="/teacher/upload-video" element={<UploadVideo />} />
        <Route path="/teacher/challenges" element={<Challenges />} />
        <Route path="/teacher/upload-challenge" element={<UploadChallenge />} />
        <Route path="/teacher/events" element={<EventsPage />} />
        <Route path="/teacher/host-event" element={<HostEvent />} />
      </Route>

      {/* Learner Protected Routes */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["learner"]} layout={DashboardLayout1}>
            <Outlet />
          </ProtectedRoute>
        }
      >
        <Route path="/learner/videos" element={<VideosPage />} />
        <Route path="/learner/videos/:id" element={<VideoPlayerPage />} />
        <Route path="/learner/challenges" element={<ChallengesPage />} />
        <Route path="/learner/code-editor" element={<MainCodeEditor />} />
        <Route path="/learner/preferences" element={<PreferencesPage />} />
        <Route path="/learner/events" element={<EventsPage />} />
        <Route path="/learner/ai-summarize" element={<AISummarizePage />} />
        <Route path="/learner/roadmap" element={<RoadmapPage />} />
        <Route path="/learner/chatbot" element={<ChatBot />} />
      </Route>

      {/* Admin Protected Routes */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["admin"]} layout={Admin}>
            <Outlet />
          </ProtectedRoute>
        }
      >
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/users" element={<UserManagement />} />
        <Route path="/admin/users/add" element={<AddUserForm />} />
        <Route path="/admin/teacher-requests" element={<TeacherRequests />} />
        <Route path="/admin/content" element={<ContentManagement />} />
        <Route path="/admin/settings" element={<Settings />} />
        <Route path="/admin/analytics" element={<Analytics />} />
        <Route path="/admin/support" element={<Support />} />
        <Route path="/admin/profile" element={<Profile />} />
        <Route path="/admin/videos/:id" element={<VideoPlayer />} />
        <Route path="/admin/edit-video" element={<UploadVideo isAdminEdit={true} />} />
        <Route path="/admin/edit-challenge" element={<UploadChallenge isAdminEdit={true} />} />
        <Route path="/admin/edit-event" element={<HostEvent isAdminEdit={true} />} />
      </Route>

      {/* Default Fallbacks */}
      <Route path="/" element={<Navigate to={getRoleRedirect()} replace />} />
      <Route path="*" element={<Navigate to={getRoleRedirect()} replace />} />
      </Routes>
    </Suspense>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <AppRoutes />
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, homeFor, useAuth } from "./AuthContent";
import ProtectedRoute from "./ProtectedRoute";
import LoginPage from "./auth/Login";
import SignupPage from "./auth/Sign";
import ForgotPasswordPage from "./auth/ForgotPasswordPage";
import ResetPasswordPage from "./auth/ResetPasswordPage";
import LecturerDashboard from "./lecturer/LecturerDashBoard";
import CreateCoursePage from "./lecturer/CreateCourse";
import CoursePage from "./lecturer/CoursePage";
import StudentDashboard from "./student/StudentDashBoard";
import JoinCoursePage from "./student/JoinCoursePage";
import ProfilePage from "./student/Profile";
import AttendPage from "./student/AttendPage";
import LiveSessionPage from "./lecturer/LiveSessionPage";
import "./App.css";
import ScanPage from "./student/ScanPage";
import SessionReportPage from "./lecturer/SessionReportPage";
import StudentCoursePage from "./student/StudentCoursePage";


// Temporary stand-in for screens that aren't built yet.
// Replace each usage with the real page as you build it.
function Placeholder({ title }: { title: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
    </main>
  );
}

function Home() {
  const { session, role, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={session ? homeFor(role) : "/login"} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />

          {/* Public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Lecturer only */}
          <Route element={<ProtectedRoute allow="lecturer" />}>
            <Route path="/lecturer" element={<LecturerDashboard />} />
            <Route path="/lecturer/courses/new" element={<CreateCoursePage />} />
            <Route path="/lecturer/courses/:courseId" element={<CoursePage />} />
            <Route
              path="/lecturer/courses/:courseId/sessions/:sessionId"
              element={<LiveSessionPage />}
            />
            <Route
              path="/lecturer/courses/:courseId/sessions/:sessionId/report"
              element={<SessionReportPage />}
            />
          </Route>

          {/* Student only */}
          <Route element={<ProtectedRoute allow="student" />}>
            <Route path="/student" element={<StudentDashboard />} />
            <Route path="/student/join" element={<JoinCoursePage />} />
            <Route path="/student/profile" element={<ProfilePage />} />
            <Route path="/student/scan" element={<ScanPage />} />
            <Route path="/student/courses/:courseId" element={<StudentCoursePage />} />
            {/* The QR code opens this URL, e.g. /attend?token=... */}
            <Route path="/attend" element={<AttendPage />} />
          </Route>

          <Route path="*" element={<Placeholder title="Page not found" />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
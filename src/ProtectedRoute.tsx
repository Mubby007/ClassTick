import { Navigate, Outlet, useLocation } from "react-router-dom";
import { homeFor, useAuth } from "./AuthContent";
import type { Role } from "./AuthContent";

export default function ProtectedRoute({ allow }: { allow?: Role }) {
  const { session, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        role="status"
        className="flex min-h-screen items-center justify-center text-gray-600"
      >
        Loading…
      </div>
    );
  }

  // Logged out: go to login, and come back here afterwards (e.g. a scanned QR link).
  if (!session) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  // Wrong role: send them to their own home.
  if (allow && role !== allow) {
    return <Navigate to={homeFor(role)} replace />;
  }

  return <Outlet />;
}
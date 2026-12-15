import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContent";
//import { Logo } from "./AuthLayout";



function Logo() {
  return (
    <div className="flex items-center gap-2 text-xl font-bold text-[#0B5F58]">
      <svg
        aria-hidden="true"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      AttendEase
    </div>
  );
}

const navItem =
  "flex h-10 items-center rounded-[10px] px-3 text-[15px] font-semibold text-gray-700 " +
  "hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58]";

export default function AppHeader() {
  const { signOut, role } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-4 sm:px-10">
        <Link to="/" aria-label="AttendEase home">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          {role === "student" && (
            <Link to="/student/profile" className={navItem}>
              Profile
            </Link>
          )}
          <button type="button" onClick={handleLogout} className={navItem}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
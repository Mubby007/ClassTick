import type { ReactNode } from "react";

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

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export default function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen bg-white sm:items-center sm:justify-center sm:bg-[#F3F6F5]">
      <div className="w-full max-w-md bg-white px-6 py-8 sm:rounded-2xl sm:px-8 sm:py-10">
        <Logo />
        <div className="mt-8">
          <h1 className="text-[28px] font-bold text-gray-900">{title}</h1>
          {subtitle && <p className="mt-1.5 text-base text-gray-600">{subtitle}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}
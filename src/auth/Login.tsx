import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";

// Only allow same-site paths so "next" can't be used as an open redirect.
function safeNext(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value
    : null;
}

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) {
    return "Email or password is incorrect. Check them and try again.";
  }
  if (m.includes("email not confirmed")) {
    return "Confirm your email first. Check your inbox for the link.";
  }
  return "We couldn't log you in. Try again in a moment.";
}

const inputClass =
  "h-12 w-full rounded-[10px] border-[1.5px] border-gray-500 px-3.5 text-base text-gray-900 " +
  "placeholder:text-gray-500 focus:border-[#0B5F58] focus:outline-none focus:ring-2 focus:ring-[#0B5F58]/30";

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
      ClassTick
    </div>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Set when a student scans a QR code while logged out, so they land back
  // on the attendance step after logging in.
  const next = safeNext(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Log in | ClassTick";
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);

    try {
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError || !data.user) {
        setError(friendlyError(signInError?.message ?? ""));
        setLoading(false);
        return;
      }

      let destination = next;
      if (!destination) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single();
        destination = profile?.role === "lecturer" ? "/lecturer" : "/student";
      }

      navigate(destination, { replace: true });
    } catch {
      setError("Can't connect. Check your data and try again.");
      setLoading(false);
    }
  }

  const signupHref = next
    ? `/signup?next=${encodeURIComponent(next)}`
    : "/signup";

  return (
    <main className="flex min-h-screen bg-white sm:items-center sm:justify-center sm:bg-[#F3F6F5]">
      <div className="w-full max-w-md bg-white px-6 py-8 sm:rounded-2xl sm:px-8 sm:py-10">
        <Logo />
        <div className="mt-8">
          <h1 className="text-[28px] font-bold text-gray-900">Log in</h1>
          <p className="mt-1.5 text-base text-gray-600">
            Welcome back to ClassTick
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-6 flex flex-col gap-5"
        >
          {error && (
            <p
              role="alert"
              className="rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800"
            >
              {error}
            </p>
          )}

          <div className="flex justify-start items-start flex-col gap-1.5">
            <label
              htmlFor="email"
              className="text-[15px] font-semibold text-gray-900"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@school.edu.ng"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex justify-start items-start flex-col gap-1.5">
            <label
              htmlFor="password"
              className="text-[15px] font-semibold text-gray-900"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </div>

          <Link
            to="/forgot-password"
            className="text-[15px] font-semibold text-[#0B5F58] hover:underline"
          >
            Forgot password?
          </Link>

          <button
            type="submit"
            disabled={loading || !email || !password}
            className="h-[52px] rounded-xl bg-[#0B5F58] text-[17px] font-semibold text-white transition-colors hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Logging in…" : "Log in"}
          </button>

          <p className="text-center text-[15px] text-gray-600">
            New here?{" "}
            <Link
              to={signupHref}
              className="font-semibold text-[#0B5F58] hover:underline"
            >
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
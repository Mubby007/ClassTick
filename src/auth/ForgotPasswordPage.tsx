import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import AuthLayout from "./AuthLayout";

const primaryButton =
  "h-[52px] rounded-xl bg-[#0B5F58] text-[17px] font-semibold text-white transition-colors " +
  "hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] " +
  "focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = "Reset password | AttendEase";
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setFormError(null);

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailError(undefined);
    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setFormError("We couldn't send the link. Try again in a moment.");
        setLoading(false);
        return;
      }
      setSent(true);
    } catch {
      setFormError("Can't connect. Check your data and try again.");
    }
    setLoading(false);
  }

  if (sent) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle={`If an account exists for ${email.trim()}, we've sent a link to reset your password.`}
      >
        <Link
          to="/login"
          className={`${primaryButton} mt-8 flex items-center justify-center`}
        >
          Back to log in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset password"
      subtitle="Enter your email and we'll send you a link to set a new password."
    >
      <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
        {formError && (
          <p
            role="alert"
            className="rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800"
          >
            {formError}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-[15px] font-medium text-gray-800">
            Email
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            placeholder="you@school.edu.ng"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "email-error" : undefined}
            className="h-[52px] rounded-xl border border-gray-300 px-4 text-[16px] text-gray-900 outline-none placeholder:text-gray-400 focus:border-[#0B5F58] focus:ring-2 focus:ring-[#0B5F58]/20"
          />
          {emailError && (
            <p id="email-error" className="text-sm text-red-700">
              {emailError}
            </p>
          )}
        </div>
        <button type="submit" disabled={loading} className={primaryButton}>
          {loading ? "Sending…" : "Send reset link"}
        </button>
        <Link
          to="/login"
          className="text-center text-[15px] font-semibold text-[#0B5F58] hover:underline"
        >
          Back to log in
        </Link>
      </form>
    </AuthLayout>
  );
}

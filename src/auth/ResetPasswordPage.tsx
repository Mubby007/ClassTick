import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import AuthLayout from "./AuthLayout";
import TextField from "./TextField";

type Status = "checking" | "ready" | "invalid";

const primaryButton =
  "h-[52px] rounded-xl bg-[#0B5F58] text-[17px] font-semibold text-white transition-colors " +
  "hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] " +
  "focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Set new password | AttendEase";
    let active = true;

    // The link in the email signs the person in; Supabase announces it here.
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && active) setStatus("ready");
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setStatus((s) => (data.session ? "ready" : s === "checking" ? "invalid" : s));
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setFormError(null);

    const pErr = password.length < 8 ? "Use at least 8 characters." : undefined;
    const cErr = confirm !== password ? "Passwords don't match." : undefined;
    setPasswordError(pErr);
    setConfirmError(cErr);
    if (pErr || cErr) return;

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        const m = error.message.toLowerCase();
        setFormError(
          m.includes("different from the old")
            ? "Choose a password you haven't used before."
            : "We couldn't update your password. Request a new link and try again."
        );
        setLoading(false);
        return;
      }
      navigate("/", { replace: true });
    } catch {
      setFormError("Can't connect. Check your data and try again.");
      setLoading(false);
    }
  }

  if (status === "checking") {
    return (
      <AuthLayout title="Set new password">
        <p role="status" className="mt-6 text-gray-600">
          Checking your link…
        </p>
      </AuthLayout>
    );
  }

  if (status === "invalid") {
    return (
      <AuthLayout
        title="This link has expired"
        subtitle="Reset links work once and expire after a short time. Request a new one to continue."
      >
        <Link
          to="/forgot-password"
          className={`${primaryButton} mt-8 flex items-center justify-center`}
        >
          Request a new link
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set new password" subtitle="Choose a password you'll remember.">
      <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
        {formError && (
          <p
            role="alert"
            className="rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800"
          >
            {formError}
          </p>
        )}
        <TextField
          id="password"
          label="New password"
          type="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={passwordError}
        />
        <TextField
          id="confirm"
          label="Confirm new password"
          type="password"
          placeholder="Enter it again"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={confirmError}
        />
        <button type="submit" disabled={loading} className={primaryButton}>
          {loading ? "Saving…" : "Save new password"}
        </button>
      </form>
    </AuthLayout>
  );
}

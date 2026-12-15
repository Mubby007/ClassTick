import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { homeFor } from "../AuthContent";
import type { Role } from '../AuthContent';
import AuthLayout from "./AuthLayout";
import TextField from "./TextField";

function safeNext(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value
    : null;
}

type FieldErrors = Partial<
  Record<"fullName" | "studentId" | "email" | "password", string>
>;

const primaryButton =
  "h-[52px] rounded-xl bg-[#0B5F58] text-[17px] font-semibold text-white transition-colors " +
  "hover:bg-[#094C47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F58] " +
  "focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export default function SignupPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));

  const [role, setRole] = useState<Role>("student");
  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmEmailSent, setConfirmEmailSent] = useState(false);

  useEffect(() => {
    document.title = "Create account | AttendEase";
  }, []);

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!fullName.trim()) errors.fullName = "Enter your full name.";
    if (role === "student" && !studentId.trim()) {
      errors.studentId = "Enter your matric number.";
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      errors.password = "Use at least 8 characters.";
    }
    return errors;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    const errors = validate();
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role,
            student_id: role === "student" ? studentId.trim() : "",
          },
        },
      });

      if (error) {
        const m = error.message.toLowerCase();
        if (m.includes("already registered")) {
          setFormError("An account with this email already exists. Log in instead.");
        } else if (m.includes("database error")) {
          setFormError("That matric number is already registered. Check it or log in.");
        } else if (m.includes("password")) {
          setFieldErrors({ password: "Choose a stronger password." });
        } else {
          setFormError("We couldn't create your account. Try again in a moment.");
        }
        setLoading(false);
        return;
      }

      // Existing email with confirmation on: Supabase returns no identities.
      if (data.user && data.user.identities?.length === 0) {
        setFormError("An account with this email already exists. Log in instead.");
        setLoading(false);
        return;
      }

      if (data.session) {
        navigate(next ?? homeFor(role), { replace: true });
      } else {
        setConfirmEmailSent(true);
        setLoading(false);
      }
    } catch {
      setFormError("Can't connect. Check your data and try again.");
      setLoading(false);
    }
  }

  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  if (confirmEmailSent) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle={`We sent a confirmation link to ${email.trim()}. Open it, then log in.`}
      >
        <Link
          to={loginHref}
          className={`${primaryButton} mt-8 flex items-center justify-center`}
        >
          Go to log in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create account">
      <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
        {formError && (
          <p
            role="alert"
            className="rounded-[10px] bg-red-50 px-3.5 py-3 text-[15px] font-medium text-red-800"
          >
            {formError}
          </p>
        )}

        <div role="group" aria-labelledby="role-label" className="flex flex-col gap-1.5">
          <span id="role-label" className="text-[15px] font-semibold text-gray-900">
            I am a
          </span>
          <div className="flex overflow-hidden rounded-xl border-[1.5px] border-[#0B5F58]">
            {(["student", "lecturer"] as Role[]).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => setRole(r)}
                className={
                  "h-12 flex-1 text-base font-semibold capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B5F58] " +
                  (role === r ? "bg-[#0B5F58] text-white" : "bg-white text-[#0B5F58]")
                }
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <TextField
          id="fullName"
          label="Full name"
          placeholder="e.g. Adebayo Okafor"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={fieldErrors.fullName}
        />

        {role === "student" && (
          <TextField
            id="studentId"
            label="Matric number"
            placeholder="Your student ID"
            autoComplete="off"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            error={fieldErrors.studentId}
          />
        )}

        <TextField
          id="email"
          label="Email"
          type="email"
          inputMode="email"
          placeholder="you@school.edu.ng"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
        />

        <TextField
          id="password"
          label="Password"
          type="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
        />

        <button type="submit" disabled={loading} className={primaryButton}>
          {loading ? "Creating account…" : "Create account"}
        </button>

        <p className="text-center text-[15px] text-gray-600">
          Already have an account?{" "}
          <Link to={loginHref} className="font-semibold text-[#0B5F58] hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}

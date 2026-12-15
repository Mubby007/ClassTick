import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

export type Role = "lecturer" | "student";

interface AuthState {
  session: Session | null;
  role: Role | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load(s: Session | null) {
      if (!s) {
        userIdRef.current = null;
        if (active) {
          setSession(null);
          setRole(null);
          setLoading(false);
        }
        return;
      }
      userIdRef.current = s.user.id;
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", s.user.id)
        .single();
      if (!active) return;
      setSession(s);
      setRole((data?.role as Role | undefined) ?? null);
      setLoading(false);
    }

    supabase.auth.getSession().then(({ data }) => load(data.session));

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") {
        void load(null);
      } else if (event === "SIGNED_IN" && s?.user.id !== userIdRef.current) {
        setLoading(true);
        // Defer: awaiting other Supabase calls inside this callback can deadlock.
        setTimeout(() => void load(s), 0);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
  }

  return (
    <AuthContext.Provider value={{ session, role, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

export function homeFor(role: Role | null): string {
  return role === "lecturer" ? "/lecturer" : "/student";
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { signInWithGoogle as googleSignIn } from "@/lib/googleAuth";
import { toE164, isValidE164 } from "@/utils/phone";

type AuthContextValue = {
  session: Session | null;
  isLoading: boolean;
  pendingPhone: string | null;
  setPendingPhone: (phone: string | null) => void;
  sendOtp: (phone: string) => Promise<{ error: string | null }>;
  verifyOtp: (token: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingPhone, setPendingPhone] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const sendOtp = useCallback(async (phone: string) => {
    const e164 = toE164(phone);

    if (!isValidE164(e164)) {
      return { error: "Enter a valid mobile number (e.g. 7123456)." };
    }

    const { error } = await supabase.auth.signInWithOtp({
      phone: e164,
    });

    if (error) {
      return { error: error.message };
    }

    setPendingPhone(e164);
    return { error: null };
  }, []);

  const verifyOtp = useCallback(
    async (token: string) => {
      if (!pendingPhone) {
        return { error: "No phone number on file. Request a new code." };
      }

      const code = token.replace(/\D/g, "");
      if (code.length < 6) {
        return { error: "Enter the 6-digit code from your SMS." };
      }

      const { error } = await supabase.auth.verifyOtp({
        phone: pendingPhone,
        token: code,
        type: "sms",
      });

      if (error) {
        return { error: error.message };
      }

      setPendingPhone(null);
      return { error: null };
    },
    [pendingPhone]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setPendingPhone(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    return googleSignIn();
  }, []);

  const value = useMemo(
    () => ({
      session,
      isLoading,
      pendingPhone,
      setPendingPhone,
      sendOtp,
      verifyOtp,
      signOut,
      signInWithGoogle,
    }),
    [session, isLoading, pendingPhone, sendOtp, verifyOtp, signOut, signInWithGoogle]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

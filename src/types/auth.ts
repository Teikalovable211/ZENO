export type AuthState = {
  session: import("@supabase/supabase-js").Session | null;
  isLoading: boolean;
};

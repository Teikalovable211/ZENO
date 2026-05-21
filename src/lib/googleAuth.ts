import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { supabase } from "@/lib/supabase";

WebBrowser.maybeCompleteAuthSession();

export async function signInWithGoogle(): Promise<{ error: string | null }> {
  const redirectTo = makeRedirectUri({ scheme: "zeno" });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (!data.url) {
    return { error: "Could not start Google sign-in." };
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

  if (result.type !== "success" || !result.url) {
    return { error: result.type === "cancel" ? null : "Google sign-in was not completed." };
  }

  const url = new URL(result.url);
  const params = new URLSearchParams(url.hash.replace("#", "?"));

  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");

  if (!access_token) {
    const code = url.searchParams.get("code");
    if (code) {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      return { error: exchangeError?.message ?? null };
    }
    return { error: "Google sign-in did not return a session." };
  }

  const { error: sessionError } = await supabase.auth.setSession({
    access_token,
    refresh_token: refresh_token ?? "",
  });

  return { error: sessionError?.message ?? null };
}

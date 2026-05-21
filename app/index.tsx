import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/providers/ProfileProvider";
import { getHasSeenWelcome, setHasSeenWelcome } from "@/lib/appStorage";
import { getPostAuthRoute } from "@/navigation/onboarding";
import { colors } from "@/constants/theme";

export default function Index() {
  const { session, isLoading: authLoading, pendingPhone } = useAuth();
  const { profile, isLoading: profileLoading } = useProfile();
  const [hasSeenWelcome, setHasSeenWelcomeState] = useState<boolean | null>(null);

  useEffect(() => {
    async function loadWelcomeFlag() {
      const seen = await getHasSeenWelcome();
      if (!seen && profile?.onboarding_completed) {
        await setHasSeenWelcome();
        setHasSeenWelcomeState(true);
        return;
      }
      setHasSeenWelcomeState(seen);
    }
    if (!profileLoading) {
      loadWelcomeFlag();
    }
  }, [profile?.onboarding_completed, profileLoading]);

  if (authLoading || profileLoading || hasSeenWelcome === null) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!hasSeenWelcome) {
    return <Redirect href="/welcome" />;
  }

  if (!session) {
    if (pendingPhone) {
      return <Redirect href="/(auth)/verify" />;
    }
    return <Redirect href="/(auth)/phone" />;
  }

  const destination = getPostAuthRoute(profile, hasSeenWelcome);
  return <Redirect href={destination} />;
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
});

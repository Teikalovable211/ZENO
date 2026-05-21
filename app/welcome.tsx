import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Button } from "@/components/ui/Button";
import { setHasSeenWelcome } from "@/lib/appStorage";
import { colors, spacing, typography } from "@/constants/theme";
import { VALUE_PROPOSITION } from "@/constants/onboarding";

export default function WelcomeScreen() {
  const router = useRouter();

  async function goToAuth(mode: "signup" | "login") {
    await setHasSeenWelcome();
    router.push({ pathname: "/(auth)/phone", params: { mode } });
  }

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.logo}>ZENO</Text>
        <Text style={styles.tagline}>{VALUE_PROPOSITION}</Text>
        <Text style={styles.location}>Honiara, Solomon Islands</Text>
      </View>

      <View style={styles.actions}>
        <Button title="Sign Up" onPress={() => goToAuth("signup")} />
        <Button title="Log In" variant="secondary" onPress={() => goToAuth("login")} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primary,
    padding: spacing.lg,
    justifyContent: "space-between",
    paddingTop: spacing.xl * 4,
    paddingBottom: spacing.xl * 2,
  },
  hero: {
    gap: spacing.md,
    alignItems: "center",
  },
  logo: {
    fontSize: 48,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 8,
  },
  tagline: {
    ...typography.subtitle,
    color: "#E8F5F0",
    textAlign: "center",
    lineHeight: 26,
  },
  location: {
    ...typography.caption,
    color: colors.accent,
    marginTop: spacing.sm,
  },
  actions: {
    gap: spacing.md,
  },
});

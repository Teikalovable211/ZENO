import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/providers/ProfileProvider";
import { fetchProfile } from "@/lib/profile";
import { colors, spacing, typography } from "@/constants/theme";

export default function PendingVerificationScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { profile, refreshProfile } = useProfile();
  const { session } = useAuth();

  const serviceLabel =
    profile?.service_type === "zenojourney" ? "ZenoJourney owner" : "ZenoRide driver";

  async function handleRefresh() {
    await refreshProfile();
    if (!session?.user.id) return;

    const updated = await fetchProfile(session.user.id);
    if (updated?.verification_status === "approved") {
      if (updated.service_type === "zenoride") {
        router.replace("/(app)/(driver)/home");
      } else {
        router.replace("/(app)/(owner)/home");
      }
    }
  }

  return (
    <View style={styles.container}>
      <AuthHeader
        title="Pending verification"
        subtitle={`Your ${serviceLabel} application is being reviewed. You will receive an SMS and in-app notification once approved.`}
      />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>What happens next?</Text>
        <Text style={styles.cardBody}>
          An admin will review your submitted documents. Until approved, you cannot go online or
          list your vehicle.
        </Text>
      </View>

      <Button title="Check approval status" onPress={handleRefresh} />
      <Button title="Sign out" variant="ghost" onPress={signOut} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    paddingTop: spacing.xl * 2,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
  cardTitle: {
    ...typography.label,
    fontSize: 16,
    color: colors.text,
  },
  cardBody: {
    ...typography.body,
    color: colors.textMuted,
    lineHeight: 22,
  },
});

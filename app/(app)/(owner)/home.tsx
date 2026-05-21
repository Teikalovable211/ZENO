import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/providers/ProfileProvider";
import { colors, spacing, typography } from "@/constants/theme";

export default function OwnerDashboard() {
  const { signOut } = useAuth();
  const { profile } = useProfile();

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>ZENO · ZenoJourney</Text>
      <Text style={styles.title}>Owner Dashboard</Text>
      <Text style={styles.subtitle}>
        Vehicle listings, booking requests, calendar, and M-Selen payout history — coming next.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Owner</Text>
        <Text style={styles.cardValue}>{profile?.full_name ?? "Vehicle Owner"}</Text>
        <Text style={styles.cardHint}>Manage daily hire listings and incoming bookings here.</Text>
      </View>

      <Button title="Sign out" variant="secondary" onPress={signOut} />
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
  brand: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.accent,
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  subtitle: {
    ...typography.subtitle,
    color: colors.textMuted,
    lineHeight: 24,
  },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  cardValue: {
    ...typography.body,
    fontWeight: "600",
    color: colors.text,
  },
  cardHint: {
    ...typography.caption,
    color: colors.textMuted,
    lineHeight: 20,
    marginTop: spacing.md,
  },
});

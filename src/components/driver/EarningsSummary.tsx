import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/constants/theme";
import type { DriverEarnings } from "@/types/wallet";

type EarningsSummaryProps = {
  earnings: DriverEarnings | null;
};

export function EarningsSummary({ earnings }: EarningsSummaryProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Earnings</Text>
      <View style={styles.row}>
        <Stat label="M-Selen" value={earnings?.m_selen_total ?? 0} />
        <Stat label="Cash" value={earnings?.cash_total ?? 0} />
        <Stat label="Today" value={earnings?.today_total ?? 0} accent />
      </View>
      {(earnings?.pending_settlements ?? 0) > 0 ? (
        <Text style={styles.pending}>
          {earnings?.pending_settlements} pending settlement(s) under review
        </Text>
      ) : null}
    </View>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, accent && styles.accent]}>SBD {value.toFixed(0)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  title: {
    ...typography.label,
    fontSize: 16,
    color: colors.text,
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  stat: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  statValue: {
    ...typography.label,
    color: colors.text,
  },
  accent: {
    color: colors.primary,
  },
  pending: {
    ...typography.caption,
    color: colors.accent,
    marginTop: spacing.xs,
  },
});

import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/constants/theme";

type FarePreviewProps = {
  fareSbd: number | null;
  distanceKm: number | null;
  rankLabel: string;
};

export function FarePreview({ fareSbd, distanceKm, rankLabel }: FarePreviewProps) {
  if (fareSbd == null) {
    return (
      <View style={styles.box}>
        <Text style={styles.placeholder}>Select pickup, destination, and vehicle rank</Text>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <Text style={styles.label}>Estimated fare</Text>
      <Text style={styles.fare}>SBD {fareSbd}</Text>
      <Text style={styles.meta}>
        {rankLabel} · ~{distanceKm} km · Pre-integration M-Selen payment
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  label: {
    ...typography.caption,
    color: colors.textMuted,
  },
  fare: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.primary,
  },
  meta: {
    ...typography.caption,
    color: colors.textMuted,
  },
  placeholder: {
    ...typography.body,
    color: colors.textMuted,
  },
});

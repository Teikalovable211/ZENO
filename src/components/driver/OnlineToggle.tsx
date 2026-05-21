import { StyleSheet, Switch, Text, View } from "react-native";
import { MIN_DRIVER_WALLET_SBD } from "@/constants/wallet";
import { colors, spacing, typography } from "@/constants/theme";

type OnlineToggleProps = {
  isOnline: boolean;
  canGoOnline: boolean;
  spendableSbd: number;
  onToggle: (value: boolean) => void;
  disabled?: boolean;
};

export function OnlineToggle({
  isOnline,
  canGoOnline,
  spendableSbd,
  onToggle,
  disabled,
}: OnlineToggleProps) {
  return (
    <View style={[styles.row, isOnline && styles.rowOnline]}>
      <View style={styles.textBlock}>
        <Text style={styles.label}>{isOnline ? "You are online" : "You are offline"}</Text>
        <Text style={styles.hint}>
          {canGoOnline
            ? `Spendable SBD ${spendableSbd.toFixed(2)} · Receiving trip requests`
            : `Top up to SBD ${MIN_DRIVER_WALLET_SBD} to go online`}
        </Text>
      </View>
      <Switch
        value={isOnline}
        onValueChange={onToggle}
        disabled={disabled || (!isOnline && !canGoOnline)}
        trackColor={{ true: colors.primaryLight, false: colors.border }}
        thumbColor={isOnline ? colors.primary : "#f4f4f4"}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  rowOnline: {
    borderColor: colors.primary,
    backgroundColor: "#E8F5F0",
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  label: {
    ...typography.label,
    color: colors.text,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
  },
});

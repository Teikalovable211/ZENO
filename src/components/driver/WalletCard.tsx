import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { MIN_DRIVER_WALLET_SBD } from "@/constants/wallet";
import { spendableBalance } from "@/lib/wallet";
import { colors, spacing, typography } from "@/constants/theme";
import type { Wallet } from "@/types/wallet";

type WalletCardProps = {
  wallet: Wallet | null;
  loading?: boolean;
  onTopUp: () => void;
};

export function WalletCard({ wallet, loading, onTopUp }: WalletCardProps) {
  const spendable = wallet ? spendableBalance(wallet) : 0;
  const canGoOnline = spendable >= MIN_DRIVER_WALLET_SBD;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>ZENO Wallet</Text>
      <View style={styles.row}>
        <BalanceItem label="Available" value={wallet?.available_balance ?? 0} />
        <BalanceItem label="Prepaid" value={wallet?.prepaid_balance ?? 0} highlight />
      </View>
      <View style={styles.row}>
        <BalanceItem label="Pending" value={wallet?.pending_balance ?? 0} muted />
        <BalanceItem label="Frozen" value={wallet?.frozen_balance ?? 0} muted />
      </View>
      <Text style={[styles.spendable, !canGoOnline && styles.spendableLow]}>
        Spendable: SBD {spendable.toFixed(2)}
        {!canGoOnline ? ` · SBD ${MIN_DRIVER_WALLET_SBD} required to go online` : ""}
      </Text>
      <Button title="Top up wallet (MVP)" variant="secondary" onPress={onTopUp} loading={loading} />
    </View>
  );
}

function BalanceItem({
  label,
  value,
  highlight,
  muted,
}: {
  label: string;
  value: number;
  highlight?: boolean;
  muted?: boolean;
}) {
  return (
    <View style={styles.item}>
      <Text style={styles.itemLabel}>{label}</Text>
      <Text
        style={[
          styles.itemValue,
          highlight && styles.highlight,
          muted && styles.muted,
        ]}
      >
        SBD {Number(value).toFixed(2)}
      </Text>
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
    gap: spacing.md,
  },
  title: {
    ...typography.label,
    fontSize: 16,
    color: colors.primary,
  },
  row: {
    flexDirection: "row",
    gap: spacing.md,
  },
  item: {
    flex: 1,
    gap: 2,
  },
  itemLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  itemValue: {
    ...typography.label,
    color: colors.text,
  },
  highlight: {
    color: colors.primary,
  },
  muted: {
    color: colors.textMuted,
    fontWeight: "400",
  },
  spendable: {
    ...typography.caption,
    color: colors.success,
    fontWeight: "600",
  },
  spendableLow: {
    color: colors.error,
  },
});

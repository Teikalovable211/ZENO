import { StyleSheet, Text, View } from "react-native";
import { ZENORIDE_SPLIT } from "@/constants/wallet";
import { colors, spacing, typography } from "@/constants/theme";
import type { Wallet } from "@/types/wallet";

type CashCommissionNoticeProps = {
  wallet: Wallet | null;
};

/** Chapter 28.8 — outstanding commission from cash trips comes from prepaid balance */
export function CashCommissionNotice({ wallet }: CashCommissionNoticeProps) {
  if (!wallet) return null;

  const prepaid = Number(wallet.prepaid_balance);
  const commissionRate = ZENORIDE_SPLIT.commission + ZENORIDE_SPLIT.owner;

  if (prepaid >= 20) return null;

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Cash trip commission</Text>
      <Text style={styles.body}>
        For cash rides, ZENO commission ({Math.round(ZENORIDE_SPLIT.commission * 100)}%) and owner
        share ({Math.round(ZENORIDE_SPLIT.owner * 100)}%) are deducted from your prepaid wallet.
        Top up prepaid balance to stay online.
      </Text>
      <Text style={styles.balance}>Prepaid: SBD {prepaid.toFixed(2)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: "#FFF8E7",
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.accent,
    gap: spacing.xs,
  },
  title: {
    ...typography.label,
    color: colors.accent,
  },
  body: {
    ...typography.caption,
    color: colors.textMuted,
    lineHeight: 18,
  },
  balance: {
    ...typography.label,
    color: colors.text,
    marginTop: spacing.xs,
  },
});

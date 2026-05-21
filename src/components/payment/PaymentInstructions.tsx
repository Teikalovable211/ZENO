import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { TextInput } from "@/components/ui/TextInput";
import { usePaymentWindow } from "@/hooks/usePaymentWindow";
import { fetchPaymentSettings, formatMselenNumber, recordIncomingPayment, submitPaymentClaim } from "@/lib/payments";
import { colors, spacing, typography } from "@/constants/theme";
import type { PaymentSettings } from "@/types/payment";
import type { Trip } from "@/types/trip";
import { DEFAULT_COUNTRY_CODE } from "@/utils/phone";

type PaymentInstructionsProps = {
  trip: Trip;
  passengerId: string;
  passengerPhone?: string | null;
  onPaid: () => void;
};

export function PaymentInstructions({ trip, passengerId, passengerPhone, onPaid }: PaymentInstructionsProps) {
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [isThirdParty, setIsThirdParty] = useState(false);
  const [payerPhone, setPayerPhone] = useState("");
  const { label: windowLabel, expired } = usePaymentWindow(trip.payment_due_at);

  useEffect(() => {
    fetchPaymentSettings().then(setSettings);
  }, []);

  if (trip.payment_status === "paid") {
    return (
      <View style={styles.paidBox}>
        <Text style={styles.paidTitle}>Payment confirmed</Text>
        <Text style={styles.paidBody}>Trip {trip.trip_id} is paid. Your driver can start the ride.</Text>
        <Button title="Continue" onPress={onPaid} />
      </View>
    );
  }

  if (trip.payment_status === "awaiting_review") {
    return (
      <View style={styles.reviewBox}>
        <Text style={styles.reviewTitle}>Payment under review</Text>
        <Text style={styles.reviewBody}>
          Your payment claim for {trip.trip_id} is being verified. Trip reference is required for
          third-party payments.
        </Text>
      </View>
    );
  }

  if (trip.payment_status === "expired" || expired) {
    return (
      <View style={styles.expiredBox}>
        <Text style={styles.expiredTitle}>Payment window expired</Text>
        <Text style={styles.expiredBody}>Contact ZENO support or request a new ride.</Text>
      </View>
    );
  }

  async function handleIHavePaid() {
    setLoading(true);
    const result = await submitPaymentClaim(trip.id, passengerId, {
      payerPhone: isThirdParty ? payerPhone : passengerPhone ?? undefined,
      isThirdParty,
    });
    setLoading(false);

    if (result.already_paid || result.success) {
      Alert.alert("Payment confirmed", `Trip ${trip.trip_id} is marked as paid.`);
      onPaid();
      return;
    }

    if (result.awaiting_review || result.review) {
      Alert.alert(
        "Under review",
        "Your payment is queued for admin verification. Keep your M-Selen receipt."
      );
      onPaid();
      return;
    }

    if (result.pending) {
      Alert.alert(
        "Awaiting confirmation",
        result.message ?? "ZENO is verifying your M-Selen transfer."
      );
      return;
    }

    Alert.alert("Not matched yet", result.error ?? "Payment not found. Try again or contact support.");
  }

  async function handleSimulateReconcile() {
    setLoading(true);
    const result = await recordIncomingPayment(
      trip.fare_amount,
      trip.trip_id,
      isThirdParty ? payerPhone : passengerPhone ?? undefined
    );
    setLoading(false);

    if (result.success) {
      Alert.alert("Payment matched", `Trip ${trip.trip_id} reconciled (${result.confidence} confidence).`);
      onPaid();
    } else {
      Alert.alert("Reconciliation", result.error ?? "Could not match payment.");
    }
  }

  const mselen = settings?.zeno_mselen_number ?? "7420001";

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Pay via M-Selen</Text>
      <Text style={styles.subtitle}>
        Send payment to ZENO's centralized account — not directly to the driver.
      </Text>

      <View style={styles.row}>
        <Text style={styles.fieldLabel}>Payment amount</Text>
        <Text style={styles.fieldValue}>SBD {trip.fare_amount}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.fieldLabel}>Receiver</Text>
        <Text style={styles.fieldValue}>{settings?.payment_receiver_name ?? "ZENO Payments"}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.fieldLabel}>M-Selen number</Text>
        <Text style={styles.fieldValueHighlight}>{formatMselenNumber(mselen)}</Text>
      </View>
      <View style={styles.referenceBox}>
        <Text style={styles.refLabel}>Trip reference (include in transfer)</Text>
        <Text style={styles.refCode}>{trip.trip_id}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.fieldLabel}>Payment window</Text>
        <Text style={[styles.fieldValue, expired && styles.expiredText]}>{windowLabel} remaining</Text>
      </View>

      <Text style={styles.steps}>
        1. Open M-Selen and send SBD {trip.fare_amount}{"\n"}
        2. Include reference {trip.trip_id} in the message{"\n"}
        3. Tap "I Have Paid" below
      </Text>

      <Checkbox
        label="Someone else is paying (family / third party)"
        checked={isThirdParty}
        onToggle={() => setIsThirdParty((v) => !v)}
      />

      {isThirdParty ? (
        <TextInput
          label="Payer phone (required for third-party)"
          prefix={DEFAULT_COUNTRY_CODE}
          value={payerPhone}
          onChangeText={setPayerPhone}
          keyboardType="phone-pad"
        />
      ) : null}

      <Button title="I Have Paid" onPress={handleIHavePaid} loading={loading} />
      <Button
        title="Simulate ZENO received payment (pilot)"
        variant="secondary"
        onPress={handleSimulateReconcile}
        loading={loading}
      />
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
    fontSize: 18,
    color: colors.primary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textMuted,
    lineHeight: 20,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fieldLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  fieldValue: {
    ...typography.label,
    color: colors.text,
  },
  fieldValueHighlight: {
    ...typography.label,
    color: colors.primary,
    fontSize: 17,
  },
  referenceBox: {
    backgroundColor: "#E8F5F0",
    borderRadius: 12,
    padding: spacing.md,
    alignItems: "center",
    gap: spacing.xs,
  },
  refLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  refCode: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 2,
    color: colors.primary,
  },
  steps: {
    ...typography.caption,
    color: colors.text,
    lineHeight: 22,
  },
  expiredText: {
    color: colors.error,
  },
  paidBox: {
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: "#E8F5F0",
    borderRadius: 12,
  },
  paidTitle: {
    ...typography.label,
    color: colors.success,
    fontSize: 17,
  },
  paidBody: {
    ...typography.body,
    color: colors.text,
  },
  reviewBox: {
    padding: spacing.md,
    backgroundColor: "#FFF8E7",
    borderRadius: 12,
    gap: spacing.sm,
  },
  reviewTitle: {
    ...typography.label,
    color: colors.accent,
  },
  reviewBody: {
    ...typography.body,
    color: colors.textMuted,
  },
  expiredBox: {
    padding: spacing.md,
    backgroundColor: "#FEE2E2",
    borderRadius: 12,
    gap: spacing.sm,
  },
  expiredTitle: {
    ...typography.label,
    color: colors.error,
  },
  expiredBody: {
    ...typography.body,
    color: colors.textMuted,
  },
});

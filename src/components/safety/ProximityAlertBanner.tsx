import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { acknowledgeProximityAlert } from "@/lib/safety";
import { colors, spacing, typography } from "@/constants/theme";
import type { ProximityAlert } from "@/types/safety";

type ProximityAlertBannerProps = {
  alert: ProximityAlert;
  onAck: () => void;
};

export function ProximityAlertBanner({ alert, onAck }: ProximityAlertBannerProps) {
  async function handleAck() {
    await acknowledgeProximityAlert(alert.id);
    onAck();
  }

  return (
    <View style={styles.banner}>
      <Text style={styles.title}>Nearby SOS alert</Text>
      <Text style={styles.body}>
        Vehicle {alert.vehicle_plate ?? "unknown"} · ~{Number(alert.distance_km).toFixed(1)} km
        away. Last known location shared with active drivers.
      </Text>
      <Button title="Acknowledge" variant="secondary" onPress={handleAck} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: "#FEE2E2",
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: colors.error,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.label,
    color: colors.error,
    fontSize: 16,
  },
  body: {
    ...typography.caption,
    color: colors.text,
    lineHeight: 20,
  },
});

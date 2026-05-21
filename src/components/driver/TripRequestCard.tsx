import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { useBroadcastCountdown } from "@/hooks/useBroadcastCountdown";
import { rebroadcastExpiredTrips } from "@/lib/trips";
import { colors, spacing, typography } from "@/constants/theme";
import type { Trip } from "@/types/trip";

type TripRequestCardProps = {
  trip: Trip;
  onAccept: (trip: Trip) => void;
  accepting?: boolean;
};

export function TripRequestCard({ trip, onAccept, accepting }: TripRequestCardProps) {
  const secondsLeft = useBroadcastCountdown(trip.broadcast_expires_at);
  const urgent = secondsLeft <= 10;

  useEffect(() => {
    if (secondsLeft === 0) {
      rebroadcastExpiredTrips();
    }
  }, [secondsLeft]);

  return (
    <View style={[styles.card, urgent && styles.cardUrgent]}>
      <View style={styles.header}>
        <Text style={styles.tripId}>{trip.trip_id}</Text>
        <View style={[styles.timer, urgent && styles.timerUrgent]}>
          <Text style={styles.timerText}>{secondsLeft}s</Text>
        </View>
      </View>

      <Text style={styles.route}>
        {trip.pickup_landmark_name} → {trip.dropoff_landmark_name}
      </Text>
      <Text style={styles.meta}>
        SBD {trip.fare_amount} · {trip.trip_distance_km ?? "?"} km · Round {trip.broadcast_round}
      </Text>

      {secondsLeft === 0 ? (
        <Text style={styles.rebroadcast}>Re-broadcasting to nearby drivers…</Text>
      ) : null}

      <Button
        title="Accept trip"
        onPress={() => onAccept(trip)}
        loading={accepting}
        disabled={secondsLeft === 0}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  cardUrgent: {
    borderColor: colors.accent,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tripId: {
    ...typography.label,
    color: colors.primary,
    fontSize: 16,
  },
  timer: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    minWidth: 48,
    alignItems: "center",
  },
  timerUrgent: {
    backgroundColor: colors.error,
  },
  timerText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  route: {
    ...typography.body,
    fontWeight: "600",
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textMuted,
  },
  rebroadcast: {
    ...typography.caption,
    color: colors.accent,
    fontStyle: "italic",
  },
});

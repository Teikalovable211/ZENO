import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from "react-native-maps";
import { Button } from "@/components/ui/Button";
import { PanicButton } from "@/components/safety/PanicButton";
import { useAuth } from "@/providers/AuthProvider";
import { useDriverPaymentAlert } from "@/hooks/useDriverPaymentAlert";
import { useTripSafetyMonitor } from "@/hooks/useTripSafetyMonitor";
import { markCashPayment } from "@/lib/payments";
import {
  completeTrip,
  fetchDriverActiveTrip,
  startTrip,
  subscribeToDriverTrip,
} from "@/lib/trips";
import { colors, spacing, typography } from "@/constants/theme";
import type { PaymentMethod, Trip } from "@/types/trip";

export default function ActiveTripNavigationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const driverId = session?.user.id ?? "";

  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useDriverPaymentAlert(trip);
  useTripSafetyMonitor(trip, driverId, !!trip && trip.status === "in_progress");

  useEffect(() => {
    if (!driverId) return;

    fetchDriverActiveTrip(driverId).then((t) => {
      setTrip(t);
      setLoading(false);
    });

    return subscribeToDriverTrip(driverId, setTrip);
  }, [driverId]);

  const pickup = trip
    ? { latitude: trip.pickup_latitude, longitude: trip.pickup_longitude }
    : null;
  const dropoff = trip
    ? { latitude: trip.dropoff_latitude, longitude: trip.dropoff_longitude }
    : null;

  const isPaid = trip?.payment_status === "paid";
  const isCash = trip?.intended_payment_method === "cash";
  const canStart = trip?.status === "accepted" && (isPaid || isCash);

  async function handleStartNavigation() {
    if (!trip || !driverId) return;

    if (!isPaid && !isCash) {
      Alert.alert("Awaiting payment", "Passenger must complete M-Selen payment before you start.");
      return;
    }

    setActionLoading(true);
    try {
      const updated = await startTrip(trip.id, driverId);
      setTrip(updated);
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : "Could not start trip");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleMarkCashReceived() {
    if (!trip || !driverId) return;
    setActionLoading(true);
    const { error } = await markCashPayment(trip.id, driverId);
    setActionLoading(false);
    if (error) {
      Alert.alert("Error", error);
      return;
    }
    const updated = await fetchDriverActiveTrip(driverId);
    setTrip(updated);
    Alert.alert("Cash recorded", "Commission will be deducted from your prepaid wallet on completion.");
  }

  async function handleComplete(paymentMethod: PaymentMethod) {
    if (!trip) return;

    if (paymentMethod === "m_selen" && trip.payment_status !== "paid") {
      Alert.alert("Payment required", "Passenger M-Selen payment must be confirmed first.");
      return;
    }

    if (paymentMethod === "cash" && trip.payment_status !== "paid") {
      await markCashPayment(trip.id, driverId);
    }

    setActionLoading(true);
    try {
      await completeTrip(trip.id, paymentMethod);
      Alert.alert(
        "Trip completed",
        `${trip.trip_id} saved to trip history. Settlement recorded in ledger.`
      );
      router.replace("/(app)/(driver)/home");
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : "Could not complete");
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!trip) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.empty}>No active trip</Text>
        <Button title="Back to dashboard" onPress={() => router.back()} />
      </View>
    );
  }

  const region = pickup
    ? {
        latitude: (pickup.latitude + (dropoff?.latitude ?? pickup.latitude)) / 2,
        longitude:
          (pickup.longitude + (dropoff?.longitude ?? pickup.longitude)) / 2,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      }
    : undefined;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.mapWrap}>
        {region ? (
          <MapView style={styles.map} provider={PROVIDER_DEFAULT} initialRegion={region}>
            {pickup ? (
              <Marker coordinate={pickup} title={`Pickup: ${trip.pickup_landmark_name}`} pinColor="green" />
            ) : null}
            {dropoff ? (
              <Marker
                coordinate={dropoff}
                title={`Dropoff: ${trip.dropoff_landmark_name}`}
                pinColor={colors.accent}
              />
            ) : null}
            {pickup && dropoff ? (
              <Polyline coordinates={[pickup, dropoff]} strokeColor={colors.primary} strokeWidth={4} />
            ) : null}
          </MapView>
        ) : null}
      </View>

      <View style={styles.panel}>
        <Text style={styles.tripId}>{trip.trip_id}</Text>
        <PaymentStatusBadge trip={trip} />
        <Text style={styles.route}>
          {trip.pickup_landmark_name} → {trip.dropoff_landmark_name}
        </Text>
        <Text style={styles.meta}>
          SBD {trip.fare_amount} · ~{trip.trip_distance_km ?? "?"} km
        </Text>
        <Text style={styles.navHint}>
          Landmark navigation · Honiara cached map tiles at town boundaries.
        </Text>

        {trip.status === "accepted" && !isPaid && isCash ? (
          <Button
            title="Passenger paid cash"
            onPress={handleMarkCashReceived}
            loading={actionLoading}
          />
        ) : null}

        {trip.status === "accepted" ? (
          <Button
            title={canStart ? "Start trip" : "Waiting for passenger payment"}
            onPress={handleStartNavigation}
            loading={actionLoading}
            disabled={!canStart}
          />
        ) : (
          <>
            <Button
              title="Complete · M-Selen"
              onPress={() => handleComplete("m_selen")}
              loading={actionLoading}
              disabled={!isPaid}
            />
            <Button
              title="Complete · Cash (deducts commission)"
              variant="secondary"
              onPress={() => handleComplete("cash")}
              loading={actionLoading}
            />
          </>
        )}

        {driverId && ["accepted", "in_progress"].includes(trip.status) ? (
          <PanicButton tripUuid={trip.id} userId={driverId} compact />
        ) : null}

        <Button title="Back" variant="ghost" onPress={() => router.back()} />
      </View>
    </View>
  );
}

function PaymentStatusBadge({ trip }: { trip: Trip }) {
  const labels: Record<string, string> = {
    unpaid: "Awaiting M-Selen payment",
    paid: "Paid — ready to go",
    awaiting_review: "Payment under review",
    expired: "Payment window expired",
    disputed: "Payment disputed",
  };
  const color =
    trip.payment_status === "paid"
      ? colors.success
      : trip.payment_status === "unpaid"
        ? colors.accent
        : colors.error;

  return (
    <Text style={[styles.status, { color }]}>
      {labels[trip.payment_status] ?? trip.payment_status}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    gap: spacing.md,
  },
  mapWrap: { flex: 1 },
  map: { flex: 1 },
  panel: {
    padding: spacing.lg,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tripId: { ...typography.label, color: colors.primary, fontSize: 18 },
  status: { ...typography.caption, fontWeight: "600" },
  route: { ...typography.title, fontSize: 20, color: colors.text },
  meta: { ...typography.body, color: colors.textMuted },
  navHint: {
    ...typography.caption,
    color: colors.textMuted,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  empty: { ...typography.body, color: colors.textMuted },
});

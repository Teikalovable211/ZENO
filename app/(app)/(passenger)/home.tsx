import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { PanicButton } from "@/components/safety/PanicButton";
import { ZenoMap } from "@/components/map/ZenoMap";
import { useTripSafetyMonitor } from "@/hooks/useTripSafetyMonitor";
import { FarePreview } from "@/components/passenger/FarePreview";
import { LandmarkSearch } from "@/components/passenger/LandmarkSearch";
import { VehicleRankPicker } from "@/components/passenger/VehicleRankPicker";
import { useAuth } from "@/providers/AuthProvider";
import { estimateFare } from "@/lib/fare";
import { fetchLandmarks } from "@/lib/landmarks";
import {
  createTripRequest,
  fetchPassengerActiveTrip,
  fetchVehicleRanks,
  subscribeToPassengerTrip,
} from "@/lib/trips";
import { colors, spacing, typography } from "@/constants/theme";
import type { Landmark, Trip, VehicleRank } from "@/types/trip";

export default function PassengerDashboard() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();

  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [ranks, setRanks] = useState<VehicleRank[]>([]);
  const [pickup, setPickup] = useState<Landmark | null>(null);
  const [dropoff, setDropoff] = useState<Landmark | null>(null);
  const [selectedRankId, setSelectedRankId] = useState("economy");
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [showHiring, setShowHiring] = useState(false);

  const safetyActive =
    !!activeTrip && ["accepted", "in_progress", "broadcasting"].includes(activeTrip.status);

  useTripSafetyMonitor(activeTrip, session?.user.id, safetyActive);

  const selectedRank = ranks.find((r) => r.id === selectedRankId) ?? ranks[0];

  const fareEstimate = useMemo(() => {
    if (!pickup || !dropoff || !selectedRank) return null;
    return estimateFare(pickup, dropoff, selectedRank);
  }, [pickup, dropoff, selectedRank]);

  const loadData = useCallback(async () => {
    try {
      const [lm, rk] = await Promise.all([fetchLandmarks(), fetchVehicleRanks()]);
      setLandmarks(lm);
      setRanks(rk);
      if (rk.length && !rk.find((r) => r.id === selectedRankId)) {
        setSelectedRankId(rk[0].id);
      }
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : "Could not load map data");
    } finally {
      setLoading(false);
    }
  }, [selectedRankId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const loc = await Location.getCurrentPositionAsync({});
      setUserLocation({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      if (!pickup && landmarks.length) {
        const nearest = landmarks[0];
        setPickup(nearest);
      }
    })();
  }, [landmarks.length]);

  useEffect(() => {
    if (!session?.user.id) return;

    fetchPassengerActiveTrip(session.user.id).then(setActiveTrip);
    return subscribeToPassengerTrip(session.user.id, setActiveTrip);
  }, [session?.user.id]);

  async function handleRequestRide() {
    if (!session?.user.id || !pickup || !dropoff || !selectedRank || !fareEstimate) {
      Alert.alert("Missing details", "Select pickup, destination, and vehicle rank.");
      return;
    }

    if (pickup.id === dropoff.id) {
      Alert.alert("Invalid route", "Pickup and destination must be different landmarks.");
      return;
    }

    setRequesting(true);
    try {
      const trip = await createTripRequest({
        passenger_id: session.user.id,
        vehicle_rank: selectedRank.id,
        pickup,
        dropoff,
        pickup_latitude: userLocation?.latitude ?? pickup.latitude,
        pickup_longitude: userLocation?.longitude ?? pickup.longitude,
        fare_amount: fareEstimate.fareSbd,
        trip_distance_km: fareEstimate.distanceKm,
      });
      setActiveTrip(trip);
    } catch (e) {
      Alert.alert("Request failed", e instanceof Error ? e.message : "Try again");
    } finally {
      setRequesting(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.mapWrap}>
        <ZenoMap
          userLocation={userLocation}
          pickup={pickup}
          dropoff={dropoff}
          landmarks={landmarks}
        />
      </View>

      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Text style={styles.brand}>ZENO</Text>
          {showHiring ? (
            <Pressable onPress={() => setShowHiring(false)}>
              <Text style={styles.hiringLink}>← Back to rides</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => setShowHiring(true)}>
              <Text style={styles.hiringLink}>Switch to Hiring</Text>
            </Pressable>
          )}
        </View>

        {showHiring ? (
          <Text style={styles.hiringMsg}>
            ZenoJourney vehicle hire — available from your owner dashboard flow (Chapter 6).
          </Text>
        ) : activeTrip ? (
          <ActiveTripStatus trip={activeTrip} />
        ) : (
          <>
            <LandmarkSearch
              landmarks={landmarks}
              pickup={pickup}
              dropoff={dropoff}
              onSelectPickup={setPickup}
              onSelectDropoff={setDropoff}
            />
            <VehicleRankPicker
              ranks={ranks}
              selectedId={selectedRankId}
              onSelect={setSelectedRankId}
            />
            <FarePreview
              fareSbd={fareEstimate?.fareSbd ?? null}
              distanceKm={fareEstimate?.distanceKm ?? null}
              rankLabel={selectedRank?.label ?? ""}
            />
            <Button
              title="Request Ride"
              onPress={handleRequestRide}
              loading={requesting}
            />
          </>
        )}
      </View>
    </View>
  );
}

function ActiveTripStatus({ trip }: { trip: Trip }) {
  const router = useRouter();
  const { session } = useAuth();

  const statusLabel =
    trip.status === "broadcasting"
      ? `Searching for drivers… (Round ${trip.broadcast_round})`
      : trip.status === "accepted"
        ? trip.payment_status === "paid"
          ? `Driver en route · ${trip.trip_id} paid`
          : `Driver assigned — pay via M-Selen`
        : trip.status === "in_progress"
          ? "Trip in progress"
          : trip.status;

  const needsPayment =
    trip.status === "accepted" &&
    trip.intended_payment_method === "m_selen" &&
    trip.payment_status === "unpaid";

  return (
    <View style={styles.activeTrip}>
      <Text style={styles.activeTitle}>{statusLabel}</Text>
      <Text style={styles.activeRoute}>
        {trip.pickup_landmark_name} → {trip.dropoff_landmark_name}
      </Text>
      <Text style={styles.activeFare}>SBD {trip.fare_amount} · Ref {trip.trip_id}</Text>
      {trip.payment_status === "paid" ? (
        <Text style={styles.paidBadge}>Payment confirmed</Text>
      ) : null}
      {needsPayment ? (
        <Button
          title="Pay with M-Selen"
          onPress={() => router.push("/(app)/(passenger)/payment")}
        />
      ) : null}
      {trip.payment_status === "awaiting_review" ? (
        <Text style={styles.reviewText}>Payment verification in progress…</Text>
      ) : null}

      {session?.user.id && ["accepted", "in_progress"].includes(trip.status) ? (
        <PanicButton tripUuid={trip.id} userId={session.user.id} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  mapWrap: {
    flex: 1,
  },
  panel: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: -16,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
    maxHeight: "52%",
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 4,
    color: colors.accent,
  },
  hiringLink: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: "600",
  },
  hiringMsg: {
    ...typography.body,
    color: colors.textMuted,
    lineHeight: 22,
  },
  activeTrip: {
    gap: spacing.sm,
  },
  activeTitle: {
    ...typography.label,
    fontSize: 17,
    color: colors.primary,
  },
  activeRoute: {
    ...typography.body,
    color: colors.text,
  },
  activeFare: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  paidBadge: {
    ...typography.caption,
    color: colors.success,
    fontWeight: "600",
  },
  reviewText: {
    ...typography.caption,
    color: colors.accent,
  },
});

import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ProximityAlertBanner } from "@/components/safety/ProximityAlertBanner";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EarningsSummary } from "@/components/driver/EarningsSummary";
import { OnlineToggle } from "@/components/driver/OnlineToggle";
import { CashCommissionNotice } from "@/components/driver/CashCommissionNotice";
import { TripRequestCard } from "@/components/driver/TripRequestCard";
import { WalletCard } from "@/components/driver/WalletCard";
import { useDriverPaymentAlert } from "@/hooks/useDriverPaymentAlert";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";
import { useNewTripAlert } from "@/hooks/useNewTripAlert";
import { useDriverTripRequests } from "@/hooks/useDriverTripRequests";
import {
  acceptTrip,
  fetchDriverActiveTrip,
  fetchDriverOnline,
  subscribeToDriverTrip,
} from "@/lib/trips";
import {
  fetchDriverEarnings,
  fetchWallet,
  setDriverOnline,
  spendableBalance,
  subscribeToWallet,
  topUpWallet,
} from "@/lib/wallet";
import {
  fetchDriverProximityAlerts,
  subscribeToProximityAlerts,
} from "@/lib/safety";
import type { ProximityAlert } from "@/types/safety";
import { colors, spacing, typography } from "@/constants/theme";
import type { Trip } from "@/types/trip";
import type { DriverEarnings, Wallet } from "@/types/wallet";

export default function DriverDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const driverId = session?.user.id ?? "";

  const [isOnline, setIsOnline] = useState(false);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [topUpLoading, setTopUpLoading] = useState(false);
  const [proximityAlerts, setProximityAlerts] = useState<ProximityAlert[]>([]);

  const { trips, loading: tripsLoading, error, refresh } = useDriverTripRequests(isOnline);

  useNewTripAlert(trips, isOnline && !activeTrip);
  useDriverPaymentAlert(activeTrip);

  const spendable = wallet ? spendableBalance(wallet) : 0;
  const canGoOnline = spendable >= 20;

  const loadDashboard = useCallback(async () => {
    if (!driverId) return;
    const [online, w, e, trip] = await Promise.all([
      fetchDriverOnline(driverId),
      fetchWallet(driverId),
      fetchDriverEarnings(driverId),
      fetchDriverActiveTrip(driverId),
    ]);
    setIsOnline(online);
    setWallet(w);
    setEarnings(e);
    setActiveTrip(trip);
    setLoading(false);
  }, [driverId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!driverId) return;
    const unsubWallet = subscribeToWallet(driverId, setWallet);
    const unsubTrip = subscribeToDriverTrip(driverId, setActiveTrip);
    fetchDriverProximityAlerts(driverId).then(setProximityAlerts);
    const unsubProximity = subscribeToProximityAlerts(driverId, setProximityAlerts);
    return () => {
      unsubWallet();
      unsubTrip();
      unsubProximity();
    };
  }, [driverId]);

  async function onRefresh() {
    setRefreshing(true);
    await loadDashboard();
    refresh();
    setRefreshing(false);
  }

  async function toggleOnline(value: boolean) {
    if (!driverId) return;
    const { error: err } = await setDriverOnline(driverId, value);
    if (err) {
      Alert.alert("Cannot go online", err);
      return;
    }
    setIsOnline(value);
    if (value) refresh();
  }

  async function handleTopUp() {
    if (!driverId) return;
    setTopUpLoading(true);
    const { wallet: updated, error: err } = await topUpWallet(driverId, 25, "available");
    setTopUpLoading(false);
    if (err) {
      Alert.alert("Top-up failed", err);
      return;
    }
    setWallet(updated);
    Alert.alert("Wallet topped up", "SBD 25 added to available balance (sandbox).");
  }

  async function handleAccept(trip: Trip) {
    if (!driverId) return;
    setAcceptingId(trip.id);
    try {
      const accepted = await acceptTrip(trip.id, driverId, "HON-REG");
      setActiveTrip(accepted);
      router.push({ pathname: "/(app)/(driver)/active-trip", params: { tripId: accepted.trip_id } });
    } catch (e) {
      Alert.alert(
        "Could not accept",
        e instanceof Error ? e.message : "Trip may have been taken or expired"
      );
    } finally {
      setAcceptingId(null);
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
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.brand}>ZENO · ZenoRide Driver</Text>

        <Button
          title="Open Dispatch Desk (Safety)"
          variant="ghost"
          onPress={() => router.push("/dispatch/desk")}
        />

        {proximityAlerts[0] ? (
          <ProximityAlertBanner
            alert={proximityAlerts[0]}
            onAck={() =>
              setProximityAlerts((prev) => prev.filter((a) => a.id !== proximityAlerts[0].id))
            }
          />
        ) : null}

        <WalletCard wallet={wallet} onTopUp={handleTopUp} loading={topUpLoading} />
        <CashCommissionNotice wallet={wallet} />
        <EarningsSummary earnings={earnings} />

        <OnlineToggle
          isOnline={isOnline}
          canGoOnline={canGoOnline}
          spendableSbd={spendable}
          onToggle={toggleOnline}
        />

        {activeTrip ? (
          <View style={styles.activeBanner}>
            <Text style={styles.activeTitle}>Active trip · {activeTrip.trip_id}</Text>
            <Text style={styles.activeRoute}>
              {activeTrip.pickup_landmark_name} → {activeTrip.dropoff_landmark_name}
            </Text>
            <Text style={styles.paymentStatus}>
              Payment: {activeTrip.payment_status === "paid" ? "Confirmed" : "Awaiting passenger"}
            </Text>
            <Button
              title="Open navigation"
              onPress={() =>
                router.push({
                  pathname: "/(app)/(driver)/active-trip",
                  params: { tripId: activeTrip.trip_id },
                })
              }
            />
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Trip requests</Text>

        {!isOnline ? (
          <Text style={styles.hint}>Go online to receive requests with a 30s acceptance window.</Text>
        ) : tripsLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.lg }} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : trips.length === 0 ? (
          <Text style={styles.hint}>Waiting for passenger requests in Zone 1…</Text>
        ) : (
          trips.map((trip) => (
            <TripRequestCard
              key={`${trip.id}-${trip.broadcast_round}-${trip.broadcast_expires_at}`}
              trip={trip}
              onAccept={handleAccept}
              accepting={acceptingId === trip.id}
            />
          ))
        )}
      </ScrollView>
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
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
    gap: spacing.md,
  },
  brand: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.accent,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    ...typography.label,
    fontSize: 16,
    color: colors.text,
    marginTop: spacing.sm,
  },
  hint: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: "center",
    marginVertical: spacing.md,
  },
  error: {
    color: colors.error,
    textAlign: "center",
  },
  activeBanner: {
    backgroundColor: "#E8F5F0",
    borderRadius: 16,
    padding: spacing.lg,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  activeTitle: {
    ...typography.label,
    color: colors.primary,
  },
  activeRoute: {
    ...typography.body,
    fontWeight: "600",
  },
  paymentStatus: {
    ...typography.caption,
    color: colors.textMuted,
  },
});

import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PaymentInstructions } from "@/components/payment/PaymentInstructions";
import { useAuth } from "@/providers/AuthProvider";
import { fetchPassengerActiveTrip } from "@/lib/trips";
import { useEffect, useState } from "react";
import { colors } from "@/constants/theme";
import type { Trip } from "@/types/trip";

export default function PassengerPaymentScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.user.id) return;
    fetchPassengerActiveTrip(session.user.id).then((t) => {
      setTrip(t);
      setLoading(false);
    });
  }, [session?.user.id]);

  if (loading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!trip) {
    router.replace("/(app)/(passenger)/home");
    return null;
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <PaymentInstructions
        trip={trip}
        passengerId={session!.user.id}
        passengerPhone={session!.user.phone}
        onPaid={() => router.replace("/(app)/(passenger)/home")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});

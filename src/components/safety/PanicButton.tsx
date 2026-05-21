import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import * as Location from "expo-location";
import { triggerPanicButton } from "@/lib/safety";
import { colors, spacing } from "@/constants/theme";

type PanicButtonProps = {
  tripUuid: string;
  userId: string;
  compact?: boolean;
};

export function PanicButton({ tripUuid, userId, compact }: PanicButtonProps) {
  const [loading, setLoading] = useState(false);

  async function handlePanic() {
    Alert.alert(
      "Emergency SOS",
      "This will alert ZENO Dispatch, your emergency contacts via SMS, and log your GPS location. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Send SOS",
          style: "destructive",
          onPress: async () => {
            setLoading(true);
            Vibration.vibrate([0, 400, 200, 400]);

            try {
              const { status } = await Location.requestForegroundPermissionsAsync();
              if (status !== "granted") {
                Alert.alert("Location required", "Enable location for emergency GPS.");
                setLoading(false);
                return;
              }

              const loc = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.BestForNavigation,
              });

              const { incident, error } = await triggerPanicButton(
                tripUuid,
                userId,
                loc.coords.latitude,
                loc.coords.longitude
              );

              if (error) {
                Alert.alert("SOS failed", error);
                return;
              }

              Alert.alert(
                "SOS sent",
                `Emergency services notified. Reference: ${incident?.trip_reference ?? tripUuid}. ZENO Dispatch Honiara is responding.`
              );
            } catch (e) {
              Alert.alert("Error", e instanceof Error ? e.message : "Could not send SOS");
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  }

  if (compact) {
    return (
      <Pressable
        style={[styles.compact, loading && styles.loading]}
        onPress={handlePanic}
        disabled={loading}
      >
        <Text style={styles.compactText}>SOS</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.wrapper}>
      <Pressable
        style={[styles.button, loading && styles.loading]}
        onPress={handlePanic}
        disabled={loading}
      >
        <Text style={styles.icon}>🆘</Text>
        <Text style={styles.label}>{loading ? "Sending…" : "PANIC / SOS"}</Text>
        <Text style={styles.hint}>Dispatch · SMS · GPS</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
  },
  button: {
    backgroundColor: colors.error,
    borderRadius: 80,
    width: 120,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  compact: {
    backgroundColor: colors.error,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  compactText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 14,
  },
  loading: {
    opacity: 0.7,
  },
  icon: {
    fontSize: 28,
  },
  label: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 1,
  },
  hint: {
    color: "#FEE2E2",
    fontSize: 9,
  },
});

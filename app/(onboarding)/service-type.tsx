import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { OnboardingScreen } from "@/components/onboarding/OnboardingScreen";
import { RoleCard } from "@/components/onboarding/RoleCard";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/providers/ProfileProvider";
import { saveServiceType } from "@/lib/profile";
import type { ServiceType } from "@/types/profile";
import { spacing } from "@/constants/theme";

export default function ServiceTypeScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { refreshProfile } = useProfile();
  const [serviceType, setServiceType] = useState<ServiceType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleContinue() {
    if (!serviceType || !session?.user.id) {
      setError("Select the service you want to offer.");
      return;
    }

    setLoading(true);
    const result = await saveServiceType(session.user.id, serviceType);
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    await refreshProfile();

    if (serviceType === "zenoride") {
      router.replace("/(onboarding)/zenoride");
    } else {
      router.replace("/(onboarding)/zenojourney");
    }
  }

  return (
    <OnboardingScreen
      title="Choose your service"
      subtitle="Select which ZENO service you want to register for."
      footer={<Button title="Continue" onPress={handleContinue} loading={loading} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <RoleCard
        title="ZenoRide"
        description="Register as a taxi driver offering passenger rides"
        icon="🚕"
        selected={serviceType === "zenoride"}
        onPress={() => setServiceType("zenoride")}
      />

      <RoleCard
        title="ZenoJourney"
        description="Register as a vehicle owner listing a vehicle for daily hire"
        icon="🛻"
        selected={serviceType === "zenojourney"}
        onPress={() => setServiceType("zenojourney")}
      />
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  error: {
    color: "#DC2626",
    marginBottom: spacing.sm,
  },
});

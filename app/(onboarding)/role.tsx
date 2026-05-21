import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { OnboardingScreen } from "@/components/onboarding/OnboardingScreen";
import { RoleCard } from "@/components/onboarding/RoleCard";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/providers/ProfileProvider";
import { saveRoleSelection } from "@/lib/profile";
import type { UserRole } from "@/types/profile";
import { spacing } from "@/constants/theme";

export default function RoleSelectionScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { refreshProfile } = useProfile();
  const [role, setRole] = useState<UserRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleContinue() {
    if (!role || !session?.user.id) {
      setError("Select how you will use ZENO.");
      return;
    }

    setError(null);
    setLoading(true);
    const result = await saveRoleSelection(session.user.id, role);
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    await refreshProfile();

    if (role === "passenger") {
      router.replace("/(onboarding)/passenger");
    } else {
      router.replace("/(onboarding)/service-type");
    }
  }

  return (
    <OnboardingScreen
      title="How will you use ZENO?"
      subtitle="Choose your role. You can only select one path during registration."
      footer={<Button title="Continue" onPress={handleContinue} loading={loading} />}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <RoleCard
        title="Passenger"
        description="Request rides and hire vehicles"
        icon="🧳"
        selected={role === "passenger"}
        onPress={() => setRole("passenger")}
      />

      <RoleCard
        title="Service Provider"
        description="Offer rides or list a vehicle for hire"
        icon="🚗"
        selected={role === "service_provider"}
        onPress={() => setRole("service_provider")}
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

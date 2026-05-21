import { useState } from "react";
import { Linking, Text } from "react-native";
import { useRouter } from "expo-router";
import { OnboardingScreen } from "@/components/onboarding/OnboardingScreen";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/providers/ProfileProvider";
import { savePassengerRegistration } from "@/lib/profile";
import { DEFAULT_COUNTRY_CODE } from "@/utils/phone";
import { TERMS_URL } from "@/constants/onboarding";
import { colors } from "@/constants/theme";

export default function PassengerRegistrationScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { refreshProfile } = useProfile();

  const [fullName, setFullName] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [gpsConsent, setGpsConsent] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!fullName.trim()) {
      setError("Enter your full name.");
      return;
    }
    if (!emergencyName.trim() || !emergencyPhone.trim()) {
      setError("Emergency contact name and phone are required for SOS alerts.");
      return;
    }
    if (!gpsConsent) {
      setError("GPS tracking consent is required for ride safety.");
      return;
    }
    if (!termsAccepted) {
      setError("You must accept the Terms and Conditions.");
      return;
    }

    if (!session?.user.id) return;

    setError(null);
    setLoading(true);

    const result = await savePassengerRegistration(session.user.id, {
      full_name: fullName.trim(),
      emergency_contact_name: emergencyName.trim(),
      emergency_contact_phone: emergencyPhone.trim(),
      gps_tracking_consent: gpsConsent,
    });

    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    await refreshProfile();
    router.replace("/(app)/(passenger)/home");
  }

  return (
    <OnboardingScreen
      title="Passenger registration"
      subtitle="A few details for your safety before you request rides."
      footer={<Button title="Go to Passenger Dashboard" onPress={handleSubmit} loading={loading} />}
    >
      <TextInput label="Full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
      <TextInput
        label="Emergency contact name"
        value={emergencyName}
        onChangeText={setEmergencyName}
        autoCapitalize="words"
      />
      <TextInput
        label="Emergency contact phone"
        prefix={DEFAULT_COUNTRY_CODE}
        value={emergencyPhone}
        onChangeText={setEmergencyPhone}
        keyboardType="phone-pad"
      />

      <Checkbox
        label="I consent to GPS tracking during active trips for safety and SOS alerts."
        checked={gpsConsent}
        onToggle={() => setGpsConsent((v) => !v)}
      />

      <Checkbox
        label="I accept the Terms and Conditions"
        checked={termsAccepted}
        onToggle={() => setTermsAccepted((v) => !v)}
      />

      <Text style={{ color: colors.primary }} onPress={() => Linking.openURL(TERMS_URL)}>
        View Terms and Conditions
      </Text>

      {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
    </OnboardingScreen>
  );
}

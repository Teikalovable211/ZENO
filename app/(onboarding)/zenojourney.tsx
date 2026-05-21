import { useState } from "react";
import { Linking, Text } from "react-native";
import { useRouter } from "expo-router";
import { OnboardingScreen } from "@/components/onboarding/OnboardingScreen";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { DocumentUpload } from "@/components/ui/DocumentUpload";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/providers/ProfileProvider";
import { saveZenoJourneyRegistration } from "@/lib/profile";
import { pickDocument, uploadRegistrationDocument } from "@/lib/storage";
import { DEFAULT_COUNTRY_CODE } from "@/utils/phone";
import { TERMS_URL } from "@/constants/onboarding";
import { colors } from "@/constants/theme";

export default function ZenoJourneyRegistrationScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { refreshProfile } = useProfile();

  const [fullName, setFullName] = useState("");
  const [mSelenPhone, setMSelenPhone] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [plate, setPlate] = useState("");
  const [dailyPrice, setDailyPrice] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [regoFile, setRegoFile] = useState<string | null>(null);
  const [regoUri, setRegoUri] = useState<string | null>(null);
  const [insuranceFile, setInsuranceFile] = useState<string | null>(null);
  const [insuranceUri, setInsuranceUri] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function pickRego() {
    const file = await pickDocument();
    if (file) {
      setRegoFile(file.name);
      setRegoUri(file.uri);
    }
  }

  async function pickInsurance() {
    const file = await pickDocument();
    if (file) {
      setInsuranceFile(file.name);
      setInsuranceUri(file.uri);
    }
  }

  async function handleSubmit() {
    const price = parseFloat(dailyPrice);
    const vehicleYear = parseInt(year, 10);

    if (!fullName.trim() || !mSelenPhone.trim() || !make.trim() || !model.trim()) {
      setError("Complete all required vehicle and owner fields.");
      return;
    }
    if (!plate.trim() || Number.isNaN(vehicleYear) || Number.isNaN(price)) {
      setError("Enter valid vehicle year, plate, and daily hire price (SBD).");
      return;
    }
    if (!emergencyName.trim() || !emergencyPhone.trim()) {
      setError("Emergency contact is required.");
      return;
    }
    if (!regoUri || !insuranceUri) {
      setError("Upload vehicle registration and insurance verification documents.");
      return;
    }
    if (!termsAccepted) {
      setError("Accept the Terms and Conditions to continue.");
      return;
    }

    if (!session?.user.id) return;

    setLoading(true);
    setError(null);

    const regoUpload = await uploadRegistrationDocument(
      session.user.id,
      "zenojourney",
      "vehicle-registration",
      regoUri
    );
    if (regoUpload.error || !regoUpload.url) {
      setLoading(false);
      setError(regoUpload.error ?? "Failed to upload vehicle registration.");
      return;
    }

    const insuranceUpload = await uploadRegistrationDocument(
      session.user.id,
      "zenojourney",
      "insurance",
      insuranceUri
    );
    if (insuranceUpload.error || !insuranceUpload.url) {
      setLoading(false);
      setError(insuranceUpload.error ?? "Failed to upload insurance document.");
      return;
    }

    const result = await saveZenoJourneyRegistration(session.user.id, {
      full_name: fullName.trim(),
      m_selen_phone: mSelenPhone.trim(),
      vehicle_make: make.trim(),
      vehicle_model: model.trim(),
      vehicle_year: vehicleYear,
      vehicle_plate: plate.trim(),
      vehicle_registration_document_url: regoUpload.url,
      insurance_document_url: insuranceUpload.url,
      daily_hire_price: price,
      linked_driver_name: driverName.trim() || undefined,
      linked_driver_phone: driverPhone.trim() || undefined,
      emergency_contact_name: emergencyName.trim(),
      emergency_contact_phone: emergencyPhone.trim(),
    });

    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    await refreshProfile();
    router.replace("/(onboarding)/pending");
  }

  return (
    <OnboardingScreen
      title="ZenoJourney owner registration"
      subtitle="List your vehicle for daily hire. Admin approval is required before your listing goes live."
      footer={<Button title="Submit for verification" onPress={handleSubmit} loading={loading} />}
    >
      <TextInput label="Full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
      <TextInput
        label="Phone linked to M-Selen account"
        prefix={DEFAULT_COUNTRY_CODE}
        value={mSelenPhone}
        onChangeText={setMSelenPhone}
        keyboardType="phone-pad"
      />
      <TextInput label="Vehicle make" value={make} onChangeText={setMake} />
      <TextInput label="Vehicle model" value={model} onChangeText={setModel} />
      <TextInput label="Vehicle year" value={year} onChangeText={setYear} keyboardType="number-pad" />
      <TextInput label="Registration plate" value={plate} onChangeText={setPlate} autoCapitalize="characters" />
      <TextInput
        label="Daily hire price (SBD)"
        value={dailyPrice}
        onChangeText={setDailyPrice}
        keyboardType="decimal-pad"
      />
      <TextInput
        label="Linked driver name (optional)"
        value={driverName}
        onChangeText={setDriverName}
        placeholder="For self-driven, leave blank"
      />
      <TextInput
        label="Linked driver phone (optional)"
        prefix={DEFAULT_COUNTRY_CODE}
        value={driverPhone}
        onChangeText={setDriverPhone}
        keyboardType="phone-pad"
      />
      <TextInput
        label="Emergency contact name"
        value={emergencyName}
        onChangeText={setEmergencyName}
      />
      <TextInput
        label="Emergency contact phone"
        prefix={DEFAULT_COUNTRY_CODE}
        value={emergencyPhone}
        onChangeText={setEmergencyPhone}
        keyboardType="phone-pad"
      />

      <DocumentUpload label="Vehicle registration document" fileName={regoFile} onPick={pickRego} />
      <DocumentUpload
        label="Third-party insurance verification"
        fileName={insuranceFile}
        onPick={pickInsurance}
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

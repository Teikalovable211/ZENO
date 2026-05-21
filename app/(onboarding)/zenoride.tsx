import { useState } from "react";
import { Linking, Text } from "react-native";
import { useRouter } from "expo-router";
import { OnboardingScreen } from "@/components/onboarding/OnboardingScreen";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { DocumentUpload } from "@/components/ui/DocumentUpload";
import { SelectField } from "@/components/ui/SelectField";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/providers/AuthProvider";
import { useProfile } from "@/providers/ProfileProvider";
import { saveZenoRideRegistration } from "@/lib/profile";
import { pickDocument, uploadRegistrationDocument } from "@/lib/storage";
import { DEFAULT_COUNTRY_CODE } from "@/utils/phone";
import { DEFAULT_ZONE, TERMS_URL, VEHICLE_TYPES } from "@/constants/onboarding";
import { colors } from "@/constants/theme";

export default function ZenoRideRegistrationScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { refreshProfile } = useProfile();

  const phone = session?.user.phone ?? "";

  const [fullName, setFullName] = useState("");
  const [vehicleType, setVehicleType] = useState<string>(VEHICLE_TYPES[0]);
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [licenseFile, setLicenseFile] = useState<string | null>(null);
  const [licenseUri, setLicenseUri] = useState<string | null>(null);
  const [regoFile, setRegoFile] = useState<string | null>(null);
  const [regoUri, setRegoUri] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function pickLicense() {
    const file = await pickDocument();
    if (file) {
      setLicenseFile(file.name);
      setLicenseUri(file.uri);
    }
  }

  async function pickRego() {
    const file = await pickDocument();
    if (file) {
      setRegoFile(file.name);
      setRegoUri(file.uri);
    }
  }

  async function handleSubmit() {
    if (!fullName.trim() || !ownerName.trim() || !ownerPhone.trim()) {
      setError("Complete all required fields.");
      return;
    }
    if (!emergencyName.trim() || !emergencyPhone.trim()) {
      setError("Emergency contact is required for the SOS safety system.");
      return;
    }
    if (!licenseUri || !regoUri) {
      setError("Upload your driver's license and vehicle registration.");
      return;
    }
    if (!termsAccepted) {
      setError("Accept the Terms and Conditions to continue.");
      return;
    }

    if (!session?.user.id) return;

    setLoading(true);
    setError(null);

    const licenseUpload = await uploadRegistrationDocument(
      session.user.id,
      "zenoride",
      "license",
      licenseUri,
      "image/jpeg"
    );
    if (licenseUpload.error || !licenseUpload.url) {
      setLoading(false);
      setError(licenseUpload.error ?? "Failed to upload license.");
      return;
    }

    const regoUpload = await uploadRegistrationDocument(
      session.user.id,
      "zenoride",
      "vehicle-registration",
      regoUri,
      "image/jpeg"
    );
    if (regoUpload.error || !regoUpload.url) {
      setLoading(false);
      setError(regoUpload.error ?? "Failed to upload vehicle registration.");
      return;
    }

    const result = await saveZenoRideRegistration(session.user.id, {
      full_name: fullName.trim(),
      phone,
      license_document_url: licenseUpload.url,
      vehicle_registration_document_url: regoUpload.url,
      vehicle_type: vehicleType,
      vehicle_owner_name: ownerName.trim(),
      vehicle_owner_phone: ownerPhone.trim(),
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
      title="ZenoRide driver registration"
      subtitle={`Zone: ${DEFAULT_ZONE.label} (auto-assigned at MVP). Your account will be reviewed before you can go online.`}
      footer={<Button title="Submit for verification" onPress={handleSubmit} loading={loading} />}
    >
      <TextInput label="Full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" />
      <TextInput label="Phone number" value={phone} editable={false} />
      <SelectField
        label="Vehicle type"
        value={vehicleType}
        options={VEHICLE_TYPES}
        onChange={setVehicleType}
      />
      <TextInput
        label="Linked vehicle owner name"
        value={ownerName}
        onChangeText={setOwnerName}
        placeholder="If you do not own the vehicle"
      />
      <TextInput
        label="Linked vehicle owner phone"
        prefix={DEFAULT_COUNTRY_CODE}
        value={ownerPhone}
        onChangeText={setOwnerPhone}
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

      <DocumentUpload label="Driver's license" fileName={licenseFile} onPick={pickLicense} />
      <DocumentUpload
        label="Vehicle registration document"
        fileName={regoFile}
        onPick={pickRego}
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

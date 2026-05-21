import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/providers/AuthProvider";
import { colors, spacing } from "@/constants/theme";

export default function VerifyScreen() {
  const router = useRouter();
  const { pendingPhone, verifyOtp, sendOtp, setPendingPhone } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleVerify() {
    setError(null);
    setLoading(true);

    const result = await verifyOtp(code);
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.replace("/");
  }

  async function handleResend() {
    if (!pendingPhone) {
      router.replace("/(auth)/phone");
      return;
    }

    setError(null);
    setResending(true);
    const result = await sendOtp(pendingPhone);
    setResending(false);

    if (result.error) {
      setError(result.error);
    }
  }

  function handleChangeNumber() {
    setPendingPhone(null);
    router.replace("/(auth)/phone");
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <AuthHeader
          title="Enter your code"
          subtitle={
            pendingPhone
              ? `We sent a 6-digit code to ${pendingPhone}`
              : "Request a new code to continue."
          }
        />

        <View style={styles.form}>
          <TextInput
            label="Verification code"
            placeholder="123456"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            error={error}
          />

          <Button title="Verify & continue" onPress={handleVerify} loading={loading} />

          <Button
            title="Resend code"
            variant="secondary"
            onPress={handleResend}
            loading={resending}
          />

          <Button
            title="Use a different number"
            variant="ghost"
            onPress={handleChangeNumber}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingTop: spacing.xl * 2,
    justifyContent: "center",
  },
  form: {
    gap: spacing.md,
  },
});

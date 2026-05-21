import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/providers/AuthProvider";
import { colors, spacing } from "@/constants/theme";
import { DEFAULT_COUNTRY_CODE } from "@/utils/phone";

export default function PhoneScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isSignUp = mode !== "login";
  const { sendOtp, signInWithGoogle } = useAuth();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function handleSendCode() {
    setError(null);
    setLoading(true);

    const result = await sendOtp(phone);
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.push("/(auth)/verify");
  }

  async function handleGoogleSignIn() {
    setError(null);
    setGoogleLoading(true);

    const result = await signInWithGoogle();
    setGoogleLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.replace("/");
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
          title={isSignUp ? "Create your account" : "Welcome back"}
          subtitle={
            isSignUp
              ? "Verify your Solomon Islands mobile number to get started."
              : "Sign in with your mobile number to continue to your dashboard."
          }
        />

        <View style={styles.form}>
          <TextInput
            label="Mobile number"
            prefix={DEFAULT_COUNTRY_CODE}
            placeholder="7123456"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            error={error}
          />

          <Text style={styles.hint}>
            We will send a one-time code via SMS. Standard message rates may apply.
          </Text>

          <Button title="Send code" onPress={handleSendCode} loading={loading} />

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <Button
            title="Continue with Google"
            variant="secondary"
            onPress={handleGoogleSignIn}
            loading={googleLoading}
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
  hint: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 20,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginVertical: spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    color: colors.textMuted,
    fontSize: 13,
  },
});

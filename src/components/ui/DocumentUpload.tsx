import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/constants/theme";

type DocumentUploadProps = {
  label: string;
  fileName?: string | null;
  onPick: () => void;
  error?: string | null;
};

export function DocumentUpload({ label, fileName, onPick, error }: DocumentUploadProps) {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={[styles.box, error ? styles.boxError : null]} onPress={onPick}>
        <Text style={styles.boxTitle}>{fileName ? "Document selected" : "Tap to upload"}</Text>
        <Text style={styles.boxHint} numberOfLines={1}>
          {fileName ?? "Image or PDF"}
        </Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  label: {
    ...typography.label,
    color: colors.text,
  },
  box: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    borderStyle: "dashed",
    padding: spacing.md,
    gap: spacing.xs,
  },
  boxError: {
    borderColor: colors.error,
  },
  boxTitle: {
    ...typography.label,
    color: colors.primary,
  },
  boxHint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  error: {
    ...typography.caption,
    color: colors.error,
  },
});

import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/constants/theme";

type CheckboxProps = {
  label: string;
  checked: boolean;
  onToggle: () => void;
  error?: string | null;
};

export function Checkbox({ label, checked, onToggle, error }: CheckboxProps) {
  return (
    <View style={styles.wrapper}>
      <Pressable style={styles.row} onPress={onToggle}>
        <View style={[styles.box, checked && styles.boxChecked]}>
          {checked ? <Text style={styles.tick}>✓</Text> : null}
        </View>
        <Text style={styles.label}>{label}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  boxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tick: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  label: {
    ...typography.body,
    flex: 1,
    color: colors.text,
    lineHeight: 22,
  },
  error: {
    ...typography.caption,
    color: colors.error,
  },
});

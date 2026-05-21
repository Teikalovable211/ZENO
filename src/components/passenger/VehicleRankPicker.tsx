import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/constants/theme";
import type { VehicleRank } from "@/types/trip";

type VehicleRankPickerProps = {
  ranks: VehicleRank[];
  selectedId: string;
  onSelect: (id: string) => void;
};

export function VehicleRankPicker({ ranks, selectedId, onSelect }: VehicleRankPickerProps) {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>Vehicle rank</Text>
      <View style={styles.row}>
        {ranks.map((rank) => {
          const selected = rank.id === selectedId;
          return (
            <Pressable
              key={rank.id}
              style={[styles.card, selected && styles.cardSelected]}
              onPress={() => onSelect(rank.id)}
            >
              <Text style={[styles.title, selected && styles.titleSelected]}>
                {rank.label}
              </Text>
              <Text style={[styles.desc, selected && styles.descSelected]}>
                {rank.description}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  card: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 2,
  },
  cardSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  title: {
    ...typography.label,
    fontSize: 13,
    color: colors.text,
  },
  titleSelected: {
    color: "#fff",
  },
  desc: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
  },
  descSelected: {
    color: "#E8F5F0",
  },
});

import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { TextInput } from "@/components/ui/TextInput";
import { searchLandmarks } from "@/lib/landmarks";
import { colors, spacing, typography } from "@/constants/theme";
import type { Landmark } from "@/types/trip";

type LandmarkSearchProps = {
  landmarks: Landmark[];
  pickup: Landmark | null;
  dropoff: Landmark | null;
  onSelectPickup: (landmark: Landmark) => void;
  onSelectDropoff: (landmark: Landmark) => void;
};

export function LandmarkSearch({
  landmarks,
  pickup,
  dropoff,
  onSelectPickup,
  onSelectDropoff,
}: LandmarkSearchProps) {
  const [activeField, setActiveField] = useState<"pickup" | "dropoff">("dropoff");
  const [query, setQuery] = useState("");

  const results = useMemo(() => searchLandmarks(landmarks, query), [landmarks, query]);

  function handleSelect(item: Landmark) {
    if (activeField === "pickup") {
      onSelectPickup(item);
    } else {
      onSelectDropoff(item);
    }
    setQuery("");
  }

  const showResults = query.length > 0;

  return (
    <View style={styles.wrapper}>
      <TextInput
        label="Pickup landmark"
        value={activeField === "pickup" ? query || pickup?.name || "" : pickup?.name || ""}
        placeholder="Search pickup..."
        onChangeText={(t) => {
          setQuery(t);
          setActiveField("pickup");
        }}
        onFocus={() => setActiveField("pickup")}
      />

      <TextInput
        label="Destination landmark"
        value={activeField === "dropoff" ? query || dropoff?.name || "" : dropoff?.name || ""}
        placeholder="Central Market, Point Cruz..."
        onChangeText={(t) => {
          setQuery(t);
          setActiveField("dropoff");
        }}
        onFocus={() => setActiveField("dropoff")}
      />

      {showResults ? (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          renderItem={({ item }) => (
            <Pressable style={styles.result} onPress={() => handleSelect(item)}>
              <Text style={styles.resultName}>{item.name}</Text>
              <Text style={styles.resultZone}>Zone 1 — Honiara</Text>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>No landmarks match your search.</Text>
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  list: {
    maxHeight: 120,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  result: {
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultName: {
    ...typography.label,
    color: colors.text,
  },
  resultZone: {
    ...typography.caption,
    color: colors.textMuted,
  },
  empty: {
    padding: spacing.md,
    ...typography.caption,
    color: colors.textMuted,
  },
});

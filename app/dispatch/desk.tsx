import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/providers/AuthProvider";
import {
  dispatchAcknowledge,
  dispatchResolve,
  dispatchVoiceContact,
  escalateSosIncident,
  fetchIncidentEvents,
  fetchOpenIncidents,
  subscribeToSafetyIncidents,
  triggerTypeLabel,
} from "@/lib/safety";
import { useSosEscalation } from "@/hooks/useSosEscalation";
import { DISPATCH_DESK_LABEL } from "@/constants/safety";
import { colors, spacing, typography } from "@/constants/theme";
import type { DispatchDeskEvent, SafetyIncident } from "@/types/safety";

export default function DispatchDeskScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const operatorId = session?.user.id ?? "";

  const [incidents, setIncidents] = useState<SafetyIncident[]>([]);
  const [selected, setSelected] = useState<SafetyIncident | null>(null);
  const [events, setEvents] = useState<DispatchDeskEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const list = await fetchOpenIncidents();
    setIncidents(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    return subscribeToSafetyIncidents(setIncidents);
  }, [load]);

  useSosEscalation(selected);

  useEffect(() => {
    if (!selected) {
      setEvents([]);
      return;
    }
    fetchIncidentEvents(selected.id).then(setEvents);
    const interval = setInterval(() => {
      fetchIncidentEvents(selected.id).then(setEvents);
      load();
    }, 5000);
    return () => clearInterval(interval);
  }, [selected?.id, load]);

  async function handleAck(incident: SafetyIncident) {
    await dispatchAcknowledge(incident.id, operatorId);
    load();
    setSelected(incident);
  }

  async function handleVoice(incident: SafetyIncident) {
    await dispatchVoiceContact(incident.id, operatorId);
    Alert.alert("Voice contact logged", "60s escalation timer paused if contact made.");
    load();
  }

  async function handleEscalate(incident: SafetyIncident) {
    await escalateSosIncident(incident.id);
    Alert.alert("Escalated", "Nearby drivers alerted with vehicle plate and location.");
    load();
  }

  async function handlePolice(incident: SafetyIncident) {
    Linking.openURL("tel:999");
    Alert.alert("Police coordination", "Log outcome in resolve notes.");
  }

  async function handleResolve(incident: SafetyIncident, falseAlarm: boolean) {
    await dispatchResolve(incident.id, operatorId, undefined, falseAlarm);
    setSelected(null);
    load();
  }

  if (loading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </Pressable>
        <Text style={styles.title}>Dispatch Desk</Text>
        <Text style={styles.subtitle}>{DISPATCH_DESK_LABEL}</Text>
      </View>

      <FlatList
        data={incidents}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No active safety incidents</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={[styles.card, selected?.id === item.id && styles.cardSelected]}
            onPress={() => setSelected(item)}
          >
            <Text style={styles.cardRef}>{item.trip_reference ?? "No trip"}</Text>
            <Text style={styles.cardType}>{triggerTypeLabel(item.trigger_type)}</Text>
            <Text style={styles.cardStatus}>{item.status}</Text>
            <Text style={styles.cardLoc}>
              {item.passenger_name} / {item.driver_name ?? "—"} · {item.vehicle_plate ?? "—"}
            </Text>
          </Pressable>
        )}
      />

      {selected ? (
        <View style={styles.detail}>
          <Text style={styles.detailTitle}>{selected.trip_reference} · {selected.status}</Text>
          <Text style={styles.detailMeta}>
            GPS {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}
          </Text>
          <Text style={styles.detailDesc}>{selected.description}</Text>

          {events.map((e) => (
            <Text key={e.id} style={styles.event}>
              · {e.event_type} {e.notes ? `— ${e.notes}` : ""}
            </Text>
          ))}

          <Button title="Acknowledge" onPress={() => handleAck(selected)} />
          <Button title="Voice contact made" variant="secondary" onPress={() => handleVoice(selected)} />
          <Button title="Escalate (60s+ no contact)" variant="secondary" onPress={() => handleEscalate(selected)} />
          <Button title="Call police (999)" variant="secondary" onPress={() => handlePolice(selected)} />
          <Button title="Resolve" onPress={() => handleResolve(selected, false)} />
          <Button title="False alarm" variant="ghost" onPress={() => handleResolve(selected, true)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { padding: spacing.lg, gap: spacing.xs },
  back: { ...typography.caption, color: colors.primary },
  title: { ...typography.title, color: colors.error },
  subtitle: { ...typography.caption, color: colors.textMuted },
  list: { padding: spacing.lg, paddingTop: 0, gap: spacing.sm },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: spacing.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  cardSelected: { borderColor: colors.error, borderWidth: 2 },
  cardRef: { ...typography.label, color: colors.primary },
  cardType: { ...typography.body, fontWeight: "600" },
  cardStatus: { ...typography.caption, color: colors.accent },
  cardLoc: { ...typography.caption, color: colors.textMuted },
  detail: {
    borderTopWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: "#FFF5F5",
    maxHeight: 320,
  },
  detailTitle: { ...typography.label, fontSize: 16 },
  detailMeta: { ...typography.caption, color: colors.textMuted },
  detailDesc: { ...typography.body },
  event: { ...typography.caption, color: colors.text },
});

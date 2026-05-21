import { supabase } from "@/lib/supabase";
import type { SafetyIncident, ProximityAlert, DispatchDeskEvent } from "@/types/safety";
import type { SafetyTriggerType } from "@/types/safety";

export async function triggerPanicButton(
  tripUuid: string,
  userId: string,
  latitude: number,
  longitude: number
): Promise<{ incident: SafetyIncident | null; error: string | null }> {
  const { data, error } = await supabase.rpc("trigger_safety_incident", {
    p_trip_uuid: tripUuid,
    p_triggered_by: userId,
    p_trigger_type: "panic_button",
    p_latitude: latitude,
    p_longitude: longitude,
    p_description: "Panic button activated",
  });

  if (error) return { incident: null, error: error.message };
  return { incident: data as SafetyIncident, error: null };
}

export async function processLocationPing(
  tripUuid: string,
  userId: string,
  latitude: number,
  longitude: number,
  accuracyM?: number,
  speedMps?: number
) {
  const { data, error } = await supabase.rpc("process_trip_location_ping", {
    p_trip_uuid: tripUuid,
    p_user_id: userId,
    p_latitude: latitude,
    p_longitude: longitude,
    p_accuracy_m: accuracyM ?? null,
    p_speed_mps: speedMps ?? null,
  });

  if (error) return { ok: false, error: error.message };
  return data as Record<string, unknown>;
}

export async function escalateSosIncident(incidentId: string) {
  const { data, error } = await supabase.rpc("escalate_sos_incident", {
    p_incident_id: incidentId,
  });
  if (error) return { error: error.message };
  return { incident: data as SafetyIncident };
}

export async function fetchOpenIncidents(): Promise<SafetyIncident[]> {
  const { data } = await supabase
    .from("safety_incidents")
    .select("*")
    .not("status", "in", '("resolved","false_alarm")')
    .order("created_at", { ascending: false });

  return (data ?? []) as SafetyIncident[];
}

export async function fetchIncidentEvents(incidentId: string): Promise<DispatchDeskEvent[]> {
  const { data } = await supabase
    .from("dispatch_desk_events")
    .select("*")
    .eq("incident_id", incidentId)
    .order("created_at", { ascending: true });

  return (data ?? []) as DispatchDeskEvent[];
}

export async function dispatchAcknowledge(incidentId: string, operatorId: string) {
  const { error } = await supabase.rpc("dispatch_acknowledge_incident", {
    p_incident_id: incidentId,
    p_operator_id: operatorId,
  });
  return { error: error?.message ?? null };
}

export async function dispatchVoiceContact(incidentId: string, operatorId: string) {
  const { error } = await supabase.rpc("dispatch_record_voice_contact", {
    p_incident_id: incidentId,
    p_operator_id: operatorId,
  });
  return { error: error?.message ?? null };
}

export async function dispatchResolve(
  incidentId: string,
  operatorId: string,
  notes?: string,
  falseAlarm = false
) {
  const { error } = await supabase.rpc("dispatch_resolve_incident", {
    p_incident_id: incidentId,
    p_operator_id: operatorId,
    p_notes: notes ?? null,
    p_false_alarm: falseAlarm,
  });
  return { error: error?.message ?? null };
}

export async function fetchDriverProximityAlerts(driverId: string): Promise<ProximityAlert[]> {
  const { data } = await supabase
    .from("proximity_alerts")
    .select("*")
    .eq("driver_id", driverId)
    .eq("acknowledged", false)
    .order("created_at", { ascending: false });

  return (data ?? []) as ProximityAlert[];
}

export async function acknowledgeProximityAlert(alertId: string) {
  const { error } = await supabase
    .from("proximity_alerts")
    .update({ acknowledged: true })
    .eq("id", alertId);
  return { error: error?.message ?? null };
}

export function subscribeToSafetyIncidents(onUpdate: (incidents: SafetyIncident[]) => void) {
  const channel = supabase
    .channel("safety-incidents")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "safety_incidents" },
      async () => {
        onUpdate(await fetchOpenIncidents());
      }
    )
    .subscribe(async () => {
      onUpdate(await fetchOpenIncidents());
    });

  return () => supabase.removeChannel(channel);
}

export function subscribeToProximityAlerts(
  driverId: string,
  onUpdate: (alerts: ProximityAlert[]) => void
) {
  const channel = supabase
    .channel(`proximity-${driverId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "proximity_alerts" },
      async () => {
        onUpdate(await fetchDriverProximityAlerts(driverId));
      }
    )
    .subscribe(async () => {
      onUpdate(await fetchDriverProximityAlerts(driverId));
    });

  return () => supabase.removeChannel(channel);
}

export function triggerTypeLabel(type: SafetyTriggerType): string {
  const labels: Record<SafetyTriggerType, string> = {
    panic_button: "Panic button",
    route_deviation: "Route deviation",
    prolonged_stop: "Prolonged stop",
    endpoint_change: "Endpoint change",
    manual_sos: "Manual SOS",
  };
  return labels[type] ?? type;
}

export type SafetyTriggerType =
  | "panic_button"
  | "route_deviation"
  | "prolonged_stop"
  | "endpoint_change"
  | "manual_sos";

export type SafetyIncidentStatus =
  | "open"
  | "dispatch_acknowledged"
  | "voice_contact_attempted"
  | "escalated_nearby"
  | "police_notified"
  | "resolved"
  | "false_alarm";

export type SafetyIncident = {
  id: string;
  trip_uuid: string | null;
  trip_reference: string | null;
  triggered_by: string;
  trigger_type: SafetyTriggerType;
  severity: string;
  status: SafetyIncidentStatus;
  latitude: number;
  longitude: number;
  description: string | null;
  vehicle_plate: string | null;
  passenger_name: string | null;
  driver_name: string | null;
  dispatch_operator_id: string | null;
  dispatch_notes: string | null;
  voice_contact_at: string | null;
  escalated_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProximityAlert = {
  id: string;
  incident_id: string;
  driver_id: string;
  distance_km: number;
  vehicle_plate: string | null;
  last_known_lat: number;
  last_known_lng: number;
  acknowledged: boolean;
  created_at: string;
};

export type DispatchDeskEvent = {
  id: string;
  incident_id: string;
  event_type: string;
  operator_id: string | null;
  notes: string | null;
  created_at: string;
};

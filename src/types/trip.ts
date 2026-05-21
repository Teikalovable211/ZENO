export type TripStatus =
  | "broadcasting"
  | "accepted"
  | "in_progress"
  | "completed"
  | "cancelled";

export type PaymentMethod = "m_selen" | "cash";

export type PaymentStatus =
  | "unpaid"
  | "awaiting_review"
  | "paid"
  | "expired"
  | "disputed";

export type Landmark = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  zone: string;
  status: string;
};

export type VehicleRank = {
  id: string;
  label: string;
  description: string | null;
  multiplier: number;
  base_fare_sbd: number;
  per_km_sbd: number;
  sort_order: number;
};

export type Trip = {
  id: string;
  trip_id: string;
  passenger_id: string;
  driver_id: string | null;
  vehicle_plate: string | null;
  vehicle_rank: string;
  pickup_landmark_id: string | null;
  pickup_landmark_name: string;
  dropoff_landmark_id: string | null;
  dropoff_landmark_name: string;
  pickup_latitude: number;
  pickup_longitude: number;
  dropoff_latitude: number;
  dropoff_longitude: number;
  trip_distance_km: number | null;
  trip_duration_minutes: number | null;
  fare_amount: number;
  payment_method: PaymentMethod | null;
  payment_status: PaymentStatus;
  payment_due_at: string | null;
  paid_at: string | null;
  reconciliation_confidence: string | null;
  intended_payment_method: PaymentMethod;
  status: TripStatus;
  broadcast_round: number;
  broadcast_expires_at: string;
  accepted_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateTripInput = {
  passenger_id: string;
  vehicle_rank: string;
  pickup: Landmark;
  dropoff: Landmark;
  pickup_latitude: number;
  pickup_longitude: number;
  fare_amount: number;
  trip_distance_km: number;
  intended_payment_method?: PaymentMethod;
};

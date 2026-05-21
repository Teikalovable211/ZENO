import { supabase } from "@/lib/supabase";
import { BROADCAST_SECONDS } from "@/constants/map";
import type { CreateTripInput, PaymentMethod, Trip, VehicleRank } from "@/types/trip";

export async function fetchVehicleRanks(): Promise<VehicleRank[]> {
  const { data, error } = await supabase
    .from("vehicle_ranks")
    .select("*")
    .order("sort_order");

  if (error) throw new Error(error.message);
  return (data ?? []) as VehicleRank[];
}

export async function createTripRequest(input: CreateTripInput): Promise<Trip> {
  const expiresAt = new Date(Date.now() + BROADCAST_SECONDS * 1000).toISOString();

  const { data: tripId, error: idError } = await supabase.rpc("generate_trip_id");
  const reference =
    !idError && tripId
      ? (tripId as string)
      : `ZN-${String(Math.floor(Math.random() * 100000)).padStart(5, "0")}`;

  return insertTrip(input, reference, expiresAt);
}

async function insertTrip(
  input: CreateTripInput,
  tripId: string,
  expiresAt: string
): Promise<Trip> {
  const { data, error } = await supabase
    .from("trips")
    .insert({
      trip_id: tripId,
      passenger_id: input.passenger_id,
      vehicle_rank: input.vehicle_rank,
      pickup_landmark_id: input.pickup.id,
      pickup_landmark_name: input.pickup.name,
      dropoff_landmark_id: input.dropoff.id,
      dropoff_landmark_name: input.dropoff.name,
      pickup_latitude: input.pickup_latitude,
      pickup_longitude: input.pickup_longitude,
      dropoff_latitude: input.dropoff.latitude,
      dropoff_longitude: input.dropoff.longitude,
      trip_distance_km: input.trip_distance_km,
      fare_amount: input.fare_amount,
      intended_payment_method: input.intended_payment_method ?? "m_selen",
      payment_status: "unpaid",
      status: "broadcasting",
      broadcast_round: 1,
      broadcast_expires_at: expiresAt,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Trip;
}

export async function rebroadcastExpiredTrips(): Promise<number> {
  const { data, error } = await supabase.rpc("rebroadcast_expired_trips");
  if (error) {
    console.warn("rebroadcast_expired_trips:", error.message);
    return 0;
  }
  return (data as number) ?? 0;
}

export async function acceptTrip(
  tripUuid: string,
  driverId: string,
  vehiclePlate?: string
): Promise<Trip> {
  const { data, error } = await supabase.rpc("accept_trip", {
    p_trip_uuid: tripUuid,
    p_driver_id: driverId,
    p_vehicle_plate: vehiclePlate ?? null,
  });

  if (error) throw new Error(error.message);
  return data as Trip;
}

export async function completeTrip(
  tripUuid: string,
  paymentMethod: PaymentMethod = "m_selen"
): Promise<Trip> {
  const { data, error } = await supabase.rpc("complete_trip", {
    p_trip_uuid: tripUuid,
    p_payment_method: paymentMethod,
  });

  if (error) throw new Error(error.message);
  return data as Trip;
}

export async function startTrip(tripUuid: string, driverId: string): Promise<Trip> {
  const { data, error } = await supabase.rpc("start_trip", {
    p_trip_uuid: tripUuid,
    p_driver_id: driverId,
  });
  if (error) throw new Error(error.message);
  return data as Trip;
}

export async function fetchDriverOnline(driverId: string): Promise<boolean> {
  const { data } = await supabase
    .from("driver_profiles")
    .select("is_online")
    .eq("user_id", driverId)
    .maybeSingle();

  return data?.is_online ?? false;
}

export async function fetchPassengerActiveTrip(passengerId: string): Promise<Trip | null> {
  const { data } = await supabase
    .from("trips")
    .select("*")
    .eq("passenger_id", passengerId)
    .in("status", ["broadcasting", "accepted", "in_progress"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data as Trip | null;
}

export async function fetchDriverActiveTrip(driverId: string): Promise<Trip | null> {
  const { data } = await supabase
    .from("trips")
    .select("*")
    .eq("driver_id", driverId)
    .in("status", ["accepted", "in_progress"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data as Trip | null;
}

export function subscribeToBroadcastingTrips(
  onUpdate: (trips: Trip[]) => void,
  onError?: (message: string) => void
) {
  const channel = supabase
    .channel("broadcasting-trips")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "trips" },
      async () => {
        await rebroadcastExpiredTrips();
        const { data, error } = await supabase
          .from("trips")
          .select("*")
          .eq("status", "broadcasting")
          .is("driver_id", null)
          .gt("broadcast_expires_at", new Date().toISOString())
          .order("created_at", { ascending: false });

        if (error) {
          onError?.(error.message);
          return;
        }
        onUpdate((data ?? []) as Trip[]);
      }
    )
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await rebroadcastExpiredTrips();
        const { data } = await supabase
          .from("trips")
          .select("*")
          .eq("status", "broadcasting")
          .is("driver_id", null)
          .gt("broadcast_expires_at", new Date().toISOString())
          .order("created_at", { ascending: false });
        onUpdate((data ?? []) as Trip[]);
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

export function subscribeToPassengerTrip(
  passengerId: string,
  onUpdate: (trip: Trip | null) => void
) {
  const channel = supabase
    .channel(`passenger-trip-${passengerId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "trips",
        filter: `passenger_id=eq.${passengerId}`,
      },
      async () => {
        const trip = await fetchPassengerActiveTrip(passengerId);
        onUpdate(trip);
      }
    )
    .subscribe(async () => {
      const trip = await fetchPassengerActiveTrip(passengerId);
      onUpdate(trip);
    });

  return () => supabase.removeChannel(channel);
}

export function subscribeToDriverTrip(
  driverId: string,
  onUpdate: (trip: Trip | null) => void
) {
  const channel = supabase
    .channel(`driver-trip-${driverId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "trips",
        filter: `driver_id=eq.${driverId}`,
      },
      async () => {
        onUpdate(await fetchDriverActiveTrip(driverId));
      }
    )
    .subscribe(async () => {
      onUpdate(await fetchDriverActiveTrip(driverId));
    });

  return () => supabase.removeChannel(channel);
}

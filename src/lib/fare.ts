import type { Landmark, VehicleRank } from "@/types/trip";

/** Haversine distance in km between two coordinates */
export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function estimateFare(
  pickup: Pick<Landmark, "latitude" | "longitude">,
  dropoff: Pick<Landmark, "latitude" | "longitude">,
  rank: Pick<VehicleRank, "base_fare_sbd" | "per_km_sbd" | "multiplier">
): { distanceKm: number; fareSbd: number } {
  const km = distanceKm(
    pickup.latitude,
    pickup.longitude,
    dropoff.latitude,
    dropoff.longitude
  );
  const raw = rank.base_fare_sbd + rank.per_km_sbd * km;
  const fareSbd = Math.round(raw * rank.multiplier);
  return { distanceKm: km, fareSbd: Math.max(fareSbd, rank.base_fare_sbd) };
}

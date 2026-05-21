import { useEffect, useRef } from "react";
import * as Location from "expo-location";
import { LOCATION_PING_INTERVAL_MS } from "@/constants/safety";
import { processLocationPing } from "@/lib/safety";
import type { Trip } from "@/types/trip";

/**
 * Streams GPS pings during active trips and runs automatic safety triggers (Chapter 11.3).
 */
export function useTripSafetyMonitor(
  trip: Trip | null,
  userId: string | undefined,
  enabled: boolean
) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!enabled || !trip || !userId) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    const activeStatuses = ["accepted", "in_progress"];
    if (!activeStatuses.includes(trip.status)) return;

    async function ping() {
      try {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        await processLocationPing(
          trip!.id,
          userId!,
          loc.coords.latitude,
          loc.coords.longitude,
          loc.coords.accuracy ?? undefined,
          loc.coords.speed ?? undefined
        );
      } catch {
        // Edge/network — local GPS may still work offline in future WatermelonDB phase
      }
    }

    ping();
    intervalRef.current = setInterval(ping, LOCATION_PING_INTERVAL_MS);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [trip?.id, trip?.status, userId, enabled]);
}

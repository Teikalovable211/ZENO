import { useCallback, useEffect, useRef, useState } from "react";
import type { Trip } from "@/types/trip";
import { rebroadcastExpiredTrips, subscribeToBroadcastingTrips } from "@/lib/trips";

const REBROADCAST_POLL_MS = 5000;

export function useDriverTripRequests(isOnline: boolean) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    await rebroadcastExpiredTrips();
  }, []);

  useEffect(() => {
    if (!isOnline) {
      setTrips([]);
      setLoading(false);
      if (pollRef.current) clearInterval(pollRef.current);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToBroadcastingTrips(
      (next) => {
        setTrips(next);
        setLoading(false);
        setError(null);
      },
      (msg) => {
        setError(msg);
        setLoading(false);
      }
    );

    pollRef.current = setInterval(refresh, REBROADCAST_POLL_MS);

    return () => {
      unsubscribe();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isOnline, refresh]);

  return { trips, loading, error, refresh };
}

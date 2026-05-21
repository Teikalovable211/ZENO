import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import type { Trip } from "@/types/trip";

/** In-app notification when a new trip request appears (Chapter 5.3). */
export function useNewTripAlert(trips: Trip[], enabled: boolean) {
  const seenIds = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) {
      seenIds.current.clear();
      return;
    }

    for (const trip of trips) {
      if (seenIds.current.has(trip.id)) continue;
      const isNew = seenIds.current.size > 0;
      seenIds.current.add(trip.id);
      if (isNew) {
        Alert.alert(
          "New trip request",
          `${trip.pickup_landmark_name} → ${trip.dropoff_landmark_name} · SBD ${trip.fare_amount}`,
          [{ text: "View" }]
        );
      }
    }
  }, [trips, enabled]);
}

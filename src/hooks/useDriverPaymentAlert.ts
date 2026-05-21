import { useEffect, useRef } from "react";
import { Alert } from "react-native";
import type { Trip } from "@/types/trip";

/** Driver notification when M-Selen payment is confirmed (Chapter 28.9). */
export function useDriverPaymentAlert(trip: Trip | null) {
  const wasPaid = useRef(false);

  useEffect(() => {
    if (!trip) {
      wasPaid.current = false;
      return;
    }

    if (trip.payment_status === "paid" && !wasPaid.current && trip.driver_id) {
      wasPaid.current = true;
      if (trip.payment_method === "m_selen" || trip.intended_payment_method === "m_selen") {
        Alert.alert(
          "Payment confirmed",
          `Trip ${trip.trip_id} has been successfully paid.`
        );
      }
    }
  }, [trip?.payment_status, trip?.trip_id, trip?.driver_id, trip?.payment_method, trip?.intended_payment_method]);
}

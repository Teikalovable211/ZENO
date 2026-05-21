import { useEffect, useRef } from "react";
import { SOS_ESCALATION_SECONDS } from "@/constants/safety";
import { escalateSosIncident } from "@/lib/safety";
import type { SafetyIncident } from "@/types/safety";

/**
 * Auto-escalate to nearby drivers if dispatch has no voice contact within 60s (Chapter 11.2).
 */
export function useSosEscalation(incident: SafetyIncident | null) {
  const escalated = useRef(false);

  useEffect(() => {
    if (!incident) {
      escalated.current = false;
      return;
    }

    if (
      incident.status !== "open" &&
      incident.status !== "dispatch_acknowledged"
    ) {
      return;
    }

    const created = new Date(incident.created_at).getTime();
    const delay = Math.max(0, SOS_ESCALATION_SECONDS * 1000 - (Date.now() - created));

    const timer = setTimeout(async () => {
      if (escalated.current) return;
      escalated.current = true;
      await escalateSosIncident(incident.id);
    }, delay);

    return () => clearTimeout(timer);
  }, [incident?.id, incident?.status, incident?.created_at]);
}

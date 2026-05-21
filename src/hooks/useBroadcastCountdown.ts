import { useEffect, useState } from "react";
import { BROADCAST_SECONDS } from "@/constants/map";

export function useBroadcastCountdown(expiresAt: string | null) {
  const [secondsLeft, setSecondsLeft] = useState(BROADCAST_SECONDS);

  useEffect(() => {
    if (!expiresAt) {
      setSecondsLeft(0);
      return;
    }

    function tick() {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
    }

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [expiresAt]);

  return secondsLeft;
}

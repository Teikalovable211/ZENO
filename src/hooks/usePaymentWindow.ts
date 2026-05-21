import { useEffect, useState } from "react";

export function usePaymentWindow(dueAt: string | null) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!dueAt) {
      setSecondsLeft(0);
      setExpired(false);
      return;
    }

    function tick() {
      const remaining = Math.max(0, Math.ceil((new Date(dueAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(remaining);
      setExpired(remaining === 0);
    }

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [dueAt]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;

  return {
    secondsLeft,
    expired,
    label: `${minutes}:${String(seconds).padStart(2, "0")}`,
  };
}

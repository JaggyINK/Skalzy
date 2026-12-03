import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** Horloge qui se met à jour périodiquement et au retour au premier plan. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, intervalMs);
    const sub = AppState.addEventListener("change", (state) => state === "active" && tick());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [intervalMs]);
  return now;
}

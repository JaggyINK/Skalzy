import { useEffect, useRef, useState } from "react";

import { useReduceMotion } from "./useReduceMotion";

/** Fait défiler un nombre vers sa valeur cible (ease-out), ou l'affiche directement si les animations sont réduites. */
export function useCountUp(target: number, durationMs = 700, delayMs = 0): number {
  const reduce = useReduceMotion();
  const [value, setValue] = useState(reduce ? target : 0);
  const fromRef = useRef(0);

  useEffect(() => {
    // Animations réduites : la valeur affichée est dérivée directement de la cible (voir le return).
    if (reduce) return;
    const from = fromRef.current;
    let frame = 0;
    let start = 0;
    const timeout = setTimeout(() => {
      const tick = (t: number) => {
        if (!start) start = t;
        const p = Math.min(1, (t - start) / durationMs);
        const eased = 1 - Math.pow(1 - p, 3);
        const next = from + (target - from) * eased;
        setValue(next);
        fromRef.current = next;
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, delayMs);
    return () => {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
    };
  }, [target, durationMs, delayMs, reduce]);

  return reduce ? target : value;
}

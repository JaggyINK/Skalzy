import { useNow } from "../../hooks/useNow";
import { type Hunger, hungerOf } from "../../lib/puffy/care";
import { usePuffy } from "../../store/puffyStore";

/** Faim de Puffy, réévaluée chaque minute (passage de minuit). */
export function usePuffyHunger(): Hunger {
  const care = usePuffy((s) => s.care);
  const now = useNow(60_000);
  return hungerOf(care, new Date(now));
}

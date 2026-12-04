import { useEffect, useState } from "react";

import { type Consumable, CONSUMABLES, type Plan, PLANS, purchases } from "../../services/purchases";

// Dernières offres connues : réutilisées d'un écran à l'autre (pas de clignotement des prix).
let plansCache: readonly Plan[] = PLANS;
let consumablesCache: readonly Consumable[] = CONSUMABLES;

/** Offres Skalzy Pro avec les prix du store (repli : catalogue codé en dur). */
export function usePlans(): readonly Plan[] {
  const [plans, setPlans] = useState(plansCache);
  useEffect(() => {
    let alive = true;
    void purchases.getPlans().then((next) => {
      plansCache = next;
      if (alive) setPlans(next);
    });
    return () => {
      alive = false;
    };
  }, []);
  return plans;
}

/** Packs (vies, vies illimitées, gemmes) avec les prix du store (repli : catalogue codé en dur). */
export function useConsumables(): readonly Consumable[] {
  const [items, setItems] = useState(consumablesCache);
  useEffect(() => {
    let alive = true;
    void purchases.getConsumables().then((next) => {
      consumablesCache = next;
      if (alive) setItems(next);
    });
    return () => {
      alive = false;
    };
  }, []);
  return items;
}

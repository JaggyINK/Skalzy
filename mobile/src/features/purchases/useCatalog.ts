import { useEffect, useState } from "react";

import { type Consumable, CONSUMABLES, type Plan, PLANS, purchases } from "../../services/purchases";

// Dernières offres connues : réutilisées d'un écran à l'autre (pas de clignotement des prix).
// Hors développement, le catalogue de repli n'annonce jamais d'essai gratuit : seule l'offre du store
// (éligibilité Apple vérifiée) peut le faire.
const withoutUnverifiedTrial = (plans: readonly Plan[]): readonly Plan[] =>
  __DEV__ ? plans : plans.map((p) => (p.source === "store" || !p.trialDays ? p : { ...p, trialDays: undefined }));
let plansCache: readonly Plan[] = withoutUnverifiedTrial(PLANS);
/** Les offres du store ont été demandées au moins une fois (réponse reçue, réussie ou non). */
let plansLoaded = false;
let consumablesCache: readonly Consumable[] = CONSUMABLES;

/** Offres Skalzy Pro avec les prix du store (repli : catalogue codé en dur), et si la réponse est arrivée. */
export function usePlansStatus(): { plans: readonly Plan[]; loaded: boolean } {
  const [state, setState] = useState({ plans: plansCache, loaded: plansLoaded });
  useEffect(() => {
    let alive = true;
    void purchases.getPlans().then((next) => {
      plansCache = withoutUnverifiedTrial(next);
      plansLoaded = true;
      if (alive) setState({ plans: plansCache, loaded: true });
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** Offres Skalzy Pro avec les prix du store (repli : catalogue codé en dur). */
export function usePlans(): readonly Plan[] {
  return usePlansStatus().plans;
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

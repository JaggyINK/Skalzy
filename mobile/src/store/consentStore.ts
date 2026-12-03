// Renonciation au droit de rétractation : exigée avant chaque achat, mémorisée en local avec l'heure.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { runWithWaiver, type WaiverRecord } from "../lib/withdrawal";

export type { WaiverRecord };

/** Historique conservé sur l'appareil (le plus récent en dernier). */
export const MAX_WAIVER_RECORDS = 50;

interface ConsentState {
  waivers: WaiverRecord[];
  recordWaiver: (entry: WaiverRecord) => void;
}

export const useConsent = create<ConsentState>()(
  persist(
    (set) => ({
      waivers: [],
      recordWaiver: (entry) => set((state) => ({ waivers: [...state.waivers, entry].slice(-MAX_WAIVER_RECORDS) })),
    }),
    {
      name: "skalzy.consent.v1",
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ waivers }) => ({ waivers }),
    },
  ),
);

/** Achat protégé par la renonciation, enregistrée dans le store local. */
export function purchaseWithWaiver<T>(accepted: boolean, productId: string, run: () => Promise<T>) {
  return runWithWaiver({ accepted, productId }, useConsent.getState().recordWaiver, run);
}

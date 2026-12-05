import { create } from "zustand";
import { persist } from "zustand/middleware";

import { emptyCare, feed, parisDay, pet, play, type PuffyCare, surpriseAnswered, surpriseShown } from "../lib/puffy/care";
import { isAquariumId } from "../lib/puffy/aquarium";
import { safeJSONStorage } from "./safeStorage";

interface PuffyData {
  care: PuffyCare;
  /** Pro : Puffy est nourri automatiquement chaque jour, sans gemmes (réglage, désactivé par défaut). */
  autoFeedPro: boolean;
  /** Poissons et décors achetés (aquarium du Profil). */
  aquarium: string[];
  /** Trophées en vitrine sur le profil public (3 au plus). */
  showcase: string[];
  /** Outils de test : forme évoluée affichée à la place de la vraie (null : la vraie). Jamais enregistrée. */
  previewStage: number | null;
}

interface PuffyActions {
  /** Premier passage : Puffy n'a pas faim le jour où on le découvre. */
  ensureStarted: () => void;
  /** Repas du jour (payé en gemmes ailleurs, ou offert avec Pro). */
  markFed: () => void;
  pet: () => void;
  play: () => void;
  /** Question surprise affichée : renvoie son numéro du jour (1 ou 2), pour la réclamation de gemmes. */
  showSurprise: () => { day: string; index: number };
  answerSurprise: (correct: boolean) => void;
  setAutoFeedPro: (on: boolean) => void;
  /** Ajoute des objets (achat, ou relecture du compte) ; jamais de retrait. */
  addAquariumItems: (ids: readonly string[]) => void;
  setShowcase: (ids: string[]) => void;
  /** Outils de test : remplace l'état de soin (faim, questions surprises…). */
  setCareForTests: (patch: Partial<PuffyCare>) => void;
  setPreviewStage: (stage: number | null) => void;
}

/** Compagnon Puffy : faim, câlins, jeux et questions surprises. Gardé sur l'appareil. */
export const usePuffy = create<PuffyData & PuffyActions>()(
  persist(
    (set, get) => ({
      care: emptyCare(),
      autoFeedPro: false,
      aquarium: [],
      showcase: [],
      previewStage: null,
      ensureStarted: () => {
        const { care } = get();
        if (care.sinceDay === null) set({ care: { ...care, sinceDay: parisDay(new Date()) } });
      },
      markFed: () => set({ care: feed(get().care, new Date()) }),
      pet: () => set({ care: pet(get().care, new Date()) }),
      play: () => set({ care: play(get().care, new Date()) }),
      showSurprise: () => {
        const shown = surpriseShown(get().care, Date.now());
        set({ care: shown.care });
        return { day: shown.day, index: shown.index };
      },
      answerSurprise: (correct) => set({ care: surpriseAnswered(get().care, correct) }),
      setAutoFeedPro: (autoFeedPro) => set({ autoFeedPro }),
      setCareForTests: (patch) => set({ care: { ...get().care, ...patch } }),
      setPreviewStage: (previewStage) => set({ previewStage }),
      setShowcase: (showcase) => set({ showcase: showcase.slice(0, 3) }),
      addAquariumItems: (ids) => {
        const current = get().aquarium;
        const fresh = ids.filter((id) => isAquariumId(id) && !current.includes(id));
        if (fresh.length > 0) set({ aquarium: [...current, ...fresh] });
      },
    }),
    {
      name: "skalzy.puffy.v1",
      version: 1,
      storage: safeJSONStorage(),
      partialize: ({ care, autoFeedPro, aquarium, showcase }) => ({ care, autoFeedPro, aquarium, showcase }),
      // Champs ajoutés plus tard : valeurs par défaut.
      merge: (persisted, current) => {
        const data = (persisted ?? {}) as Partial<PuffyData>;
        return { ...current, ...data, care: { ...emptyCare(), ...(data.care ?? {}) } };
      },
    },
  ),
);

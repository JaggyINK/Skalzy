// File (en mémoire) des petites célébrations globales : paliers de trophées débloqués ensemble.
//
// Plusieurs « hôtes » peuvent afficher la célébration (racine de l'app, écrans de fin présentés en modale
// native, au-dessus de la racine) : seul le dernier hôte monté l'affiche.
import { create } from "zustand";

import type { NewTrophy } from "../lib/motivation/trophies";

interface CelebrationsState {
  /** Chaque lot (paliers débloqués par une même action) donne une seule célébration. */
  batches: NewTrophy[][];
  hosts: string[];
  push: (trophies: readonly NewTrophy[]) => void;
  /** Retire le lot affiché (seulement s'il est toujours en tête : sans effet si appelé deux fois). */
  dismiss: (batch: readonly NewTrophy[]) => void;
  register: (hostId: string) => void;
  unregister: (hostId: string) => void;
}

export const useCelebrations = create<CelebrationsState>()((set) => ({
  batches: [],
  hosts: [],
  push: (trophies) => set((s) => (trophies.length ? { batches: [...s.batches, [...trophies]] } : s)),
  dismiss: (batch) => set((s) => (s.batches[0] === batch ? { batches: s.batches.slice(1) } : s)),
  register: (hostId) => set((s) => ({ hosts: [...s.hosts.filter((h) => h !== hostId), hostId] })),
  unregister: (hostId) => set((s) => ({ hosts: s.hosts.filter((h) => h !== hostId) })),
}));

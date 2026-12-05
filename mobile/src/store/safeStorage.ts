// Stockage des stores persistés (AsyncStorage), sûr face aux données corrompues.
// Sans lui, une valeur illisible (JSON tronqué après un arrêt brutal, migration ratée) empêche zustand de
// finir la relecture : l'écran de lancement ne se ferme jamais et seule une réinstallation débloque l'app.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createJSONStorage, type StateStorage } from "zustand/middleware";

const safeAsyncStorage: StateStorage = {
  getItem: async (name) => {
    const raw = await AsyncStorage.getItem(name).catch(() => null);
    if (raw === null) return null;
    try {
      JSON.parse(raw);
      return raw;
    } catch {
      // Illisible : on repart des valeurs par défaut de ce store plutôt que de bloquer l'app.
      await AsyncStorage.removeItem(name).catch(() => undefined);
      return null;
    }
  },
  setItem: (name, value) => AsyncStorage.setItem(name, value),
  removeItem: (name) => AsyncStorage.removeItem(name),
};

export const safeJSONStorage = <S,>() => createJSONStorage<S>(() => safeAsyncStorage);

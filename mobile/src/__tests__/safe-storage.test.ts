import AsyncStorage from "@react-native-async-storage/async-storage";

import { safeJSONStorage } from "../store/safeStorage";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));

describe("stores persistés : données corrompues", () => {
  it("une valeur illisible est effacée et le store repart à zéro, au lieu de bloquer le lancement", async () => {
    await AsyncStorage.setItem("skalzy.test", "{tronqué");
    const storage = safeJSONStorage<{ a: number }>()!;
    expect(await storage.getItem("skalzy.test")).toBeNull();
    expect(await AsyncStorage.getItem("skalzy.test")).toBeNull();
    await storage.setItem("skalzy.test", { state: { a: 1 }, version: 1 });
    expect(await storage.getItem("skalzy.test")).toEqual({ state: { a: 1 }, version: 1 });
  });
});

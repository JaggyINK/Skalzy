import { act, render, screen } from "@testing-library/react-native";

import { isOffline, OfflineGate } from "../features/offline/OfflineGate";

const network = { isConnected: true as boolean | undefined, isInternetReachable: true as boolean | undefined };
jest.mock("expo-network", () => ({
  useNetworkState: () => network,
  getNetworkStateAsync: () => Promise.resolve(network),
}));
jest.mock("../components/Puffy", () => ({ Puffy: () => null }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// Bouton simplifié (sans Reanimated, non chargé dans Jest).
jest.mock("../components/Button", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return { Button: ({ label, onPress }: { label: string; onPress: () => void }) => <Pressable onPress={onPress}><Text>{label}</Text></Pressable> };
});
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("expo-haptics", () => ({ impactAsync: jest.fn(), selectionAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));


describe("hors connexion : l'app devient indisponible", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("détection : hors ligne seulement si le système le dit clairement", () => {
    expect(isOffline({ isConnected: false, isInternetReachable: undefined })).toBe(true);
    expect(isOffline({ isConnected: true, isInternetReachable: false })).toBe(true);
    expect(isOffline({ isConnected: true, isInternetReachable: undefined })).toBe(false);
    expect(isOffline({ isConnected: undefined, isInternetReachable: undefined })).toBe(false);
  });

  it("écran bloquant après 2 s sans réseau, retiré au retour du réseau", async () => {
    network.isConnected = false;
    const view = await render(<OfflineGate />);
    await act(async () => jest.advanceTimersByTime(100));
    expect(screen.queryByText("Pas de connexion")).toBeNull();
    await act(async () => jest.advanceTimersByTime(2100));
    expect(screen.getByText("Pas de connexion")).toBeTruthy();
    network.isConnected = true;
    await view.rerender(<OfflineGate />);
    await act(async () => jest.advanceTimersByTime(10));
    expect(screen.queryByText("Pas de connexion")).toBeNull();
  });
});

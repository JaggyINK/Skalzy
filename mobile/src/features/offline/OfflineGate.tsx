import { getNetworkStateAsync, type NetworkState, useNetworkState } from "expo-network";
import { useEffect, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Hors ligne seulement si le système le dit clairement (undefined pendant la détection = en ligne). */
export const isOffline = (state: Pick<NetworkState, "isConnected" | "isInternetReachable">) =>
  state.isConnected === false || state.isInternetReachable === false;

/** Délai avant d'afficher l'écran : une coupure d'une seconde (ascenseur, Wi-Fi qui bascule) ne bloque pas. */
const SHOW_AFTER_MS = 2000;

/**
 * Skalzy se joue connecté : sans Internet, un écran plein (au-dessus de tout, feuilles et modales comprises)
 * bloque l'app jusqu'au retour du réseau. Progression, gemmes et achats restent ainsi toujours synchronisés.
 */
export function OfflineGate() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const network = useNetworkState();
  const offline = isOffline(network);
  const [shown, setShown] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    // Retour du réseau : l'écran disparaît ; coupure : il apparaît après un court délai.
    const timer = setTimeout(() => setShown(offline), offline ? SHOW_AFTER_MS : 0);
    return () => clearTimeout(timer);
  }, [offline]);

  const retry = async () => {
    setChecking(true);
    const state = await getNetworkStateAsync().catch(() => null);
    setChecking(false);
    if (state && !isOffline(state)) setShown(false);
  };

  return (
    <Modal visible={shown} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => undefined}>
      <View
        style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.lg }]}
        accessibilityViewIsModal
      >
        <View style={styles.body}>
          <Puffy size={170} pose="degonfle" bubbles={false} />
          <Txt variant="title" center accessibilityRole="header">
            Pas de connexion
          </Txt>
          <Txt variant="body" muted center>
            Skalzy a besoin d&apos;Internet pour sauvegarder ta progression, tes gemmes et ton classement. Reconnecte-toi :
            l&apos;app reprend toute seule.
          </Txt>
        </View>
        <Button label={checking ? "Vérification…" : "Réessayer"} variant="secondary" disabled={checking} onPress={() => void retry()} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space.xl, justifyContent: "space-between" },
  body: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md },
});

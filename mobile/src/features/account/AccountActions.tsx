import { router } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import { hasUnsyncedChanges, signOut } from "../../services/auth/session";
import { space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Déconnexion, et accès à la suppression du compte (écran dédié, exigé par l'App Store). */
export function AccountActions() {
  const c = useColors();
  const [busy, setBusy] = useState<"signout" | null>(null);

  const doSignOut = async () => {
    setBusy("signout");
    await signOut();
    setBusy(null);
    router.replace("/learn");
  };

  const confirmSignOut = () =>
    Alert.alert(
      "Se déconnecter ?",
      hasUnsyncedChanges()
        ? "Certains progrès ne sont pas encore sauvegardés (pas de réseau). Si tu te déconnectes maintenant, ils seront perdus."
        : "Ta progression est sauvegardée sur ton compte. Tu la retrouveras en te reconnectant.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Me déconnecter", style: "destructive", onPress: () => void doSignOut() },
      ],
    );

  return (
    <View style={styles.root}>
      <Button
        label={busy === "signout" ? "Déconnexion…" : "Se déconnecter"}
        variant="secondary"
        onPress={confirmSignOut}
        disabled={busy !== null}
      />
      <Button
        label="Supprimer mon compte"
        variant="ghost"
        colorsOverride={{ face: "transparent", edge: "transparent", text: c.errorDark }}
        onPress={() => router.push("/account/delete")}
        disabled={busy !== null}
        accessibilityHint="Supprime définitivement ton compte et toutes tes données"
      />
      <Txt variant="caption" muted center>
        La suppression efface aussi ta progression sur ce téléphone.
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
});

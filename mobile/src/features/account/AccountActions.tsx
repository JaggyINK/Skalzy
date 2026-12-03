import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import { deleteAccount, hasUnsyncedChanges, signOut } from "../../services/auth/session";
import { space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Déconnexion et suppression du compte (double confirmation, exigée par l'App Store). */
export function AccountActions() {
  const c = useColors();
  const [busy, setBusy] = useState<"signout" | "delete" | null>(null);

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

  const doDelete = async () => {
    setBusy("delete");
    const result = await deleteAccount();
    setBusy(null);
    if (!result.ok) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Suppression impossible", result.message);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace("/onboarding");
  };

  const confirmDelete = () =>
    Alert.alert(
      "Supprimer ton compte ?",
      "Ton profil, tes XP, ta série, tes badges et tes jours Pro offerts seront effacés de nos serveurs.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Continuer",
          style: "destructive",
          onPress: () =>
            Alert.alert(
              "C'est définitif 😢",
              "Puffy ne pourra rien récupérer. Un abonnement Skalzy Pro éventuel se résilie à part, dans Réglages › Apple ID › Abonnements.",
              [
                { text: "Garder mon compte", style: "cancel" },
                { text: "Supprimer définitivement", style: "destructive", onPress: () => void doDelete() },
              ],
            ),
        },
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
        label={busy === "delete" ? "Suppression…" : "Supprimer mon compte"}
        variant="ghost"
        colorsOverride={{ face: "transparent", edge: "transparent", text: c.errorDark }}
        onPress={confirmDelete}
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

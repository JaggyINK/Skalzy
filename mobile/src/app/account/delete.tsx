import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import { AuthScaffold } from "../../features/account/AuthScaffold";
import { useCloseAccount } from "../../features/account/useCloseAccount";
import { APPLE_MANUAL_REVOKE_TEXT, DELETION_ERROR_TEXT } from "../../services/auth/deletion";
import { deleteAccount } from "../../services/auth/session";
import { useAccount } from "../../store/accountStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon } from "../../components/Icon";

const LOST = [
  "Ton profil, ton pseudo et ton code ami",
  "Tes XP, ta série, tes badges et tes trophées",
  "Tes gemmes, tes tenues de Puffy et ta place en ligue",
  "Tes amis et tes jours Pro offerts",
];

/** Promesse d'une alerte « supprimer sans révocation Apple ? ». */
function askWithoutRevoke(reason: "cancelled" | "unavailable"): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      "Supprimer sans passer par Apple ?",
      `${reason === "cancelled" ? "Tu as fermé la fenêtre d'Apple. " : "Apple n'a pas pu confirmer ton identité. "}Ton compte peut être supprimé quand même : il faudra juste retirer Skalzy toi-même dans Réglages › [ton nom] › Connexion et sécurité › Se connecter avec Apple.`,
      [
        { text: "Annuler", style: "cancel", onPress: () => resolve(false) },
        { text: "Supprimer quand même", style: "destructive", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/** Suppression du compte (obligatoire App Store), avec révocation Sign in with Apple pour un compte Apple. */
export default function DeleteAccount() {
  const c = useColors();
  const close = useCloseAccount();
  const isApple = useAccount((s) => s.provider === "apple");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Toute la pile (Réglages, onglets de l'ancien compte) est fermée avant de repartir à l'accueil.
  const finish = () => {
    // dismissTo("/") ferme la feuille « Compte » ET les écrans de la pile principale (onglets, Réglages).
    router.dismissTo("/");
    router.replace("/onboarding");
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    const outcome = await deleteAccount({ confirmWithoutRevoke: askWithoutRevoke });
    setBusy(false);
    if (!outcome.ok) {
      if (outcome.reason === "cancelled") return;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(DELETION_ERROR_TEXT[outcome.reason]);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (outcome.appleRevoked === false) {
      Alert.alert("Compte supprimé", APPLE_MANUAL_REVOKE_TEXT, [{ text: "OK", onPress: finish }], { onDismiss: finish });
      return;
    }
    finish();
  };

  const confirm = () =>
    Alert.alert(
      "C'est définitif",
      "Puffy ne pourra rien récupérer. Un abonnement Skalzy Pro éventuel se résilie à part, dans Réglages › Apple ID › Abonnements.",
      [
        { text: "Garder mon compte", style: "cancel" },
        { text: "Supprimer définitivement", style: "destructive", onPress: () => void run() },
      ],
    );

  return (
    <AuthScaffold
      root
      title="Supprimer ton compte"
      subtitle="Puffy est triste de te voir partir. Voilà ce qui sera effacé de nos serveurs et de ce téléphone."
      pose="degonfle"
      puffySize={130}
      banner={error}
      footer={<Button label="Garder mon compte" variant="ghost" onPress={close} disabled={busy} />}
    >
      <View style={[styles.box, { borderColor: c.line, backgroundColor: c.surface }]} accessible accessibilityLabel={`Sera effacé : ${LOST.join(", ")}.`}>
        {LOST.map((line) => (
          <View key={line} style={styles.line}>
            <Icon name="cross" size={22} style={styles.cross} />
            <Txt variant="body" style={styles.flex}>
              {line}
            </Txt>
          </View>
        ))}
      </View>
      {isApple && (
        <View style={[styles.box, { borderColor: c.line }]}>
          <Txt variant="bodyBold">Compte « Se connecter avec Apple »</Txt>
          <Txt variant="caption" muted>
            Apple va te demander de confirmer une dernière fois : c’est ce qui coupe le lien entre ton identifiant Apple et
            Skalzy.
          </Txt>
        </View>
      )}
      <Button
        label={busy ? "Suppression…" : "Supprimer définitivement"}
        variant="danger"
        onPress={confirm}
        disabled={busy}
        accessibilityHint="Supprime définitivement ton compte et toutes tes données"
      />
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  line: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  cross: { marginTop: 1 },
  flex: { flex: 1 },
});

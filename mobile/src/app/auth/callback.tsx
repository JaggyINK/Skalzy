import { router } from "expo-router";
import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { handleAuthUrl } from "../../services/auth/authService";
import { useSettings } from "../../store/settingsStore";
import { space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/**
 * Retour d'un lien reçu par email (skalzy://auth/callback…) : lien magique, confirmation d'inscription,
 * mot de passe oublié. Ouvre la session puis renvoie au bon écran.
 */
export default function AuthCallback() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const url = Linking.useLinkingURL();
  const onboarded = useSettings((s) => s.onboarded);
  const [error, setError] = useState<string | null>(null);

  // Jamais bloqué sur « Connexion en cours… » (lien déjà utilisé, réseau qui ne répond pas) : au bout de
  // 15 s, l'écran d'erreur propose de revenir à l'accueil.
  useEffect(() => {
    // 25 s : un réseau lent peut aboutir après 15-20 s ; si la connexion réussit ensuite, l'écran navigue quand même.
    const timer = setTimeout(
      () => setError((current) => current ?? "Ça prend plus de temps que prévu. Vérifie ta connexion ; si rien ne se passe, redemande un lien depuis l'app."),
      25_000,
    );
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    void handleAuthUrl(url).then((outcome) => {
      if (!alive) return;
      if (!outcome) return router.dismissTo(onboarded ? "/learn" : "/onboarding");
      if (!outcome.ok) return setError(outcome.message);
      if (outcome.recovery) return router.replace("/account/new-password");
      // Ferme aussi la feuille « Compte » restée ouverte derrière (lien magique demandé depuis l'app).
      router.dismissTo(onboarded ? "/profile" : "/onboarding");
    });
    return () => {
      alive = false;
    };
  }, [url, onboarded]);

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.lg }]}>
      <View style={styles.body}>
        <Puffy size={160} pose={error ? "oups" : "reflechit"} />
        <Txt variant="title" center accessibilityRole="header">
          {error ? "Ce lien ne marche pas" : "Connexion en cours…"}
        </Txt>
        {error ? (
          <Txt variant="body" muted center accessibilityLiveRegion="polite">
            {error}
          </Txt>
        ) : (
          <ActivityIndicator color={c.accent} accessibilityLabel="Connexion en cours" />
        )}
      </View>
      {error && (
        <View style={styles.actions}>
          <Button label="Renvoyer un lien" onPress={() => router.replace("/account/magic-link")} />
          <Button label="Retour à l'accueil" variant="ghost" onPress={() => router.replace(onboarded ? "/learn" : "/onboarding")} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space.xl },
  body: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg },
  actions: { gap: space.sm },
});

import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import { AppleSignInButton, useAppleSignInAvailable } from "../../features/account/AppleSignInButton";
import { AuthScaffold } from "../../features/account/AuthScaffold";
import { LegalConsentNote } from "../../features/legal/LegalLinks";
import { useAuthAction } from "../../features/account/useAuthAction";
import { useCloseAccount } from "../../features/account/useCloseAccount";
import { NOT_CONFIGURED_MESSAGE, signInWithApple } from "../../services/auth/authService";
import { isSupabaseConfigured } from "../../services/supabase/config";
import { useProgress } from "../../store/progressStore";
import { space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Accueil de la connexion : Apple, email, lien magique, ou plus tard (mode invité). */
export default function AccountHub() {
  const c = useColors();
  const close = useCloseAccount();
  const appleAvailable = useAppleSignInAvailable();
  const { busy, error, run } = useAuthAction();
  const xp = useProgress((s) => s.xp);
  const lessons = useProgress((s) => Object.keys(s.completedLessons).length);
  const gems = useProgress((s) => (s.gemsMode === "local" ? s.gems : 0));

  const apple = async () => {
    const outcome = await run(signInWithApple);
    if (outcome?.ok) close();
  };

  const hasProgress = xp > 0 || lessons > 0;
  // Anti-triche : les gemmes gagnées en invité ne sont pas importées dans le compte. On le dit avant.
  const gemsNote = gems > 0 ? " Tes gemmes repartent de zéro, mais ta progression est sauvegardée." : "";
  const subtitle = hasProgress
    ? `Tes ${xp} XP et ${lessons} leçon${lessons > 1 ? "s" : ""} seront ajoutés à ton compte. Rien ne se perd, promis.${gemsNote}`
    : `Retrouve tes XP, ta série et tes badges sur tous tes appareils.${gemsNote}`;

  return (
    <AuthScaffold
      root
      title="Sauvegarde ta progression"
      subtitle={subtitle}
      pose="bravo"
      puffySize={150}
      banner={!isSupabaseConfigured ? NOT_CONFIGURED_MESSAGE : error}
      footer={
        <Button label="Plus tard" variant="ghost" onPress={close} accessibilityHint="Continuer sans compte" />
      }
    >
      {appleAvailable && isSupabaseConfigured && <AppleSignInButton onPress={apple} disabled={busy} />}
      <Button
        label="Continuer avec un email"
        onPress={() => router.push({ pathname: "/account/email", params: { mode: "signup" } })}
        disabled={!isSupabaseConfigured || busy}
      />
      <Button
        label="Recevoir un lien magique"
        variant="secondary"
        onPress={() => router.push("/account/magic-link")}
        disabled={!isSupabaseConfigured || busy}
      />
      <View style={styles.signin}>
        <Txt variant="caption" muted>
          Déjà un compte ?
        </Txt>
        <Button
          label="Se connecter"
          variant="ghost"
          colorsOverride={{ face: "transparent", edge: "transparent", text: c.accent }}
          onPress={() => router.push({ pathname: "/account/email", params: { mode: "signin" } })}
          disabled={!isSupabaseConfigured || busy}
          style={styles.signinButton}
        />
      </View>
      <LegalConsentNote />
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  signin: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs },
  signinButton: { minWidth: 140 },
});

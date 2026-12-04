import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { Button } from "../../components/Button";
import { Icon, type IconName } from "../../components/Icon";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { signInWithApple } from "../../services/auth/authService";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { AppleSignInButton, useAppleSignInAvailable } from "../account/AppleSignInButton";
import { LegalConsentNote } from "../legal/LegalLinks";
import { useAuthAction } from "../account/useAuthAction";

const PERKS: readonly { icon: IconName; text: string }[] = [
  { icon: "cloud", text: "Ta progression est sauvegardée en continu" },
  { icon: "refresh", text: "Tu la retrouves sur un autre iPhone" },
  { icon: "trophy", text: "Ta série, tes badges et ta ligue te suivent" },
];

/**
 * Étape « Crée ton compte » : Sign in with Apple ou e-mail (écrans de app/account, en feuille).
 * Le bouton « Plus tard » est dans le pied de l'onboarding (guideline 5.1.1 : l'app marche sans compte).
 * Une fois connecté, l'onboarding passe tout seul à l'étape suivante (voir resolveStep).
 */
export function AccountStep() {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const appleAvailable = useAppleSignInAvailable();
  const { busy, error, run } = useAuthAction();
  const enter = (i: number) => (reduceMotion ? undefined : FadeInDown.delay(80 + i * 60).duration(320));

  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <Puffy size={128} pose="bravo" accessibilityLabel="Puffy t'invite à créer ton compte" />
        <Txt variant="title" center accessibilityRole="header">
          Crée ton compte
        </Txt>
        <Txt variant="body" muted center>
          Gratuit, en quelques secondes. Ta progression ne se perd plus.
        </Txt>
      </View>

      <View style={[styles.perks, { backgroundColor: c.surface, borderColor: c.line }]}>
        {PERKS.map((perk, i) => (
          <Animated.View key={perk.text} entering={enter(i)} style={styles.perk}>
            <Icon name={perk.icon} size={26} />
            <Txt variant="caption" style={styles.flex}>
              {perk.text}
            </Txt>
          </Animated.View>
        ))}
      </View>

      {error && (
        <Txt variant="caption" color={c.error} center accessibilityLiveRegion="polite">
          {error}
        </Txt>
      )}

      <View style={styles.actions}>
        {appleAvailable && <AppleSignInButton onPress={() => void run(signInWithApple)} disabled={busy} />}
        <Button
          label="Continuer avec un e-mail"
          icon="mail"
          variant="secondary"
          onPress={() => router.push({ pathname: "/account/email", params: { mode: "signup" } })}
          disabled={busy}
        />
        <Button
          label="J'ai déjà un compte"
          variant="ghost"
          colorsOverride={{ face: "transparent", edge: "transparent", text: c.accent }}
          onPress={() => router.push({ pathname: "/account/email", params: { mode: "signin" } })}
          disabled={busy}
        />
        <LegalConsentNote />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  hero: { alignItems: "center", gap: space.sm },
  perks: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  perk: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1 },
  actions: { gap: space.md },
});

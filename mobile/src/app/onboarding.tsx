import { Redirect, router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { ChoiceTile } from "../components/ChoiceTile";
import { IconButton } from "../components/IconButton";
import { ProgressBar } from "../components/ProgressBar";
import { ReferralCodeInput } from "../components/ReferralCodeInput";
import { Puffy } from "../components/Puffy";
import { ThemePicker } from "../components/ThemePicker";
import { Txt } from "../components/Txt";
import { LevelPicker } from "../features/level/LevelPicker";
import { PseudoField, pseudoAccepted, usePseudoCheck } from "../features/account/PseudoField";
import { AccountStep } from "../features/onboarding/AccountStep";
import { ProStep } from "../features/onboarding/ProStep";
import { usePlans } from "../features/purchases/useCatalog";
import { nextStep, type OnboardingContext, type OnboardingStep, previousStep, resolveStep, stepProgress } from "../features/onboarding/steps";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { normalizePseudo } from "../services/auth/validation";
import { isSupabaseConfigured } from "../services/supabase/config";
import { useAccount, useIsSignedIn } from "../store/accountStore";
import { useIsPro } from "../store/entitlementsStore";
import { DAILY_MINUTES, GOALS, useSettings } from "../store/settingsStore";
import { space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { IconText } from "../components/Icon";

// Ordre des étapes et sauts (compte déjà connecté, déjà Pro) : features/onboarding/steps.ts.

const PACE_LABELS: Record<number, string> = {
  5: "Tranquille",
  10: "Régulier",
  15: "Motivé",
  20: "À fond",
};

export default function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const signedIn = useIsSignedIn();
  const isPro = useIsPro();
  // Déjà Pro en arrivant : pas d'offre. Un achat pendant l'étape Pro ne la fait pas disparaître (écran « Tu es Pro »).
  const [proAtStart] = useState(isPro);
  const hasPseudo = useAccount((s) => Boolean(s.profile?.pseudo));
  const ctx: OnboardingContext = { signedIn, accountsAvailable: isSupabaseConfigured, hasPseudo, proAtStart };
  const [current, setCurrent] = useState<OnboardingStep>("welcome");
  // Connexion réussie sur « Crée ton compte » (Apple, ou feuille e-mail refermée) : l'étape disparaît
  // et l'écran affiche directement la suivante.
  const step = resolveStep(current, ctx);

  const goal = useSettings((s) => s.goal);
  const setGoal = useSettings((s) => s.setGoal);
  const level = useSettings((s) => s.level);
  const setLevel = useSettings((s) => s.setLevel);
  const dailyMinutes = useSettings((s) => s.dailyMinutes);
  const setDailyMinutes = useSettings((s) => s.setDailyMinutes);
  const completeOnboarding = useSettings((s) => s.completeOnboarding);
  // Déjà fait (lien skalzy://onboarding) : on ne rejoue pas le questionnaire. Lu à l'ouverture seulement,
  // pour ne pas interrompre la fin de l'accueil (completeOnboarding puis redirection).
  const [alreadyOnboarded] = useState(() => useSettings.getState().onboarded);
  const savedPseudo = useSettings((s) => s.pseudo);
  const setPseudo = useSettings((s) => s.setPseudo);
  const [pseudoInput, setPseudoInput] = useState(savedPseudo ?? "");
  const pseudoStatus = usePseudoCheck(pseudoInput);

  const finish = () => {
    completeOnboarding();
    router.replace("/learn");
  };

  const following = nextStep(step, ctx);
  const previous = previousStep(step, ctx);
  const next = () => {
    if (step === "pseudo") setPseudo(normalizePseudo(pseudoInput));
    if (following) setCurrent(following);
    else finish();
  };
  const back = () => previous && setCurrent(previous);

  const canContinue =
    (step !== "goal" || goal !== null) && (step !== "level" || level !== null) && (step !== "pseudo" || pseudoAccepted(pseudoStatus));

  if (alreadyOnboarded) return <Redirect href="/learn" />;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      // Pas de paddingBottom ici : KeyboardAvoidingView le remplace (0 sans clavier). La marge du bas est sur le pied de page.
      style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}
    >
      <View style={styles.topBar}>
        {previous ? (
          <IconButton symbol="chevron.left" onPress={back} accessibilityLabel="Retour" />
        ) : (
          <View style={styles.spacer} />
        )}
        <ProgressBar value={stepProgress(step, ctx)} height={12} accessibilityLabel="Étapes de l'accueil" />
        <View style={styles.spacer} />
      </View>

      {/* Étape Pro : indicateur de défilement visible, pour que les conditions de l'abonnement (règle App Store 3.1.2) se voient. */}
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={step === "pro"}
        persistentScrollbar={step === "pro"}
      >
        <Animated.View key={step} entering={reduceMotion ? undefined : FadeInRight.duration(250)} style={styles.stepBody}>
          {step === "welcome" && (
            <View style={styles.welcome}>
              <Puffy size={220} accessibilityLabel="Puffy, le poisson-globe mascotte de Skalzy" />
              <Txt variant="display" center>
                Salut, moi c’est Puffy !
              </Txt>
              <Txt variant="body" muted center>
                Avec Skalzy, tu apprends à lancer et faire grandir ton business en ligne, 5 minutes par jour.
              </Txt>
              <ReferralCodeInput collapsible />
            </View>
          )}

          {step === "goal" && (
            <>
              <Header pose="reflechit" title="Qu'est-ce qui t'amène ?" subtitle="Ça m'aide à te motiver au bon moment." />
              <View style={styles.list}>
                {GOALS.map((g) => (
                  <ChoiceTile
                    key={g.id}
                    accessibilityLabel={g.label}
                    state={goal === g.id ? "selected" : "idle"}
                    onPress={() => setGoal(g.id)}
                  >
                    <IconText icon={g.icon} iconSize={28} gap={space.md} maxFontSizeMultiplier={1.6}>
                      {g.label}
                    </IconText>
                  </ChoiceTile>
                ))}
              </View>
            </>
          )}

          {step === "level" && (
            <>
              <Header
                pose="reflechit"
                title="Ton niveau"
                subtitle="Je te prépare un parcours sur mesure. Tu pourras le changer dans le Profil."
              />
              <LevelPicker value={level} onChange={setLevel} delay={120} />
            </>
          )}

          {step === "pace" && (
            <>
              <Header title="Ton rythme quotidien" subtitle="Tu pourras le changer quand tu veux." />
              <View style={styles.list}>
                {DAILY_MINUTES.map((m) => (
                  <ChoiceTile
                    key={m}
                    state={dailyMinutes === m ? "selected" : "idle"}
                    onPress={() => setDailyMinutes(m)}
                    accessibilityLabel={`${m} minutes par jour, ${PACE_LABELS[m]}`}
                  >
                    <View style={styles.paceRow}>
                      <Txt variant="bodyBold">{m} min / jour</Txt>
                      <Txt variant="body" muted>
                        {PACE_LABELS[m]}
                      </Txt>
                    </View>
                  </ChoiceTile>
                ))}
              </View>
            </>
          )}

          {step === "theme" && (
            <>
              <Header title="Choisis ta couleur" subtitle="Toute l'app (et Puffy !) prend ta couleur." />
              <ThemePicker />
            </>
          )}

          {step === "pseudo" && (
            <>
              <Header title="Choisis ton pseudo" subtitle="C'est ton nom dans les ligues et pour tes amis. Il est unique !" />
              <PseudoField
                value={pseudoInput}
                onChangeText={setPseudoInput}
                status={pseudoStatus}
                onSubmitEditing={() => pseudoAccepted(pseudoStatus) && next()}
              />
            </>
          )}

          {step === "account" && <AccountStep />}

          {step === "pro" && <ProStep />}
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Footer step={step} isLast={following === null} isPro={isPro} canContinue={canContinue} onNext={next} />
      </View>
    </KeyboardAvoidingView>
  );
}

interface FooterProps {
  step: OnboardingStep;
  isLast: boolean;
  isPro: boolean;
  canContinue: boolean;
  onNext: () => void;
}

/** Boutons du bas : « Plus tard » (compte) et « Continuer gratuitement » (Pro) aussi visibles que l'action principale. */
function Footer({ step, isLast, isPro, canContinue, onNext }: FooterProps) {
  const plans = usePlans();
  const trial = plans.find((p) => p.id === "annual")?.trialDays ?? 0;
  if (step === "account") {
    return <Button label="Plus tard" variant="secondary" onPress={onNext} accessibilityHint="Continuer sans compte" />;
  }
  if (step === "pro" && !isPro) {
    return (
      <>
        <Button
          label={trial > 0 ? "Essayer gratuitement" : "Voir les offres Pro"}
          onPress={() => router.push("/paywall")}
          accessibilityHint="Ouvre les offres Skalzy Pro"
        />
        <Button label="Continuer gratuitement" variant="secondary" onPress={onNext} />
      </>
    );
  }
  const label = isLast ? "C'est parti !" : step === "welcome" ? "C'est parti" : "Continuer";
  return <Button label={label} onPress={onNext} disabled={!canContinue} />;
}

function Header({ title, subtitle, pose }: { title: string; subtitle: string; pose?: "reflechit" }) {
  return (
    <View style={styles.header}>
      <Puffy size={72} pose={pose} float={false} />
      <View style={styles.headerText}>
        <Txt variant="title">{title}</Txt>
        <Txt variant="caption" muted>
          {subtitle}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, gap: space.sm },
  spacer: { width: 44 },
  content: { flexGrow: 1, paddingHorizontal: space.xl, paddingVertical: space.lg },
  stepBody: { flex: 1, gap: space.xl },
  welcome: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg },
  header: { flexDirection: "row", alignItems: "center", gap: space.md },
  headerText: { flex: 1, gap: 2 },
  list: { gap: space.md },
  paceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  footer: { paddingHorizontal: space.xl, gap: space.sm },
});

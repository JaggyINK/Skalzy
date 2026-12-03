import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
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
import { DAILY_MINUTES, GOALS, useSettings } from "../store/settingsStore";
import { space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

const STEPS = ["welcome", "goal", "pace", "theme", "notifications"] as const;
type Step = (typeof STEPS)[number];

const PACE_LABELS: Record<number, string> = {
  5: "Tranquille",
  10: "Régulier",
  15: "Motivé",
  20: "À fond",
};

export default function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const step: Step = STEPS[index];

  const goal = useSettings((s) => s.goal);
  const setGoal = useSettings((s) => s.setGoal);
  const dailyMinutes = useSettings((s) => s.dailyMinutes);
  const setDailyMinutes = useSettings((s) => s.setDailyMinutes);
  const setNotificationsEnabled = useSettings((s) => s.setNotificationsEnabled);
  const completeOnboarding = useSettings((s) => s.completeOnboarding);

  const finish = (notifications: boolean) => {
    // TODO(notifications) : demander l'autorisation avec expo-notifications et planifier le rappel.
    setNotificationsEnabled(notifications);
    completeOnboarding();
    router.replace("/learn");
  };

  const next = () => setIndex((i) => Math.min(i + 1, STEPS.length - 1));
  const back = () => setIndex((i) => Math.max(i - 1, 0));

  const canContinue = step !== "goal" || goal !== null;

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.md }]}>
      <View style={styles.topBar}>
        {index > 0 ? (
          <IconButton symbol="chevron.left" onPress={back} accessibilityLabel="Retour" />
        ) : (
          <View style={styles.spacer} />
        )}
        <ProgressBar value={index / (STEPS.length - 1)} height={12} accessibilityLabel="Étapes de l'accueil" />
        <View style={styles.spacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Animated.View key={step} entering={FadeInRight.duration(250)} style={styles.stepBody}>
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
                    label={`${g.emoji}  ${g.label}`}
                    accessibilityLabel={g.label}
                    state={goal === g.id ? "selected" : "idle"}
                    onPress={() => setGoal(g.id)}
                  />
                ))}
              </View>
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

          {step === "notifications" && (
            <View style={styles.welcome}>
              <Puffy size={180} pose="bravo" />
              <Txt variant="title" center>
                Un petit rappel chaque jour ?
              </Txt>
              <Txt variant="body" muted center>
                Je te fais signe pour garder ta série 🔥. Pas de spam, promis.
              </Txt>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      <View style={styles.footer}>
        {step === "notifications" ? (
          <>
            <Button label="Activer les rappels" onPress={() => finish(true)} />
            <Button label="Plus tard" variant="ghost" onPress={() => finish(false)} />
          </>
        ) : (
          <Button label={step === "welcome" ? "C'est parti" : "Continuer"} onPress={next} disabled={!canContinue} />
        )}
      </View>
    </View>
  );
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

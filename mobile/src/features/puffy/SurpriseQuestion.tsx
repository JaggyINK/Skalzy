import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AccessibilityInfo, Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";

import { Button } from "../../components/Button";
import { Markdown } from "../../components/Markdown";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { getModule } from "../../lib/content";
import { SURPRISE_GEMS, surpriseDue } from "../../lib/puffy/care";
import { pickSurprise, type SurpriseQuestion as Question } from "../../lib/puffy/surprise";
import { playSound } from "../../services/sounds";
import { useProgress } from "../../store/progressStore";
import { usePuffy } from "../../store/puffyStore";
import { useSettings } from "../../store/settingsStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Délai après l'arrivée sur l'accueil, pour ne pas surgir pendant un geste. */
const APPEAR_DELAY_MS = 1800;

/**
 * Question surprise de Puffy, au milieu de l'écran : au plus 2 par jour, espacées de 3 h, tirées du module en
 * cours (QCM ou vrai/faux). Bonne réponse : +2 gemmes. « Plus tard » la referme (elle compte quand même).
 */
export function SurpriseQuestion() {
  const c = useColors();
  const [question, setQuestion] = useState<Question | null>(null);
  const [shown, setShown] = useState({ day: "", index: 0 });
  const [picked, setPicked] = useState<number | null>(null);
  const [gems, setGems] = useState(0);
  const open = useRef(false);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        if (open.current || !useSettings.getState().onboarded) return;
        const puffy = usePuffy.getState();
        if (!surpriseDue(puffy.care, Date.now())) return;
        const module = getModule(useProgress.getState().lastModuleId ?? undefined);
        const next = module ? pickSurprise(module) : null;
        if (!next) return;
        open.current = true;
        setShown(puffy.showSurprise());
        setPicked(null);
        setGems(0);
        setQuestion(next);
        playSound("tap");
      }, APPEAR_DELAY_MS);
      return () => clearTimeout(timer);
    }, []),
  );

  const close = useCallback(() => {
    open.current = false;
    setQuestion(null);
  }, []);

  const choose = useCallback(
    (i: number) => {
      if (!question || picked !== null) return;
      const correct = i === question.answer;
      setPicked(i);
      usePuffy.getState().answerSurprise(correct);
      if (correct) {
        const won = useProgress.getState().rewardSurprise(shown.day, shown.index);
        setGems(won);
        AccessibilityInfo.announceForAccessibility(`Bravo ! Plus ${won} gemmes. ${question.exercise.explanation.replace(/\*\*/g, "")}`);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        playSound("correct");
      } else {
        AccessibilityInfo.announceForAccessibility(`Pas tout à fait. ${question.exercise.explanation.replace(/\*\*/g, "")}`);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        playSound("wrong");
      }
    },
    [question, picked, shown],
  );

  if (!question) return null;
  const answered = picked !== null;
  const correct = picked === question.answer;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={close} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={[styles.card, { backgroundColor: c.bg, borderColor: c.line }]} accessibilityViewIsModal>
          {/* Vue simple (pas de ScrollView) : l'effet de bord de défilement d'iOS floutait le haut de la carte. */}
          <View style={styles.content}>
            <Puffy size={90} pose={!answered ? "reflechit" : correct ? "fete" : "oups"} bubbles={false} style={styles.puffy} />
            <Txt variant="label" color={c.accent} center accessibilityRole="header">
              Question surprise de Puffy !
            </Txt>
            <Markdown variant="bodyBold" center>
              {question.prompt}
            </Markdown>
            <View style={styles.choices}>
              {question.choices.map((choice, i) => {
                const isAnswer = answered && i === question.answer;
                const isWrong = answered && i === picked && !correct;
                return (
                  <Pressable
                    key={`${i}-${choice}`}
                    onPress={() => choose(i)}
                    disabled={answered}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: answered, selected: picked === i }}
                    accessibilityLabel={`${choice}${isAnswer ? ", bonne réponse" : isWrong ? ", ta réponse, fausse" : ""}`}
                    style={({ pressed }) => [
                      styles.choice,
                      { borderColor: isAnswer ? c.success : isWrong ? c.error : c.line, backgroundColor: isAnswer ? c.tint : c.bg },
                      pressed && { backgroundColor: c.surface },
                    ]}
                  >
                    <Txt variant="body">{choice}</Txt>
                  </Pressable>
                );
              })}
            </View>
            {answered && (
              <Animated.View entering={FadeIn} style={styles.feedback} accessibilityLiveRegion="polite">
                <Txt variant="bodyBold" color={correct ? c.success : c.error} center>
                  {correct ? (gems > 0 ? `Bravo ! +${gems} gemmes` : "Bravo !") : "Pas tout à fait…"}
                </Txt>
                <Markdown variant="caption" center>
                  {question.exercise.explanation}
                </Markdown>
              </Animated.View>
            )}
          </View>
          {answered ? (
            <Button label="Merci Puffy !" onPress={close} />
          ) : (
            <Button label="Plus tard" variant="secondary" onPress={close} accessibilityHint={`Une bonne réponse rapporte ${SURPRISE_GEMS} gemmes`} />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", padding: space.lg },
  card: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg, gap: space.md, maxHeight: "85%" },
  content: { alignItems: "stretch", gap: space.md },
  choices: { gap: space.sm },
  choice: { borderWidth: 2, borderRadius: radius.md, padding: space.md },
  feedback: { gap: space.xs },
  puffy: { alignSelf: "center" },
});

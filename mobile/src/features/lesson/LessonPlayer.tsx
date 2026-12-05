import { useCallback, useRef, useState } from "react";
import { Alert, ScrollView, type ScrollViewInstance, StyleSheet, View } from "react-native";
import Animated, { FadeIn, SlideInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { REVIEW_DAILY_LIMIT, REVIEW_PASS_CORRECT, REVIEW_SIZE } from "../../lib/gamification";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { FeedbackSheet } from "./components/FeedbackSheet";
import { LessonCard } from "./components/LessonCard";
import { LessonHeader } from "./components/LessonHeader";
import { OutOfHearts } from "./components/OutOfHearts";
import type { ExerciseResponse } from "./engine/grading";
import { ExerciseView } from "./exercises/ExerciseView";
import { type LessonSource, useLessonSession } from "./useLessonSession";
import { IconText } from "../../components/Icon";
import { ModuleArt } from "../../components/ModuleArt";
import { goBack } from "../navigation/goBack";
import { useProgress } from "../../store/progressStore";
import { useReviewAvailability } from "../lives/useLives";

/** Lecteur de leçon, de quiz et de révision : mêmes composants d'exercices. */
export function LessonPlayer({ source }: { source: LessonSource }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const session = useLessonSession(source);
  const [response, setResponse] = useState<ExerciseResponse | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { step, state } = session;
  const isReview = source.kind === "review";
  const isTraining = source.kind === "training";
  // L'écran « Plus de vies » reste affiché jusqu'à ce qu'on choisisse de reprendre.
  const [livesGate, setLivesGate] = useState(false);
  if (session.outOfHearts && !livesGate) setLivesGate(true);

  const abandonReview = useProgress((s) => s.abandonReview);
  // Quitter une révision commencée compte comme une tentative (sinon on quitterait dès qu'elle tourne mal).
  // Ne compte comme essai que si la révision pouvait rendre une vie (vies pas pleines, essais restants).
  const canEarn = useReviewAvailability().canEarn;
  const started = session.progress > 0 && canEarn;
  const quit = useCallback(() => {
    if (isReview && started) abandonReview();
    goBack();
  }, [isReview, started, abandonReview]);

  const confirmQuit = useCallback(() => {
    Alert.alert(
      isTraining ? "Quitter l'entraînement ?" : isReview ? "Quitter la révision ?" : "Quitter la leçon ?",
      isTraining
        ? "Cet entraînement ne sera pas compté."
        : isReview
          ? started
            ? `Tu ne gagneras pas de vie, et cette révision comptera parmi tes ${REVIEW_DAILY_LIMIT} essais du jour.`
            : "Tu ne gagneras pas de vie avec cette révision."
          : "Ta progression dans cette leçon sera perdue.",
      [
        { text: "Rester", style: "cancel" },
        { text: "Quitter", style: "destructive", onPress: quit },
      ],
    );
  }, [quit, isReview, isTraining, started]);

  const onCheck = useCallback(() => {
    if (step?.kind === "exercise" && response) session.check(step.exercise, response);
  }, [step, response, session]);

  const onNext = useCallback(() => {
    setResponse(null);
    session.next();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [session]);

  const onContinueCard = useCallback(() => {
    session.continueCard();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [session]);

  if (!step) {
    // Fin de leçon : l'écran de résultat prend le relais.
    return (
      <View style={[styles.root, styles.center, { backgroundColor: c.bg }]}>
        <Puffy size={140} pose="reflechit" accessibilityLabel="Calcul de tes résultats" />
      </View>
    );
  }

  const isFirstCard = step.kind === "card" && state.index === 0;

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <LessonHeader progress={session.progress} onQuit={confirmQuit} quitLabel={isTraining ? "Quitter l'entraînement" : isReview ? "Quitter la révision" : undefined} />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scroll, { paddingBottom: state.phase === "feedback" ? 320 : space.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View key={step.key} entering={isFirstCard ? FadeIn : SlideInRight.duration(220)}>
          {step.kind === "card" ? (
            <View style={styles.cardWrap}>
              {isFirstCard && source.module && (
                <View style={styles.lessonTitle}>
                  <View style={styles.moduleRow}>
                    <ModuleArt module={source.module} size={28} />
                    <Txt variant="label" color={c.accent} style={styles.flexShrink}>
                      {source.module.title}
                    </Txt>
                  </View>
                  <Txt variant="title" accessibilityRole="header">
                    {source.title}
                  </Txt>
                </View>
              )}
              <LessonCard card={step.card} />
            </View>
          ) : (
            <View style={styles.cardWrap}>
              {(isReview || isTraining) && state.index === 0 && (
                <View style={[styles.reviewBanner, { backgroundColor: c.tint }]}>
                  <IconText icon={isTraining ? "dumbbell" : "refresh"} iconSize={22} variant="label" color={c.accent}>
                    {isTraining ? "Entraînement" : "Révision"}
                  </IconText>
                  <Txt variant="caption" muted>
                    {isTraining
                      ? "Les exercices que tu rates souvent reviennent en premier. Ici, une erreur ne coûte rien."
                      : `${REVIEW_PASS_CORRECT} bonnes réponses sur ${REVIEW_SIZE} = +1 vie. Ici, une erreur ne coûte rien.`}
                  </Txt>
                </View>
              )}
            <ExerciseView
              exercise={step.exercise}
              retry={step.attempt > 0}
              onChange={setResponse}
              result={state.phase === "feedback" ? state.lastResult : null}
            />
            </View>
          )}
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md, borderTopColor: c.line }]}>
        {step.kind === "card" ? (
          <Button label="Continuer" onPress={onContinueCard} />
        ) : (
          <Button label="Vérifier" onPress={onCheck} disabled={!response || state.phase === "feedback"} />
        )}
      </View>

      {state.phase === "feedback" && state.lastResult && step.kind === "exercise" && (
        <FeedbackSheet
          result={state.lastResult}
          explanation={step.exercise.explanation}
          seed={state.index}
          onContinue={onNext}
        />
      )}

      {livesGate && <OutOfHearts onResume={() => setLivesGate(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center" },
  scroll: { padding: space.xl, paddingTop: space.lg },
  cardWrap: { gap: space.lg },
  lessonTitle: { gap: 4 },
  moduleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  flexShrink: { flexShrink: 1 },
  reviewBanner: { borderRadius: radius.md, padding: space.md, gap: 2 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});

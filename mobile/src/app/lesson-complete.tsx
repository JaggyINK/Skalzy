import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";

import { Button } from "../components/Button";
import { Celebration, type CelebrationStat } from "../components/Celebration";
import { FirstLessonInvite } from "../features/account/FirstLessonInvite";
import { shouldOfferNotificationsNow } from "../features/notifications/useNotificationPermission";
import { decodeQuests } from "../features/lesson/useLessonSession";
import { useReviewAvailability, useLives } from "../features/lives/useLives";
import { QuestRewards } from "../features/motivation/QuestRewards";
import { GEMS } from "../lib/motivation/gems";
import { useStats } from "../hooks/useStats";
import { getModule } from "../lib/content";
import { REVIEW_PASS_CORRECT } from "../lib/gamification";
import { useColors } from "../theme/useTheme";
import { playSound } from "../services/sounds";

type Params = {
  moduleId: string;
  kind: "lesson" | "quiz" | "review" | "training";
  xp: string;
  mistakes: string;
  score: string;
  passed: string;
  correct: string;
  total: string;
  rewarded: string;
  /** Gemmes gagnées (session + quêtes terminées). */
  gems: string;
  /** Quêtes terminées pendant la session (voir encodeQuests). */
  quests: string;
};

// Revient à l'écran qui a lancé la leçon (accueil, module, ou leçon en pause après une révision).
const goNext = () => (router.canGoBack() ? router.back() : router.replace("/learn"));

/** Après une leçon : Puffy propose les rappels (1re leçon, puis pas avant 7 jours après un refus). */
const continueAfterLesson = () => (shouldOfferNotificationsNow() ? router.replace("/notifications-prompt") : goNext());

export default function LessonComplete() {
  const params = useLocalSearchParams<Params>();
  if (params.kind === "review") return <ReviewComplete params={params} />;
  if (params.kind === "training") return <TrainingComplete params={params} />;
  return <LessonResult params={params} />;
}

/** Fin d'entraînement libre : XP et gemmes réduits. */
function TrainingComplete({ params }: { params: Params }) {
  const c = useColors();
  const passed = params.passed === "1";
  const correct = Number(params.correct ?? 0);
  const total = Number(params.total ?? 0);
  const xp = Number(params.xp ?? 0);
  const gems = Number(params.gems ?? 0);

  useEffect(() => {
    void Haptics.notificationAsync(passed ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    if (passed) playSound("lessonComplete");
  }, [passed]);

  return (
    <Celebration
      title={passed ? "Bien entraîné !" : "Ça rentre !"}
      subtitle={
        passed
          ? "Tes points faibles deviennent des points forts."
          : "Les exercices ratés reviendront bientôt : c'est comme ça qu'on retient."
      }
      pose={passed ? "bravo" : "reflechit"}
      confetti={passed}
      stats={[
        { label: "Bonnes réponses", value: correct, suffix: ` / ${total}`, icon: "target", color: c.accent },
        { label: "XP", value: xp, prefix: "+", icon: "bolt", color: c.xp },
        { label: "Gemmes", value: gems, prefix: "+", icon: "gem", color: c.gem },
      ]}
      actions={
        <>
          <Button label="Continuer" onPress={goNext} />
          <Button label="Encore un entraînement" variant="secondary" onPress={() => router.replace({ pathname: "/review", params: { mode: "training" } })} />
        </>
      }
    >
      <QuestRewards quests={decodeQuests(params.quests)} />
    </Celebration>
  );
}

/** Fin de révision : +1 vie si réussie (4/5), sinon on peut retenter. */
function ReviewComplete({ params }: { params: Params }) {
  const c = useColors();
  const lives = useLives();
  const review = useReviewAvailability();
  const passed = params.passed === "1";
  const rewarded = params.rewarded === "1";
  const correct = Number(params.correct ?? 0);
  const total = Number(params.total ?? 0);

  useEffect(() => {
    void Haptics.notificationAsync(
      rewarded ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
    playSound("lessonComplete");
  }, [rewarded]);

  const title = rewarded ? "+1 vie !" : passed ? "Révision réussie !" : "Presque !";
  const subtitle = rewarded
    ? "Bien joué, Puffy reprend des forces."
    : passed
      ? review.left === 0
        ? "Tes 3 essais de révision du jour sont faits."
        : "Tes vies sont déjà au max : garde ce réflexe !"
      : `Il faut ${REVIEW_PASS_CORRECT} bonnes réponses sur ${total} pour gagner une vie. ${review.left > 0 ? `Encore ${review.left} essai${review.left > 1 ? "s" : ""} aujourd'hui.` : "Plus d'essai aujourd'hui : reviens demain."}`;

  const stats: CelebrationStat[] = [
    { label: "Bonnes réponses", value: correct, suffix: ` / ${total}`, icon: "target", color: c.accent },
    { label: "Vies", value: lives.count, icon: "heart", color: c.heart },
  ];

  return (
    <Celebration
      title={title}
      subtitle={subtitle}
      pose={rewarded ? "gonfle" : passed ? "bravo" : "reflechit"}
      confetti={rewarded}
      stats={stats}
      actions={
        <>
          <Button label="Continuer" onPress={goNext} />
          {!passed && review.canEarn && (
            <Button label="Retenter une révision" variant="secondary" onPress={() => router.replace("/review")} />
          )}
        </>
      }
    >
      <QuestRewards quests={decodeQuests(params.quests)} />
    </Celebration>
  );
}

function LessonResult({ params }: { params: Params }) {
  const c = useColors();
  const { streak } = useStats();
  const module = getModule(params.moduleId);
  const isQuiz = params.kind === "quiz";
  const passed = params.passed !== "0";
  const mistakes = Number(params.mistakes ?? 0);
  const xp = Number(params.xp ?? 0);
  const score = Number(params.score ?? 0);
  const gems = Number(params.gems ?? 0);

  useEffect(() => {
    void Haptics.notificationAsync(
      passed ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
    if (passed) playSound("lessonComplete");
  }, [passed]);

  const title = isQuiz ? (passed ? "Quiz réussi !" : "Presque !") : mistakes === 0 ? "Sans faute !" : "Leçon terminée !";
  const subtitle = isQuiz
    ? passed
      ? `Tu décroches le badge « ${module?.badge.name ?? ""} ».`
      : `${score} % du premier coup. Il en faut 70 % pour le badge : retente quand tu veux !`
    : mistakes === 0
      ? `Bonus de 5 XP et ${GEMS.perfectLessonBonus} gemmes pour la perfection.`
      : "Chaque erreur t'a appris un truc. Continue comme ça !";

  const stats: CelebrationStat[] = [
    { label: "XP gagnés", value: xp, prefix: "+", icon: "bolt", color: c.xp },
    { label: "Gemmes", value: gems, prefix: "+", icon: "gem", color: c.gem },
    isQuiz
      ? { label: "Score", value: score, suffix: " %", icon: "target", color: c.accent }
      : { label: "Série", value: streak, suffix: " j", icon: "flame", color: c.streak },
  ];

  const retryQuiz = () =>
    module && router.replace({ pathname: "/lesson/[moduleId]/[lessonId]", params: { moduleId: module.id, lessonId: "quiz" } });

  return (
    <Celebration
      title={title}
      subtitle={subtitle}
      pose={passed ? "fete" : "reflechit"}
      confetti={passed}
      stats={stats}
      actions={
        <>
          <Button label="Continuer" onPress={continueAfterLesson} />
          {isQuiz && !passed && <Button label="Retenter le quiz" variant="secondary" onPress={retryQuiz} />}
        </>
      }
    >
      <QuestRewards quests={decodeQuests(params.quests)} />
      {!isQuiz && <FirstLessonInvite />}
    </Celebration>
  );
}

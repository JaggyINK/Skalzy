import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";

import { Button } from "../components/Button";
import { Celebration, type CelebrationStat } from "../components/Celebration";
import { FirstLessonInvite } from "../features/account/FirstLessonInvite";
import { shouldOfferNotificationsNow } from "../features/notifications/useNotificationPermission";
import { useReviewAvailability, useLives } from "../features/lives/useLives";
import { useStats } from "../hooks/useStats";
import { getModule } from "../lib/content";
import { REVIEW_PASS_CORRECT } from "../lib/gamification";
import { useColors } from "../theme/useTheme";

type Params = {
  moduleId: string;
  kind: "lesson" | "quiz" | "review";
  xp: string;
  mistakes: string;
  score: string;
  passed: string;
  correct: string;
  total: string;
  rewarded: string;
};

// Revient à l'écran qui a lancé la leçon (accueil, module, ou leçon en pause après une révision).
const goNext = () => (router.canGoBack() ? router.back() : router.replace("/learn"));

/** Après une leçon : Puffy propose les rappels (1re leçon, puis pas avant 7 jours après un refus). */
const continueAfterLesson = () => (shouldOfferNotificationsNow() ? router.replace("/notifications-prompt") : goNext());

export default function LessonComplete() {
  const params = useLocalSearchParams<Params>();
  return params.kind === "review" ? <ReviewComplete params={params} /> : <LessonResult params={params} />;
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
  }, [rewarded]);

  const title = rewarded ? "+1 vie !" : passed ? "Révision réussie !" : "Presque !";
  const subtitle = rewarded
    ? "Bien joué, Puffy reprend des forces ❤️"
    : passed
      ? review.left === 0
        ? "Tu as déjà gagné tes 3 vies de révision aujourd'hui."
        : "Tes vies sont déjà au max : garde ce réflexe !"
      : `Il faut ${REVIEW_PASS_CORRECT} bonnes réponses sur ${total} pour gagner une vie. Retente !`;

  const stats: CelebrationStat[] = [
    { label: "Bonnes réponses", value: correct, suffix: ` / ${total}`, icon: "🎯", color: c.accent },
    { label: "Vies", value: lives.count, icon: "❤️", color: c.heart },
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
    />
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

  useEffect(() => {
    void Haptics.notificationAsync(
      passed ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
  }, [passed]);

  const title = isQuiz ? (passed ? "Quiz réussi !" : "Presque !") : mistakes === 0 ? "Sans faute !" : "Leçon terminée !";
  const subtitle = isQuiz
    ? passed
      ? `Tu décroches le badge « ${module?.badge.name ?? ""} » 🏅`
      : `${score} % du premier coup. Il en faut 70 % pour le badge : retente quand tu veux !`
    : mistakes === 0
      ? "Bonus de 5 XP pour la perfection ✨"
      : "Chaque erreur t'a appris un truc. Continue comme ça !";

  const stats: CelebrationStat[] = [
    { label: "XP gagnés", value: xp, prefix: "+", icon: "⚡", color: c.xp },
    { label: "Série", value: streak, suffix: " j", icon: "🔥", color: c.streak },
  ];
  if (isQuiz) stats.push({ label: "Score", value: score, suffix: " %", icon: "🎯", color: c.accent });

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
      {!isQuiz && <FirstLessonInvite />}
    </Celebration>
  );
}

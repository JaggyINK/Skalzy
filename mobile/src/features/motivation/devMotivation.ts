// États de démonstration de la motivation (EXPO_PUBLIC_DEV_MOTIVATION), pour les captures. Jamais en production.
//   demo   : gemmes, quêtes à moitié faites, trophées, tenue, stats et calendrier remplis
//   chest  : comme demo, avec les 3 quêtes faites (coffre à ouvrir)
//   frozen : un gel vient d'être consommé (message de Puffy)
//   lost   : série de 12 jours perdue, réparable
import { dayKey } from "../../lib/gamification";
import { addDays, dayRange, startOfDay } from "../../lib/motivation/days";
import { dailyQuests } from "../../lib/motivation/quests";
import { MODULES } from "../../lib/content";
import { useProgress } from "../../store/progressStore";

export function applyDevMotivationScenario(scenario: string) {
  const now = new Date();
  const today = dayKey(now);
  const month = dayRange(addDays(today, -25), today);
  const missedDay = addDays(today, -9);
  const frozenDay = addDays(today, -4);
  const activeDays = month.filter((d) => d !== missedDay && d !== frozenDay);
  const xpByDay: Record<string, number> = {};
  const weekXp = [25, 40, 0, 32, 55, 18, 30];
  dayRange(addDays(today, -6), today).forEach((d, i) => (xpByDay[d] = weekXp[i]));
  for (const d of activeDays) xpByDay[d] ??= 20;
  xpByDay[frozenDay] = 0;

  const quests = dailyQuests(today);
  const all = scenario === "chest";
  const progress: Record<string, number> = {};
  quests.forEach((q, i) => (progress[q.id] = all || i === 0 ? q.target : Math.max(1, Math.floor(q.target / 2))));

  const lessons = MODULES.slice(0, 3).flatMap((m) => m.lessons);
  const completedLessons = Object.fromEntries(
    lessons.map((l, i) => [l.id, { completedAt: new Date(now.getTime() - (i + 2) * 86_400_000).toISOString(), bestMistakes: i % 3 }]),
  );

  useProgress.setState({
    completedLessons: { ...useProgress.getState().completedLessons, ...completedLessons },
    passedQuizzes: { [MODULES[0].id]: { passedAt: now.toISOString(), score: 0.9 } },
    xp: 1240,
    xpByDay,
    streak: { count: 12, lastDay: today },
    gems: 640,
    streakFreezes: 1,
    protectedDays: [frozenDay],
    streakLoss: null,
    streakNotice: null,
    quests: { day: today, progress, rewarded: all ? quests.map((q) => q.id) : [quests[0].id], chestOpened: false, combo: 4 },
    trophies: { streak: { tier: 2, at: now.getTime() }, xp: { tier: 2, at: now.getTime() }, "perfect-lessons": { tier: 1, at: now.getTime() } },
    outfits: ["cap", "glasses"],
    equippedOutfit: "cap",
    learning: { firstTryTotal: 212, firstTryCorrect: 178, studyMs: 3 * 3_600_000 + 25 * 60_000, lastAnswerAt: null, reviewsDone: 7, bestStreak: 12 },
    activeDays,
    missedExercises: { [lessons[0]?.exercises[0]?.id ?? "x"]: { count: 2, lastMissedAt: now.getTime() - 3_600_000 } },
  });

  if (scenario === "frozen") {
    const yesterday = addDays(today, -1);
    useProgress.setState({
      streak: { count: 12, lastDay: yesterday },
      streakFreezes: 0,
      protectedDays: [frozenDay, yesterday],
      streakNotice: { kind: "frozen", days: [yesterday], freezesLeft: 0 },
    });
  }
  if (scenario === "lost") {
    const lastDay = addDays(today, -2);
    const brokeAt = startOfDay(today);
    useProgress.setState({
      streak: { count: 12, lastDay },
      streakLoss: { count: 12, lastDay, brokeAt },
      streakNotice: { kind: "lost", count: 12, brokeAt },
    });
  }
}

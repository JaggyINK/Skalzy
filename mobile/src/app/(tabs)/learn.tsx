import { router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { StatsHeader } from "../../components/StatsHeader";
import { Txt } from "../../components/Txt";
import { SaveProgressBanner } from "../../features/account/SaveProgressBanner";
import { AlertsBell } from "../../features/alerts/AlertsBell";
import { ContinueCard } from "../../features/home/ContinueCard";
import { ModuleCard } from "../../features/home/ModuleCard";
import { ParcoursChips } from "../../features/home/ParcoursChips";
import { useEnsureLives } from "../../features/lives/useLives";
import { QuestsCard } from "../../features/motivation/QuestsCard";
import { StreakNoticeCard } from "../../features/motivation/StreakNoticeCard";
import { TrainCard } from "../../features/motivation/TrainCard";
import { useModuleAccess } from "../../hooks/useModuleAccess";
import { useStats } from "../../hooks/useStats";
import { MODULES, PARCOURS, SECTIONS } from "../../lib/content";
import { freeSlotsLeft } from "../../lib/freemium";
import { currentModuleIndex, lessonsDone, moduleCompletion, nextLessonIndex } from "../../lib/progression";
import { streakPose } from "../../mascot/getPuffy";
import { useProgress } from "../../store/progressStore";
import type { ParcoursId } from "../../types/content";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { IconText } from "../../components/Icon";
import { SurpriseQuestion } from "../../features/puffy/SurpriseQuestion";

export default function Learn() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const completedLessons = useProgress((s) => s.completedLessons);
  const completedGames = useProgress((s) => s.completedGames);
  const passedQuizzes = useProgress((s) => s.passedQuizzes);
  const lastModuleId = useProgress((s) => s.lastModuleId);
  const { streak, streakLost, xpToday, dailyGoal } = useStats();
  const { allUnlocked, startedModules, accessOf, ensureStarted } = useModuleAccess();
  const ensureLives = useEnsureLives();

  const progress = useMemo(
    () => ({ completedLessons, completedGames, passedQuizzes, startedModules, lastModuleId }),
    [completedLessons, completedGames, passedQuizzes, startedModules, lastModuleId],
  );
  const current = MODULES[currentModuleIndex(MODULES, progress)];
  const nextLesson = current ? nextLessonIndex(current, progress) : undefined;
  const [parcoursId, setParcoursId] = useState<ParcoursId>(current?.parcours ?? PARCOURS[0].id);
  const section = SECTIONS.find((s) => s.parcours.id === parcoursId) ?? SECTIONS[0];

  const openModule = useCallback((id: string) => router.push({ pathname: "/module/[id]", params: { id } }), []);

  const continueLearning = useCallback(() => {
    if (!current) return;
    if (nextLesson === undefined) return openModule(current.id);
    // À 0 vie, « Plus de vies » ; on ne consomme pas de place gratuite pour rien.
    if (!ensureLives() || !ensureStarted(current.id)) return;
    router.push({
      pathname: "/lesson/[moduleId]/[lessonId]",
      params: { moduleId: current.id, lessonId: current.lessons[nextLesson].id },
    });
  }, [current, nextLesson, openModule, ensureStarted, ensureLives]);

  const slots = freeSlotsLeft(startedModules);

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <SurpriseQuestion />
      <View style={[styles.header, { paddingTop: insets.top, backgroundColor: c.bg, borderBottomColor: c.line }]}>
        <View style={styles.headerRow}>
          <View style={styles.flex}>
            <StatsHeader />
          </View>
          <AlertsBell />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <StreakNoticeCard style={styles.padded} />
        {current && (
          <Animated.View entering={FadeInDown.duration(350)} style={styles.padded}>
            <ContinueCard
              module={current}
              lessonsDone={lessonsDone(current, progress)}
              nextLessonTitle={nextLesson === undefined ? undefined : current.lessons[nextLesson].title}
              puffyPose={streakPose(streak, streakLost)}
              xpToday={xpToday}
              dailyGoal={dailyGoal}
              onContinue={continueLearning}
            />
          </Animated.View>
        )}

        <Animated.View entering={FadeInDown.delay(40).duration(350)} style={styles.padded}>
          <QuestsCard />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(60).duration(350)} style={styles.padded}>
          <TrainCard />
        </Animated.View>

        {Object.keys(completedLessons).length > 0 && <SaveProgressBanner dismissible style={styles.padded} />}

        {!allUnlocked && (
          <Animated.View entering={FadeInDown.delay(80).duration(350)} style={styles.padded}>
            <Pressable
              onPress={() => router.push("/paywall")}
              accessibilityRole="button"
              accessibilityLabel={`${slots} module${slots > 1 ? "s" : ""} gratuit${slots > 1 ? "s" : ""} restant${slots > 1 ? "s" : ""}. Passer à Skalzy Pro`}
              style={[styles.freeBanner, { backgroundColor: c.surface, borderColor: c.line }]}
            >
              <IconText icon={slots > 0 ? "gift" : "lock"} iconSize={22} variant="caption" containerStyle={styles.flex}>
                {slots > 0
                  ? `${slots} module${slots > 1 ? "s" : ""} gratuit${slots > 1 ? "s" : ""} au choix restant${slots > 1 ? "s" : ""}`
                  : "Tes 3 modules gratuits sont choisis"}
              </IconText>
              <Txt variant="label" color={c.accent}>
                Passer Pro ›
              </Txt>
            </Pressable>
          </Animated.View>
        )}

        <Txt variant="title" style={styles.padded} accessibilityRole="header">
          Parcours
        </Txt>
        <ParcoursChips parcours={PARCOURS} selected={parcoursId} onSelect={setParcoursId} />

        <View style={styles.grid}>
          {section.modules.map((module, i) => (
            <Animated.View
              key={`${parcoursId}-${module.id}`}
              entering={FadeInDown.delay(60 * i).springify().damping(16)}
              style={styles.cell}
            >
              <ModuleCard
                module={module}
                completion={moduleCompletion(module, progress)}
                locked={accessOf(module.id) === "paywall"}
                hasBadge={module.id in passedQuizzes}
                isCurrent={module.id === current?.id}
                onPress={openModule}
              />
            </Animated.View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: space.xs },
  header: { paddingHorizontal: space.lg, paddingBottom: space.xs, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 2 },
  scroll: { paddingVertical: space.lg, paddingBottom: space.xxl * 2, gap: space.lg },
  padded: { paddingHorizontal: space.lg },
  freeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    minHeight: 48,
  },
  flex: { flex: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: space.lg - 6 },
  cell: { width: "50%", padding: 6 },
});

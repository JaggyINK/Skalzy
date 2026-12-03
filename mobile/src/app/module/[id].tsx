import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { IconButton } from "../../components/IconButton";
import { ModuleArt } from "../../components/ModuleArt";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { GAME_META } from "../../features/games/engine";
import { useEnsureLives } from "../../features/lives/useLives";
import { PathNodeView } from "../../features/module/PathNodeView";
import { useModuleAccess } from "../../hooks/useModuleAccess";
import { getModule } from "../../lib/content";
import { FREE_MODULE_LIMIT } from "../../lib/freemium";
import {
  gameStatus,
  lessonStatus,
  moduleCompletion,
  modulePath,
  type NodeStatus,
  type PathNode,
  quizStatus,
} from "../../lib/progression";
import { useProgress } from "../../store/progressStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Décalage horizontal en zigzag le long du chemin. */
const ZIGZAG = [0, 50, 76, 50, 0, -50, -76, -50];

export default function ModuleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const module = getModule(id);
  const c = useColors();
  const insets = useSafeAreaInsets();
  const completedLessons = useProgress((s) => s.completedLessons);
  const completedGames = useProgress((s) => s.completedGames);
  const passedQuizzes = useProgress((s) => s.passedQuizzes);
  const { accessOf, ensureStarted, startedModules } = useModuleAccess();
  const ensureLives = useEnsureLives();
  const progress = useMemo(
    () => ({ completedLessons, completedGames, passedQuizzes }),
    [completedLessons, completedGames, passedQuizzes],
  );
  const path = useMemo(() => (module ? modulePath(module) : []), [module]);

  const statusOf = useCallback(
    (node: PathNode): NodeStatus => {
      if (!module) return "locked";
      switch (node.kind) {
        case "lesson":
          return lessonStatus(module, node.index, progress);
        case "game":
          return gameStatus(module, node.game, progress);
        case "quiz":
          return quizStatus(module, progress);
      }
    },
    [module, progress],
  );

  const open = useCallback(
    (node: PathNode) => {
      if (!module) return;
      // Leçons et quiz demandent au moins une vie (les mini-jeux n'en coûtent pas).
      if (node.kind !== "game" && !ensureLives()) return;
      if (!ensureStarted(module.id)) return;
      if (node.kind === "game") {
        router.push({ pathname: "/game/[moduleId]/[gameId]", params: { moduleId: module.id, gameId: node.game.id } });
      } else {
        const lessonId = node.kind === "quiz" ? "quiz" : node.lesson.id;
        router.push({ pathname: "/lesson/[moduleId]/[lessonId]", params: { moduleId: module.id, lessonId } });
      }
    },
    [module, ensureStarted, ensureLives],
  );

  if (!module) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <IconButton symbol="chevron.left" onPress={() => router.back()} accessibilityLabel="Retour" />
        <Txt center>Module introuvable.</Txt>
      </View>
    );
  }

  const access = accessOf(module.id);
  const completion = moduleCompletion(module, progress);
  const statuses = path.map(statusOf);
  const currentIndex = access === "paywall" ? -1 : statuses.findIndex((s) => s === "available");
  const quizDone = module.id in passedQuizzes;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.nav, { paddingTop: insets.top }]}>
        <IconButton symbol="chevron.left" onPress={() => router.back()} accessibilityLabel="Retour" />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={styles.hero}>
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <ModuleArt module={module} size={180} />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(100)} style={styles.heroText}>
            <Txt variant="label" color={c.accent}>
              Module {module.order}
            </Txt>
            <Txt variant="title" center accessibilityRole="header">
              {module.title}
            </Txt>
            <Txt variant="body" muted center>
              {module.description}
            </Txt>
            <View style={styles.completion}>
              <ProgressBar value={completion} height={10} accessibilityLabel="Progression du module" />
              <Txt variant="caption" muted>
                {Math.round(completion * 100)} %
              </Txt>
            </View>
          </Animated.View>
        </View>

        {access === "paywall" && (
          <Animated.View entering={FadeInDown.delay(150)} style={[styles.notice, { backgroundColor: c.tint, borderColor: c.primary }]}>
            <Txt variant="heading">🔒 Module réservé à Skalzy Pro</Txt>
            <Txt variant="caption" muted>
              Tu as déjà choisi tes {FREE_MODULE_LIMIT} modules gratuits. Passe Pro pour tout débloquer, mini-jeux compris.
            </Txt>
            <Button label="Débloquer avec Pro" onPress={() => router.push({ pathname: "/paywall", params: { reason: "modules" } })} />
          </Animated.View>
        )}
        {access === "free_slot" && (
          <View style={[styles.notice, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Txt variant="caption" muted>
              🎁 Démarrer ce module utilise 1 de tes {FREE_MODULE_LIMIT} modules gratuits ({FREE_MODULE_LIMIT - startedModules.length}{" "}
              restant{FREE_MODULE_LIMIT - startedModules.length > 1 ? "s" : ""}).
            </Txt>
          </View>
        )}

        <View style={[styles.box, { borderColor: c.line }]}>
          <Txt variant="heading">Tu sauras…</Txt>
          {module.objectives.map((objective) => (
            <View key={objective} style={styles.objective}>
              <Txt color={c.accent} variant="bodyBold">
                ✓
              </Txt>
              <Txt variant="body" style={styles.flex}>
                {objective}
              </Txt>
            </View>
          ))}
        </View>

        <View style={styles.path}>
          {path.map((node, i) => {
            const status = access === "paywall" ? "locked" : statuses[i];
            const offset = ZIGZAG[i % ZIGZAG.length];
            const props =
              node.kind === "lesson"
                ? {
                    icon: status === "completed" ? "✓" : String(node.index + 1),
                    title: node.lesson.title,
                  }
                : node.kind === "game"
                  ? {
                      icon: GAME_META[node.game.type].emoji,
                      title: node.game.title,
                      subtitle: `${GAME_META[node.game.type].label} · +${node.game.xp} XP`,
                    }
                  : { icon: "🏆", title: "Quiz final", subtitle: `${module.finalQuiz.exercises.length} questions` };
            return (
              <Animated.View key={node.key} entering={FadeInDown.delay(Math.min(i, 10) * 50)}>
                <PathNodeView
                  {...props}
                  kind={node.kind}
                  status={status}
                  current={i === currentIndex}
                  offsetX={offset}
                  onPress={() => {
                    if (status === "locked") {
                      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                      return;
                    }
                    open(node);
                  }}
                />
              </Animated.View>
            );
          })}
        </View>

        <View style={[styles.badge, { backgroundColor: quizDone ? c.tint : c.surface, borderColor: c.line }]}>
          <Txt style={[styles.badgeIcon, { opacity: quizDone ? 1 : 0.35 }]}>🏅</Txt>
          <View style={styles.flex}>
            <Txt variant="label" muted>
              {quizDone ? "Badge obtenu" : "Badge à gagner"}
            </Txt>
            <Txt variant="bodyBold">{module.badge.name}</Txt>
            <Txt variant="caption" muted>
              {module.badge.description}
            </Txt>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { paddingHorizontal: space.sm },
  scroll: { paddingHorizontal: space.lg, gap: space.xl },
  hero: { alignItems: "center", gap: space.sm },
  heroText: { alignItems: "center", gap: space.sm, alignSelf: "stretch" },
  completion: { flexDirection: "row", alignItems: "center", gap: space.sm, alignSelf: "stretch", paddingHorizontal: space.xl },
  notice: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg, gap: space.sm },
  box: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  objective: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
  path: { alignItems: "center", gap: space.xl, paddingVertical: space.md },
  badge: { flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.lg, borderWidth: 2, padding: space.lg },
  badgeIcon: { fontSize: 40, lineHeight: 48 },
});

import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown, useAnimatedRef, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { IconButton } from "../../components/IconButton";
import { Txt } from "../../components/Txt";
import { MODULE_IMAGES } from "../../content/images";
import { GAME_META } from "../../features/games/engine";
import { useEnsureLives } from "../../features/lives/useLives";
import { ModuleHero } from "../../features/module/ModuleHero";
import { PathBackground, PathBlobs } from "../../features/module/PathBackground";
import { LESSONS_PER_STEP, pathDots, stepOfLesson, zigzagAmplitude, zigzagOffset } from "../../features/module/pathGeometry";
import { PathNodeView } from "../../features/module/PathNodeView";
import { DOT_SPACING, PathTrail } from "../../features/module/PathTrail";
import { useModuleAccess } from "../../hooks/useModuleAccess";
import { useReduceMotion } from "../../hooks/useReduceMotion";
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
import { FONT_SCALE, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon, IconText } from "../../components/Icon";
import { goBack } from "../../features/navigation/goBack";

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

  const reduceMotion = useReduceMotion();
  const { height: screenH } = useWindowDimensions();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  // Mesures du chemin (largeur, position dans le défilement, lignes des nœuds) pour tracer les pointillés.
  const [pathBox, setPathBox] = useState({ y: 0, width: 0, height: 0 });
  const [rows, setRows] = useState<({ top: number; bottom: number } | undefined)[]>([]);
  const autoScrolled = useRef(false);

  const onRowLayout = useCallback((index: number, e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    setRows((prev) => {
      const old = prev[index];
      if (old && old.top === y && old.bottom === y + height) return prev;
      const next = prev.slice();
      next[index] = { top: y, bottom: y + height };
      return next;
    });
  }, []);
  const onPathLayout = useCallback((e: LayoutChangeEvent) => {
    const { y, width, height } = e.nativeEvent.layout;
    setPathBox((prev) => (prev.y === y && prev.width === width && prev.height === height ? prev : { y, width, height }));
  }, []);

  const amplitude = zigzagAmplitude(pathBox.width);
  const offsets = useMemo(() => path.map((_, i) => zigzagOffset(i, amplitude)), [path, amplitude]);
  const measured = pathBox.width > 0 && path.length > 0 && path.every((_, i) => rows[i] !== undefined);
  const dots = useMemo(() => {
    if (!measured) return [];
    const boxes = path.map((_, i) => ({ ...(rows[i] as { top: number; bottom: number }), offsetX: offsets[i] }));
    return pathDots(boxes, pathBox.width / 2, DOT_SPACING);
  }, [measured, path, rows, offsets, pathBox.width]);

  const access = module ? accessOf(module.id) : "paywall";
  const statuses = useMemo(() => path.map(statusOf), [path, statusOf]);
  const currentIndex = access === "paywall" ? -1 : statuses.findIndex((s) => s === "available");
  // Tronçon i (nœud i → i + 1) parcouru si le nœud i est terminé et le suivant atteint.
  const doneSegments = useMemo(
    () => statuses.slice(0, -1).map((s, i) => access !== "paywall" && s === "completed" && statuses[i + 1] !== "locked"),
    [statuses, access],
  );

  // Défilement automatique vers le nœud en cours, une seule fois, quand le chemin est mesuré.
  useEffect(() => {
    if (autoScrolled.current || !measured || currentIndex < 2) return;
    const row = rows[currentIndex];
    if (!row) return;
    autoScrolled.current = true;
    const target = Math.max(0, pathBox.y + row.top - screenH * 0.3);
    const id = setTimeout(() => scrollRef.current?.scrollTo({ y: target, animated: !reduceMotion }), 350);
    return () => clearTimeout(id);
  }, [measured, currentIndex, rows, pathBox.y, screenH, reduceMotion, scrollRef]);

  if (!module) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <IconButton symbol="chevron.left" onPress={() => goBack()} accessibilityLabel="Retour" />
        <Txt center>Module introuvable.</Txt>
      </View>
    );
  }

  const completion = moduleCompletion(module, progress);
  const doneCount = statuses.filter((s) => s === "completed").length;
  const quizDone = module.id in passedQuizzes;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <PathBackground image={MODULE_IMAGES[module.id]} scrollY={scrollY} reduceMotion={reduceMotion} />
      <View style={[styles.nav, { paddingTop: insets.top }]}>
        <IconButton symbol="chevron.left" onPress={() => goBack()} accessibilityLabel="Retour" />
      </View>
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}
      >
        <ModuleHero
          module={module}
          completion={completion}
          doneCount={doneCount}
          totalCount={path.length}
          reduceMotion={reduceMotion}
        />

        {access === "paywall" && (
          <Animated.View entering={FadeInDown.delay(150)} style={[styles.notice, { backgroundColor: c.tint, borderColor: c.primary }]}>
            <IconText icon="lock" iconSize={24} variant="heading">
              Module réservé à Skalzy Pro
            </IconText>
            <Txt variant="caption" muted>
              Tu as déjà choisi tes {FREE_MODULE_LIMIT} modules gratuits. Passe Pro pour tout débloquer, mini-jeux compris.
            </Txt>
            <Button label="Débloquer avec Pro" onPress={() => router.push({ pathname: "/paywall", params: { reason: "modules" } })} />
          </Animated.View>
        )}
        {access === "free_slot" && (
          <View style={[styles.notice, { backgroundColor: c.surface, borderColor: c.line }]}>
            <IconText icon="gift" iconSize={22} gap={space.sm} variant="caption" muted>
              Démarrer ce module utilise 1 de tes {FREE_MODULE_LIMIT} modules gratuits ({FREE_MODULE_LIMIT - startedModules.length}{" "}
              restant{FREE_MODULE_LIMIT - startedModules.length > 1 ? "s" : ""}).
            </IconText>
          </View>
        )}

        <View style={styles.path} onLayout={onPathLayout}>
          <PathBlobs width={pathBox.width} height={pathBox.height} />
          {dots.length > 0 && (
            <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(400)} style={StyleSheet.absoluteFill} pointerEvents="none">
              <PathTrail
                dots={dots}
                done={doneSegments}
                currentIndex={currentIndex}
                doneColor={c.primary}
                todoColor={c.line}
                reduceMotion={reduceMotion}
              />
            </Animated.View>
          )}
          {path.map((node, i) => {
            const status = access === "paywall" ? "locked" : statuses[i];
            const props =
              node.kind === "lesson"
                ? {
                    icon: status === "completed" ? ("check" as const) : undefined,
                    label: String(node.index + 1),
                    title: node.lesson.title,
                  }
                : node.kind === "game"
                  ? {
                      icon: GAME_META[node.game.type].icon,
                      title: node.game.title,
                      subtitle: `${GAME_META[node.game.type].label} · +${node.game.xp} XP`,
                    }
                  : { icon: "trophy" as const, title: "Quiz final", subtitle: `${module.finalQuiz.exercises.length} questions` };
            const divider =
              node.kind === "lesson" && node.index % LESSONS_PER_STEP === 0
                ? sectionLabel(node.index, module.lessons.length)
                : node.kind === "quiz"
                  ? "Défi final"
                  : undefined;
            return (
              <Fragment key={node.key}>
                {divider && <SectionDivider label={divider} />}
                <Animated.View
                  entering={reduceMotion ? undefined : FadeInDown.delay(Math.min(i, 10) * 50)}
                  onLayout={(e) => onRowLayout(i, e)}
                  style={styles.row}
                >
                  <PathNodeView
                    {...props}
                    kind={node.kind}
                    status={status}
                    current={i === currentIndex}
                    offsetX={offsets[i]}
                    onPress={() => {
                      if (status === "locked") {
                        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                        return;
                      }
                      open(node);
                    }}
                  />
                </Animated.View>
              </Fragment>
            );
          })}
        </View>

        <View style={[styles.badge, { backgroundColor: quizDone ? c.tint : c.surface, borderColor: c.line }]}>
          <Icon name="badge" size={44} style={{ opacity: quizDone ? 1 : 0.35 }} />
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
      </Animated.ScrollView>
    </View>
  );
}

/** « Étape 2 · Leçons 4 à 6 » : simple numérotation par groupes de leçons. */
function sectionLabel(lessonIndex: number, lessonCount: number): string {
  const step = stepOfLesson(lessonIndex);
  const first = lessonIndex + 1;
  const last = Math.min(lessonCount, lessonIndex + LESSONS_PER_STEP);
  return `Étape ${step} · ${first === last ? `Leçon ${first}` : `Leçons ${first} à ${last}`}`;
}

/** Séparateur de section : pastille opaque posée sur le tracé, filets de part et d'autre. */
function SectionDivider({ label }: { label: string }) {
  const c = useColors();
  return (
    <View style={styles.divider}>
      <View style={[styles.rule, { backgroundColor: c.line }]} />
      <View style={[styles.dividerPill, { backgroundColor: c.bg, borderColor: c.line }]}>
        <Txt variant="label" muted maxFontSizeMultiplier={FONT_SCALE.compact}>
          {label}
        </Txt>
      </View>
      <View style={[styles.rule, { backgroundColor: c.line }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { paddingHorizontal: space.sm },
  scroll: { paddingHorizontal: space.lg, gap: space.xl },
  notice: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg, gap: space.sm },
  flex: { flex: 1 },
  path: { alignItems: "center", gap: 60, paddingVertical: space.md, marginHorizontal: -space.xs },
  row: { alignSelf: "stretch", alignItems: "center" },
  divider: { flexDirection: "row", alignItems: "center", alignSelf: "stretch", gap: space.sm, marginBottom: -space.lg },
  rule: { flex: 1, height: 2, borderRadius: 1, opacity: 0.7 },
  dividerPill: { borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
  badge: { flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.lg, borderWidth: 2, padding: space.lg },
});

import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "../../components/Icon";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { LevelPicker } from "../../features/level/LevelPicker";
import { useEnsureLives } from "../../features/lives/useLives";
import { DottedSegment } from "../../features/modules/DottedRail";
import { ModulePathRow, RAIL_WIDTH } from "../../features/modules/ModulePathRow";
import { RecommendedCard } from "../../features/modules/RecommendedCard";
import { type StageGroup, useModulesPath } from "../../features/modules/useModulesPath";
import { useModuleAccess } from "../../hooks/useModuleAccess";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { MODULES } from "../../lib/content";
import { type Level, levelLabel } from "../../lib/levelPath";
import { nextLessonIndex } from "../../lib/progression";
import { useProgress } from "../../store/progressStore";
import { useSettings } from "../../store/settingsStore";
import { FONT_SCALE, fonts, HIT, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { ParcoursId } from "../../types/content";

const STAGE_ICON: Record<ParcoursId, IconName> = {
  demarrer: "rocket",
  trouver: "search",
  construire: "tools",
  vendre: "megaphone",
  ia: "sparkles",
};
const STAGE_NODE = 40;

/** Onglet Modules : niveau, module recommandé, parcours conseillé regroupé par grande étape. */
export default function Modules() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const level = useSettings((s) => s.level);
  const setLevel = useSettings((s) => s.setLevel);
  const completedLessons = useProgress((s) => s.completedLessons);
  const { ensureStarted, allUnlocked, startedModules } = useModuleAccess();
  const ensureLives = useEnsureLives();
  const { groups, featured, recommendedCount } = useModulesPath(level);
  const [editing, setEditing] = useState(false);

  const openModule = useCallback((id: string) => router.push({ pathname: "/module/[id]", params: { id } }), []);

  const pickLevel = useCallback(
    (next: Level) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setLevel(next);
      setEditing(false);
    },
    [setLevel],
  );

  // Même logique que « Continuer » sur l'accueil : vies, place gratuite (ou paywall), puis la prochaine leçon.
  const startFeatured = useCallback(() => {
    if (!featured) return;
    const module = featured.module;
    const next = nextLessonIndex(module, { completedLessons, passedQuizzes: {} });
    if (next === undefined) return openModule(module.id);
    if (!ensureLives() || !ensureStarted(module.id)) return;
    router.push({ pathname: "/lesson/[moduleId]/[lessonId]", params: { moduleId: module.id, lessonId: module.lessons[next].id } });
  }, [featured, completedLessons, ensureLives, ensureStarted, openModule]);

  // Rail continu : chaque élément sait si le tronçon au-dessus de lui est déjà parcouru.
  const items = useMemo(() => flattenPath(groups, shelvesFor(groups, allUnlocked, startedModules)), [groups, allUnlocked, startedModules]);
  const enter = (i: number) => (reduceMotion ? undefined : FadeInDown.delay(Math.min(i, 12) * 45).springify().damping(18));
  const showPicker = level === null || editing;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + space.sm }]}>
        <View style={styles.head}>
          <Txt variant="title" accessibilityRole="header">
            Modules
          </Txt>
          <Txt variant="caption" muted>
            {MODULES.length} modules, {groups.length} grandes étapes
          </Txt>
        </View>

        {level !== null && !editing && (
          <Animated.View entering={reduceMotion ? undefined : FadeIn}>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                setEditing(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Ton niveau : ${levelLabel(level)}. Modifier`}
              style={({ pressed }) => [styles.levelChip, { backgroundColor: c.surface, borderColor: c.line }, pressed && styles.pressed]}
            >
              <Icon name="target" size={20} />
              <Txt variant="caption" style={styles.flexShrink} numberOfLines={2}>
                Ton niveau : <Txt variant="caption" style={styles.bold}>{levelLabel(level)}</Txt>
              </Txt>
              <Txt variant="caption" color={c.accent} style={styles.bold}>
                · Modifier
              </Txt>
            </Pressable>
          </Animated.View>
        )}

        {showPicker && (
          <Animated.View
            entering={reduceMotion ? undefined : FadeInDown.springify().damping(16)}
            style={[styles.pickerCard, { backgroundColor: c.surface, borderColor: c.line }]}
          >
            <View style={styles.pickerHead}>
              <Puffy size={76} pose="reflechit" />
              <View style={styles.flex}>
                <Txt variant="heading">{level === null ? "Quel est ton niveau ?" : "Change ton niveau"}</Txt>
                <Txt variant="caption" muted>
                  Je te recommande les bons modules, dans le bon ordre.
                </Txt>
              </View>
              {editing && (
                <Pressable
                  onPress={() => setEditing(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Fermer sans changer"
                  hitSlop={8}
                  style={styles.close}
                >
                  <SymbolView name="xmark" tintColor={c.muted} size={16} type="monochrome" />
                </Pressable>
              )}
            </View>
            <LevelPicker value={level} onChange={pickLevel} delay={80} />
          </Animated.View>
        )}

        {featured && !editing && (
          <Animated.View
            key={`featured-${featured.module.id}`}
            entering={reduceMotion ? undefined : FadeInDown.delay(60).springify().damping(15)}
          >
            <RecommendedCard row={featured} reduceMotion={reduceMotion} onStart={startFeatured} />
          </Animated.View>
        )}

        <View style={styles.sectionHead}>
          <Txt variant="heading" accessibilityRole="header">
            {level ? "Ton parcours recommandé" : "Tout le programme"}
          </Txt>
          <Txt variant="caption" muted>
            {level === null
              ? "Dans l'ordre du programme. Choisis ton niveau pour un parcours sur mesure."
              : recommendedCount === MODULES.length
                ? "Tous les modules, dans l'ordre du programme."
                : `${recommendedCount} modules conseillés d'abord, les autres sont facultatifs.`}
          </Txt>
        </View>

        <View key={level ?? "none"}>
          {items.map((item, i) => (
            <Animated.View key={item.key} entering={enter(i)}>
              {item.kind === "stage" ? (
                <StageHeader group={item.group} index={item.stageIndex} first={i === 0} topDone={item.topDone} />
              ) : item.kind === "shelf" ? (
                <ShelfHeader shelf={item.shelf} first={i === 0} topDone={item.topDone} />
              ) : (
                <ModulePathRow
                  row={item.row}
                  topDone={item.topDone}
                  isLast={i === items.length - 1}
                  reduceMotion={reduceMotion}
                  onOpen={openModule}
                />
              )}
            </Animated.View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

type ModuleRowData = StageGroup["rows"][number];

/** Raccourci en tête ou en fin de parcours (« Ta sélection », « En cours », « Maîtrisés »). */
interface Shelf {
  id: "selection" | "current" | "mastered";
  icon: IconName;
  label: string;
  title: string;
  caption: string;
  rows: ModuleRowData[];
}

/**
 * Gratuit : « Ta sélection » en tête (les modules offerts choisis), dès la première leçon commencée.
 * Pro : « En cours » en tête et « Maîtrisés » en fin de parcours. Chaque raccourci reste masqué s'il est vide.
 */
function shelvesFor(groups: readonly StageGroup[], allUnlocked: boolean, startedModules: readonly string[]): { top: Shelf | null; bottom: Shelf | null } {
  const rows = groups.flatMap((g) => g.rows);
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
  if (!allUnlocked) {
    const picked = startedModules.flatMap((id) => rows.filter((r) => r.module.id === id));
    return {
      top: picked.length
        ? { id: "selection", icon: "gift", label: "Tes modules offerts", title: "Ta sélection", caption: `${picked.length}/3 choisis · ${plural(picked.filter((r) => r.state === "done").length, "terminé")}`, rows: picked }
        : null,
      bottom: null,
    };
  }
  const current = rows.filter((r) => r.state !== "done" && r.lessonsDone > 0);
  const mastered = rows.filter((r) => r.state === "done");
  return {
    top: current.length ? { id: "current", icon: "bolt", label: "En ce moment", title: "En cours", caption: `${plural(current.length, "module")} à finir`, rows: current } : null,
    bottom: mastered.length
      ? { id: "mastered", icon: "trophy", label: "Bravo !", title: "Maîtrisés", caption: `${plural(mastered.length, "module")} terminé${mastered.length > 1 ? "s" : ""}`, rows: mastered }
      : null,
  };
}

type PathItem =
  | { kind: "stage"; key: string; group: StageGroup; stageIndex: number; topDone: boolean }
  | { kind: "shelf"; key: string; shelf: Shelf; topDone: boolean }
  | { kind: "module"; key: string; row: ModuleRowData; topDone: boolean };

/**
 * Liste à plat (raccourcis, étapes puis modules) pour un rail continu. Un tronçon est « parcouru » quand le
 * nœud d'où il part est atteint : un module terminé, ou une étape dont le module d'avant est terminé.
 * Les modules d'un raccourci sont des copies : clés préfixées, rail calculé dans le raccourci seul.
 */
function flattenPath(groups: readonly StageGroup[], shelves: { top: Shelf | null; bottom: Shelf | null }): PathItem[] {
  const items: PathItem[] = [];
  const pushShelf = (shelf: Shelf, topDone: boolean) => {
    items.push({ kind: "shelf", key: `shelf-${shelf.id}`, shelf, topDone });
    let done = topDone;
    for (const row of shelf.rows) {
      items.push({ kind: "module", key: `${shelf.id}-${row.module.id}`, row, topDone: done });
      done = row.state === "done";
    }
  };
  if (shelves.top) pushShelf(shelves.top, true);
  let reached = true;
  groups.forEach((group, stageIndex) => {
    items.push({ kind: "stage", key: `stage-${group.parcours.id}`, group, stageIndex, topDone: reached });
    for (const row of group.rows) {
      items.push({ kind: "module", key: row.module.id, row, topDone: reached });
      reached = row.state === "done";
    }
  });
  if (shelves.bottom) pushShelf(shelves.bottom, reached);
  return items;
}

function ShelfHeader({ shelf, first, topDone }: { shelf: Shelf; first: boolean; topDone: boolean }) {
  const c = useColors();
  return (
    <View style={styles.stageRow}>
      <View style={styles.rail} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {first ? <View style={styles.railStart} /> : <DottedSegment color={topDone ? c.primary : c.line} height={space.md} />}
        <View style={[styles.stageNode, { backgroundColor: shelf.id === "mastered" ? c.primary : c.tint, borderColor: c.primary }]}>
          <Icon name={shelf.icon} size={24} />
        </View>
        <DottedSegment color={topDone ? c.primary : c.line} />
      </View>
      <View style={styles.stageText} accessible accessibilityRole="header">
        <Txt variant="label" color={c.accent} maxFontSizeMultiplier={FONT_SCALE.compact}>
          {shelf.label}
        </Txt>
        <Txt variant="heading">{shelf.title}</Txt>
        <Txt variant="caption" muted>
          {shelf.caption}
        </Txt>
      </View>
    </View>
  );
}

function StageHeader({ group, index, first, topDone }: { group: StageGroup; index: number; first: boolean; topDone: boolean }) {
  const c = useColors();
  const allOptional = group.rows.every((r) => r.optional);
  const total = group.rows.length;
  return (
    <View style={styles.stageRow}>
      <View style={styles.rail} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {first ? <View style={styles.railStart} /> : <DottedSegment color={topDone ? c.primary : c.line} height={space.md} />}
        <View
          style={[
            styles.stageNode,
            { backgroundColor: group.doneCount === total ? c.primary : c.tint, borderColor: allOptional ? c.line : c.primary },
          ]}
        >
          <Icon name={STAGE_ICON[group.parcours.id]} size={24} />
        </View>
        <DottedSegment color={topDone ? c.primary : c.line} />
      </View>
      <View style={styles.stageText} accessible accessibilityRole="header">
        <Txt variant="label" color={allOptional ? c.muted : c.accent} maxFontSizeMultiplier={FONT_SCALE.compact}>
          {allOptional ? "Facultatif pour toi" : `Étape ${index + 1}`}
        </Txt>
        <Txt variant="heading">{group.parcours.title}</Txt>
        <Txt variant="caption" muted>
          {group.doneCount}/{total} module{total > 1 ? "s" : ""} terminé{total > 1 ? "s" : ""}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: space.lg, paddingBottom: space.xxl * 2, gap: space.lg },
  head: { gap: 2 },
  levelChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space.sm,
    borderWidth: 2,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    minHeight: HIT,
    maxWidth: "100%",
  },
  pressed: { opacity: 0.6 },
  flexShrink: { flexShrink: 1 },
  bold: { fontFamily: fonts.extrabold },
  pickerCard: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  pickerHead: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1, gap: 2 },
  close: { width: HIT, height: HIT, alignItems: "center", justifyContent: "center", marginRight: -space.sm, alignSelf: "flex-start" },
  sectionHead: { gap: 2, marginBottom: -space.xs },
  stageRow: { flexDirection: "row", alignItems: "stretch" },
  rail: { width: RAIL_WIDTH, alignItems: "center" },
  railStart: { height: space.md },
  stageNode: {
    width: STAGE_NODE,
    height: STAGE_NODE,
    borderRadius: STAGE_NODE / 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: space.xs,
  },
  stageText: { flex: 1, paddingLeft: space.sm, paddingTop: space.md, paddingBottom: space.md, gap: 0 },
});

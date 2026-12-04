import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { memo, useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

import { Icon, type IconName } from "../../components/Icon";
import { ModuleArt } from "../../components/ModuleArt";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { estimatedMinutes, formatDuration, type ModuleCardState } from "../../lib/levelPath";
import { readableOn } from "../../theme/contrast";
import { FONT_SCALE, fonts, HIT, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { ModuleRow } from "./useModulesPath";
import { DottedSegment, PulseRing } from "./DottedRail";

export const RAIL_WIDTH = 40;
const NODE = 30;
/** Le nœud est aligné sur l'illustration de la carte. */
const NODE_TOP = 26;
const OBJECTIVES_SHOWN = 3;

const STATE_LABEL: Record<ModuleCardState, string | null> = {
  done: "Terminé",
  locked: "Pro",
  inProgress: "En cours",
  now: "Recommandé maintenant",
  optional: "Facultatif",
  todo: null,
};

interface ModulePathRowProps {
  row: ModuleRow;
  /** Tronçon au-dessus du nœud parcouru (élément précédent terminé). */
  topDone: boolean;
  isLast: boolean;
  reduceMotion: boolean;
  onOpen: (moduleId: string) => void;
}

/** Une ligne du parcours : rail en pointillés + nœud à gauche, carte du module à droite. */
export const ModulePathRow = memo(function ModulePathRow({ row, topDone, isLast, reduceMotion, onOpen }: ModulePathRowProps) {
  const c = useColors();
  const { module, state, optional, rank, lessonsDone: done, completion, hasBadge } = row;
  const [open, setOpen] = useState(false);
  const scale = useSharedValue(1);
  const pressAnim = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const locked = state === "locked";
  const highlight = state === "now";
  const lessons = module.lessons.length;
  const duration = formatDuration(estimatedMinutes(lessons));
  const doneColor = c.primary;
  const todoColor = c.line;

  const pressIn = useCallback(() => {
    scale.set(reduceMotion ? 0.99 : withTiming(0.97, { duration: 90 }));
  }, [reduceMotion, scale]);
  const pressOut = useCallback(() => {
    scale.set(reduceMotion ? 1 : withSpring(1, { damping: 12, stiffness: 260 }));
  }, [reduceMotion, scale]);
  const press = useCallback(() => {
    void Haptics.selectionAsync();
    onOpen(module.id);
  }, [module.id, onOpen]);

  const status = STATE_LABEL[state];
  const a11y = [
    `Module ${module.order} : ${module.title}`,
    status === "Pro" ? "verrouillé, réservé à Skalzy Pro" : status,
    optional && state !== "done" ? "tu connais peut-être déjà" : null,
    `${done} leçon${done > 1 ? "s" : ""} sur ${lessons}`,
    duration.replace("≈", "environ"),
    hasBadge ? "badge obtenu" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <View style={styles.row}>
      <View style={styles.rail} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <DottedSegment color={topDone ? doneColor : todoColor} height={NODE_TOP - space.xs} />
        <Node state={state} rank={rank} reduceMotion={reduceMotion} />
        {!isLast && <DottedSegment color={state === "done" ? doneColor : todoColor} />}
      </View>

      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: highlight ? c.tint : c.bg,
            borderColor: highlight ? c.primary : c.line,
            borderBottomColor: highlight ? c.primaryDark : c.line,
          },
          pressAnim,
        ]}
      >
        <Pressable
          onPress={press}
          onPressIn={pressIn}
          onPressOut={pressOut}
          accessibilityRole="button"
          accessibilityLabel={a11y}
          accessibilityHint="Ouvre le parcours du module"
          style={styles.main}
        >
          <View style={styles.top}>
            <ModuleArt module={module} size={60} dimmed={locked} />
            <View style={styles.flex}>
              <Txt variant="label" muted maxFontSizeMultiplier={FONT_SCALE.compact} style={styles.meta}>
                Module {module.order} · {lessons} leçons · {duration}
              </Txt>
              <Txt variant="bodyBold" numberOfLines={2} muted={locked}>
                {module.title}
              </Txt>
              {status && <StatusChip state={state} label={status} />}
            </View>
          </View>

          <Txt variant="caption" muted numberOfLines={3}>
            {module.description}
          </Txt>
          {optional && state !== "done" && (
            <Txt variant="caption" color={c.accent} style={styles.optionalNote}>
              Facultatif : tu connais peut-être déjà.
            </Txt>
          )}

          <View style={styles.progressRow}>
            <ProgressBar value={completion} height={8} />
            <Txt variant="caption" muted maxFontSizeMultiplier={FONT_SCALE.compact} style={styles.count}>
              {done}/{lessons} leçons
            </Txt>
          </View>
          <View style={styles.badgeRow}>
            <Icon name="badge" size={20} style={hasBadge ? undefined : styles.dim} />
            <Txt variant="caption" muted={!hasBadge} numberOfLines={1} style={styles.flex}>
              {hasBadge ? `Badge « ${module.badge.name} » obtenu` : `Badge à gagner : « ${module.badge.name} »`}
            </Txt>
          </View>
        </Pressable>

        <View style={[styles.objectives, { borderTopColor: c.line }]}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setOpen((v) => !v);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            accessibilityLabel={`Objectifs du module ${module.title}`}
            accessibilityHint={open ? "Replie les objectifs" : "Affiche les objectifs"}
            style={styles.objHead}
          >
            <Txt variant="caption" style={styles.objTitle} color={c.accent}>
              {open ? "Masquer les objectifs" : "Ce que tu vas apprendre"}
            </Txt>
            <SymbolView name={open ? "chevron.up" : "chevron.down"} tintColor={c.accent} size={13} type="monochrome" />
          </Pressable>
          {open &&
            module.objectives.slice(0, OBJECTIVES_SHOWN).map((objective, i) => (
              <Animated.View
                key={objective}
                entering={reduceMotion ? undefined : FadeIn.delay(i * 50)}
                style={styles.objective}
              >
                <Icon name="check" size={18} style={styles.check} />
                <Txt variant="caption" style={styles.flex}>
                  {objective}
                </Txt>
              </Animated.View>
            ))}
        </View>
      </Animated.View>
    </View>
  );
});

function Node({ state, rank, reduceMotion }: { state: ModuleCardState; rank: number | null; reduceMotion: boolean }) {
  const c = useColors();
  const icon: IconName | null = state === "done" ? "check" : state === "locked" ? "lock" : null;
  const filled = state === "done" || state === "now" || state === "inProgress";
  return (
    <View style={styles.nodeWrap}>
      <PulseRing size={NODE} color={c.primary} active={state === "now" && !reduceMotion} />
      <View
        style={[
          styles.node,
          {
            backgroundColor: filled ? c.primary : c.bg,
            borderColor: filled ? c.primaryDark : c.line,
            borderStyle: state === "optional" ? "dashed" : "solid",
          },
        ]}
      >
        {icon ? (
          <Icon name={icon} size={18} />
        ) : (
          <Txt
            maxFontSizeMultiplier={FONT_SCALE.badge}
            style={styles.nodeText}
            color={filled ? c.onPrimary : c.muted}
          >
            {rank ?? "·"}
          </Txt>
        )}
      </View>
    </View>
  );
}

function StatusChip({ state, label }: { state: ModuleCardState; label: string }) {
  const c = useColors();
  const bg =
    state === "done"
      ? c.progress
      : state === "now"
        ? c.primary
        : state === "inProgress"
          ? c.xp
          : state === "locked"
            ? c.inverseBg
            : c.surface;
  const fg = state === "optional" ? c.muted : readableOn(bg);
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {state === "locked" && <Icon name="lock" size={13} />}
      <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.chipText} color={fg}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "stretch" },
  rail: { width: RAIL_WIDTH, alignItems: "center" },
  nodeWrap: { width: NODE, height: NODE, alignItems: "center", justifyContent: "center", marginVertical: space.xs },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeText: { fontFamily: fonts.black, fontSize: 13 },
  card: {
    flex: 1,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: radius.lg,
    marginBottom: space.md,
    overflow: "hidden",
  },
  main: { padding: space.md, gap: space.sm },
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1 },
  meta: { fontSize: 11 },
  optionalNote: { fontFamily: fonts.bold },
  progressRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  count: { minWidth: 64, textAlign: "right" },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dim: { opacity: 0.35 },
  chip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 2,
  },
  chipText: { fontFamily: fonts.extrabold, fontSize: 11 },
  objectives: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md, paddingBottom: space.xs, gap: space.sm },
  objHead: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: HIT },
  objTitle: { flex: 1, fontFamily: fonts.bold },
  objective: { flexDirection: "row", alignItems: "flex-start", gap: space.sm, paddingBottom: space.xs },
  check: { marginTop: 1 },
});

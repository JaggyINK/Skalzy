import { memo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition, ZoomIn } from "react-native-reanimated";

import { ModuleArt } from "../../components/ModuleArt";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { Module } from "../../types/content";
import { withAlpha } from "./pathGeometry";

interface ModuleHeroProps {
  module: Module;
  completion: number;
  doneCount: number;
  totalCount: number;
  reduceMotion: boolean;
}

const ART_SIZE = 108;
const OBJECTIVES_PREVIEW = 2;
const LAYOUT = LinearTransition.springify().damping(18).stiffness(180);

/** En-tête éditorial du module : illustration, titre, progression et objectifs repliables. */
export const ModuleHero = memo(function ModuleHero({ module, completion, doneCount, totalCount, reduceMotion }: ModuleHeroProps) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const objectives = open ? module.objectives : module.objectives.slice(0, OBJECTIVES_PREVIEW);
  const hidden = module.objectives.length - OBJECTIVES_PREVIEW;
  const layout = reduceMotion ? undefined : LAYOUT;

  return (
    <View style={styles.root}>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
        <View pointerEvents="none" style={[styles.glow, { backgroundColor: withAlpha(c.primary, 0.14) }]} />
        <View style={styles.top}>
          <View style={styles.text}>
            <Txt variant="label" color={c.accent}>
              Module {module.order} · {module.lessons.length} leçons
            </Txt>
            <Txt variant="title" accessibilityRole="header">
              {module.title}
            </Txt>
          </View>
          <Animated.View entering={reduceMotion ? undefined : ZoomIn.springify().damping(14)} style={styles.art}>
            <ModuleArt module={module} size={ART_SIZE} />
          </Animated.View>
        </View>
        <Txt variant="body" muted>
          {module.description}
        </Txt>
        <View style={styles.progressRow}>
          <ProgressBar value={completion} height={12} accessibilityLabel="Progression du module" />
          <Txt variant="caption" maxFontSizeMultiplier={FONT_SCALE.compact} style={styles.count}>
            {doneCount}/{totalCount}
          </Txt>
        </View>
      </View>

      <Animated.View layout={layout} style={[styles.objectives, { borderColor: c.line, backgroundColor: c.bg }]}>
        <Pressable
          onPress={() => setOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`Tu sauras, ${module.objectives.length} objectifs`}
          accessibilityHint={open ? "Replie la liste" : "Affiche tous les objectifs"}
          style={styles.objHead}
          hitSlop={8}
        >
          <Txt variant="heading" style={styles.flex}>
            🎯 Tu sauras…
          </Txt>
          {hidden > 0 && (
            <View style={[styles.chip, { backgroundColor: c.tint }]}>
              <Txt variant="caption" color={c.accent} style={styles.chipText} maxFontSizeMultiplier={FONT_SCALE.compact}>
                {open ? "Replier" : `+${hidden}`} {open ? "▲" : "▼"}
              </Txt>
            </View>
          )}
        </Pressable>
        {objectives.map((objective, i) => (
          <Animated.View
            key={objective}
            layout={layout}
            entering={reduceMotion || i < OBJECTIVES_PREVIEW ? undefined : FadeInDown.delay((i - OBJECTIVES_PREVIEW) * 40)}
            style={styles.objective}
          >
            <View style={[styles.check, { backgroundColor: c.tint }]}>
              <Txt color={c.accent} style={styles.checkText} maxFontSizeMultiplier={1}>
                ✓
              </Txt>
            </View>
            <Txt variant="caption" style={styles.flex}>
              {objective}
            </Txt>
          </Animated.View>
        ))}
        {!open && hidden > 0 && (
          <Animated.View entering={reduceMotion ? undefined : FadeIn}>
            <Txt variant="caption" muted>
              …et {hidden} autre{hidden > 1 ? "s" : ""}
            </Txt>
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: space.md },
  card: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg, gap: space.md, overflow: "hidden" },
  glow: { position: "absolute", width: 220, height: 220, borderRadius: 110, top: -70, right: -60 },
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  text: { flex: 1, gap: space.xs },
  art: { marginVertical: -space.sm, marginRight: -space.xs },
  progressRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  count: { fontFamily: fonts.extrabold, minWidth: 36, textAlign: "right" },
  objectives: { borderWidth: 2, borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  objHead: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 32 },
  chip: { borderRadius: radius.pill, paddingHorizontal: space.sm + 2, paddingVertical: 3 },
  chipText: { fontFamily: fonts.extrabold },
  objective: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  check: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", marginTop: -1 },
  checkText: { fontFamily: fonts.black, fontSize: 12, lineHeight: 15 },
  flex: { flex: 1 },
});

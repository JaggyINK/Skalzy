import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Button } from "../../components/Button";
import { ModuleArt } from "../../components/ModuleArt";
import { ProgressBar } from "../../components/ProgressBar";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { estimatedMinutes, formatDuration } from "../../lib/levelPath";
import { FONT_SCALE, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { withAlpha } from "../module/pathGeometry";
import type { ModuleRow } from "./useModulesPath";

interface RecommendedCardProps {
  row: ModuleRow;
  reduceMotion: boolean;
  /** Commencer / continuer : même logique que l'accueil (vies, place gratuite ou paywall). */
  onStart: () => void;
}

/** Grande carte « Recommandé pour toi » en tête de l'onglet Modules : Puffy, illustration qui flotte, bouton. */
export function RecommendedCard({ row, reduceMotion, onStart }: RecommendedCardProps) {
  const c = useColors();
  const { module, lessonsDone: done, completion, state } = row;
  const started = state === "inProgress" || done > 0;
  const locked = state === "locked";
  const lessons = module.lessons.length;
  const tilt = useSharedValue(0);

  // L'illustration oscille doucement (désactivé avec « Réduire les animations »).
  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(tilt);
      tilt.value = 0;
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    tilt.value = withRepeat(withSequence(withTiming(1, { duration: 1800, easing: ease }), withTiming(-1, { duration: 1800, easing: ease })), -1, true);
    return () => cancelAnimation(tilt);
  }, [reduceMotion, tilt]);
  const artAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: tilt.value * -5 }, { rotate: `${tilt.value * 4}deg` }],
  }));

  return (
    <View style={[styles.card, { backgroundColor: c.tint, borderColor: c.primary, borderBottomColor: c.primaryDark }]}>
      <View pointerEvents="none" style={[styles.glow, { backgroundColor: withAlpha(c.primary, 0.18) }]} />
      <View style={styles.top}>
        <View style={styles.text}>
          <Txt variant="label" color={c.accent}>
            Recommandé pour toi
          </Txt>
          <Txt variant="title" numberOfLines={3} accessibilityRole="header">
            {module.title}
          </Txt>
          <Txt variant="caption" muted maxFontSizeMultiplier={FONT_SCALE.compact}>
            Module {module.order} · {lessons} leçons · {formatDuration(estimatedMinutes(lessons))}
          </Txt>
        </View>
        <Animated.View style={artAnim}>
          <ModuleArt module={module} size={104} dimmed={locked} />
        </Animated.View>
      </View>

      <Txt variant="body" muted numberOfLines={3}>
        {module.description}
      </Txt>

      {started && (
        <View style={styles.progressRow}>
          <ProgressBar value={completion} height={10} accessibilityLabel="Progression du module" />
          <Txt variant="caption" muted maxFontSizeMultiplier={FONT_SCALE.compact}>
            {done}/{lessons}
          </Txt>
        </View>
      )}

      <View style={styles.bottom}>
        <Puffy size={64} pose={started ? "bravo" : "base"} />
        <View style={styles.flex}>
          <Button
            label={locked ? "Débloquer avec Pro" : started ? "Continuer" : "Commencer"}
            onPress={onStart}
            accessibilityHint={
              locked ? "Ouvre les offres Skalzy Pro" : started ? "Reprend la prochaine leçon" : "Lance la première leçon du module"
            }
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderBottomWidth: 5, borderRadius: radius.lg, padding: space.lg, gap: space.md, overflow: "hidden" },
  glow: { position: "absolute", width: 240, height: 240, borderRadius: 120, top: -90, right: -70 },
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  text: { flex: 1, gap: 2 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  bottom: { flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1 },
});

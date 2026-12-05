import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOut, ZoomIn } from "react-native-reanimated";

import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { ProgressBar } from "../../components/ProgressBar";
import { Puffy } from "../../components/Puffy";
import { TOTAL_LESSONS, useEvolutionStage, useLessonsDone } from "../../hooks/useEvolution";
import { EVOLUTIONS } from "../../lib/puffy/evolution";
import { Txt } from "../../components/Txt";
import { FEED_COST } from "../../lib/puffy/care";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { AquariumScene } from "./AquariumScene";
import { HungerChip } from "./HungerChip";
import { usePuffyCompanion } from "./usePuffyCompanion";

/** Puffy dans son aquarium (Profil) : touche le bac pour l'ouvrir en grand ; repas et jeu en dessous. */
export function PuffyHabitat({ title }: { title: string }) {
  const c = useColors();
  const p = usePuffyCompanion();

  return (
    <View style={styles.root}>
      <Pressable
        onPress={() => router.push("/aquarium")}
        accessibilityRole="button"
        accessibilityLabel="Aquarium de Puffy"
        accessibilityHint="Ouvre l'aquarium en grand"
        style={({ pressed }) => [styles.tank, { backgroundColor: c.tint, borderColor: c.line }, pressed && styles.pressed]}
      >
        <AquariumScene>
          <View style={styles.center} pointerEvents="none">
            <Puffy size={130} pose={p.pose} reactKey={p.react} />
          </View>
        </AquariumScene>
        <HungerChip hunger={p.hunger} style={styles.chip} />
        <View style={[styles.expand, { backgroundColor: c.bg }]} pointerEvents="none">
          <Icon name="search" size={16} />
        </View>
      </Pressable>

      <Txt variant="title" accessibilityRole="header" center numberOfLines={2}>
        {title}
      </Txt>
      <EvolutionProgress />
      <Animated.View key={p.line} entering={ZoomIn.springify().damping(14)} exiting={FadeOut}>
        <Txt variant="caption" muted center accessibilityLiveRegion="polite">
          {p.line}
        </Txt>
      </Animated.View>

      <CompanionActions companion={p} />
    </View>
  );
}

/** Forme actuelle de Puffy et avancée vers la suivante (leçons terminées dans tout le programme). */
function EvolutionProgress() {
  const c = useColors();
  const stage = useEvolutionStage();
  const done = useLessonsDone();
  const current = EVOLUTIONS[stage];
  // Calculé depuis la forme affichée (et non depuis les leçons seules) : cohérent avec l'aperçu des outils de test.
  const nextForm = EVOLUTIONS[stage + 1];
  const next = nextForm ? { evolution: nextForm, lessonsLeft: Math.max(0, Math.ceil(nextForm.threshold * TOTAL_LESSONS) - done) } : null;
  if (!next) {
    return (
      <Txt variant="label" color={c.accent} center>
        {`${current.name} · forme ultime atteinte`}
      </Txt>
    );
  }
  const from = current.threshold * TOTAL_LESSONS;
  const to = next.evolution.threshold * TOTAL_LESSONS;
  const ratio = Math.max(0, Math.min(1, (done - from) / Math.max(1, to - from)));
  return (
    <View style={styles.evolution} accessible accessibilityLabel={`${current.name}. Encore ${next.lessonsLeft} leçons pour évoluer en ${next.evolution.name}.`}>
      <View style={styles.evolutionHead}>
        <Txt variant="label" color={c.accent}>
          {current.name}
        </Txt>
        <Txt variant="caption" muted>
          {`${next.lessonsLeft} leçon${next.lessonsLeft > 1 ? "s" : ""} avant ${next.evolution.name}`}
        </Txt>
      </View>
      <ProgressBar value={ratio} height={8} accessibilityLabel="Avancée vers la prochaine forme" />
    </View>
  );
}

/** Boutons « Nourrir » et « Jouer » (Profil et aquarium plein écran). */
export function CompanionActions({ companion: p }: { companion: ReturnType<typeof usePuffyCompanion> }) {
  return (
    <>
      <View style={styles.actions}>
        <Button
          label={p.fedToday ? "Déjà nourri" : p.freeMeal ? "Nourrir (offert)" : `Nourrir · ${FEED_COST}`}
          icon={p.fedToday ? "check" : p.freeMeal ? "star" : "gem"}
          variant={p.fedToday ? "secondary" : "primary"}
          disabled={p.fedToday || p.feeding}
          onPress={() => void p.feed()}
          accessibilityLabel={p.fedToday ? "Puffy a déjà mangé aujourd'hui" : p.freeMeal ? "Nourrir Puffy, repas offert avec Pro" : `Nourrir Puffy pour ${FEED_COST} gemmes`}
          style={styles.flex}
        />
        <Button label="Jouer" icon="controller" variant="secondary" onPress={p.play} accessibilityHint="Puffy fait un tour" style={styles.flex} />
      </View>
      {!p.isPro && p.hunger !== "full" && (
        <View style={styles.hint}>
          <Icon name="lightbulb" size={18} />
          <Txt variant="caption" muted style={styles.flex}>
            Un repas par jour suffit. Avec Skalzy Pro, il peut être offert chaque jour (Réglages).
          </Txt>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  tank: { height: 230, borderRadius: radius.lg, borderWidth: 2, overflow: "hidden" },
  pressed: { opacity: 0.9 },
  center: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  chip: { position: "absolute", top: space.sm, left: space.sm },
  expand: { position: "absolute", top: space.sm, right: space.sm, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", gap: space.sm },
  flex: { flex: 1 },
  hint: { flexDirection: "row", alignItems: "center", gap: space.xs },
  evolution: { gap: 4 },
  evolutionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space.sm },
});

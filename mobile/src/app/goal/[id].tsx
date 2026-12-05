import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Icon, IconText } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { ModuleArt } from "../../components/ModuleArt";
import { ProgressBar } from "../../components/ProgressBar";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { useOpenGoalLesson } from "../../features/goals/useOpenGoalLesson";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { freeSlotsLeft, FREE_MODULE_LIMIT, type ModuleAccess } from "../../lib/freemium";
import { getGoal, goalLessons, goalModuleIds, goalProgress, type ResolvedGoalLesson } from "../../lib/goals";
import { useProgress } from "../../store/progressStore";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { goBack } from "../../features/navigation/goBack";

type RowState = "done" | "todo" | "locked";

/** Écran d'objectif : en-tête éditorial et leçons ordonnées venant de plusieurs modules. */
export default function GoalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goal = getGoal(id);
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const completedLessons = useProgress((s) => s.completedLessons);
  const { open, accessOf, startedModules } = useOpenGoalLesson();

  const items = useMemo(() => (goal ? goalLessons(goal) : []), [goal]);
  const progress = useMemo(() => (goal ? goalProgress(goal, completedLessons) : undefined), [goal, completedLessons]);
  const moduleIds = useMemo(() => (goal ? goalModuleIds(goal) : []), [goal]);

  if (!goal || !progress) {
    return (
      <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
        <View style={styles.nav}>
          <IconButton symbol="chevron.left" onPress={() => goBack()} accessibilityLabel="Retour" />
        </View>
        <Txt center>Objectif introuvable.</Txt>
      </View>
    );
  }

  const accent = c[goal.accent];
  const { done, total, nextIndex } = progress;
  const finished = nextIndex === undefined;
  const newModules = moduleIds.filter((m) => accessOf(m) === "free_slot").length;
  const lockedModules = moduleIds.filter((m) => accessOf(m) === "paywall").length;
  const slots = freeSlotsLeft(startedModules);
  const enter = (i: number) => (reduceMotion ? undefined : FadeInDown.delay(120 + Math.min(i, 10) * 50).springify().damping(17));

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.nav, { paddingTop: insets.top }]}>
        <IconButton symbol="chevron.left" onPress={() => goBack()} accessibilityLabel="Retour" />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <Animated.View entering={reduceMotion ? undefined : FadeInDown.springify().damping(16)} style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={[styles.heroDisc, { backgroundColor: `${accent}26`, borderColor: `${accent}55` }]}>
              <Icon name={goal.icon} size={76} />
            </View>
            <Puffy size={92} pose={finished ? "fete" : done > 0 ? "bravo" : "base"} style={styles.puffy} />
          </View>
          <Txt variant="label" color={c.accent} maxFontSizeMultiplier={FONT_SCALE.compact}>
            Objectif · {total} leçons · {moduleIds.length} modules
          </Txt>
          <Txt variant="title" accessibilityRole="header">
            {goal.title}
          </Txt>
          <Txt variant="body" muted>
            {goal.intro}
          </Txt>
          <View style={[styles.progressCard, { backgroundColor: c.surface, borderColor: c.line }]}>
            <View style={styles.progressHead}>
              <Txt variant="bodyBold">{finished ? "Objectif atteint, bravo !" : "Ta progression"}</Txt>
              <Txt variant="caption" muted maxFontSizeMultiplier={FONT_SCALE.compact}>
                {done}/{total} leçons
              </Txt>
            </View>
            <View style={styles.bar}>
              <ProgressBar
                value={total ? done / total : 0}
                height={12}
                color={accent}
                accessibilityLabel={`${done} leçon${done > 1 ? "s" : ""} sur ${total} faite${done > 1 ? "s" : ""}`}
              />
            </View>
          </View>
        </Animated.View>

        {lockedModules > 0 && (
          <Animated.View entering={enter(0)} style={[styles.notice, { backgroundColor: c.tint, borderColor: c.primary }]}>
            <IconText icon="lock" iconSize={22} variant="bodyBold">
              {lockedModules} module{lockedModules > 1 ? "s" : ""} réservé{lockedModules > 1 ? "s" : ""} à Skalzy Pro
            </IconText>
            <Txt variant="caption" muted>
              Tu as déjà choisi tes {FREE_MODULE_LIMIT} modules gratuits. Les leçons avec un cadenas se débloquent avec Pro.
            </Txt>
            <Button label="Débloquer avec Pro" onPress={() => router.push({ pathname: "/paywall", params: { reason: "modules" } })} />
          </Animated.View>
        )}
        {lockedModules === 0 && newModules > 0 && (
          <Animated.View entering={enter(0)} style={[styles.notice, { backgroundColor: c.surface, borderColor: c.line }]}>
            <IconText icon="gift" iconSize={22} gap={space.sm} variant="caption" muted>
              {`Une leçon d'un module pas encore démarré utilise 1 de tes ${FREE_MODULE_LIMIT} modules gratuits (${slots} restant${slots > 1 ? "s" : ""}).`}
            </IconText>
          </Animated.View>
        )}

        <View style={styles.list}>
          <Txt variant="heading" accessibilityRole="header">
            Les leçons
          </Txt>
          {items.map((item, i) => {
            const access = accessOf(item.module.id);
            const state: RowState =
              item.lesson.id in completedLessons ? "done" : access === "paywall" ? "locked" : "todo";
            return (
              <Animated.View key={item.lesson.id} entering={enter(i + 1)}>
                <LessonRow
                  item={item}
                  number={i + 1}
                  state={state}
                  access={access}
                  isNext={i === nextIndex}
                  started={done > 0}
                  accent={accent}
                  onOpen={() => open(item.module.id, item.lesson.id)}
                />
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

interface LessonRowProps {
  item: ResolvedGoalLesson;
  number: number;
  state: RowState;
  access: ModuleAccess;
  isNext: boolean;
  started: boolean;
  accent: string;
  onOpen: () => void;
}

const STATE_LABEL: Record<RowState, string> = {
  done: "faite",
  todo: "à faire",
  locked: "verrouillée, réservée à Skalzy Pro",
};

function LessonRow({ item, number, state, access, isNext, started, accent, onOpen }: LessonRowProps) {
  const c = useColors();
  const { module, lesson } = item;
  const highlighted = isNext && state !== "done";
  const freeSlot = access === "free_slot" && state === "todo";
  return (
    <View style={[styles.row, { borderColor: highlighted ? accent : c.line, backgroundColor: highlighted ? c.surface : c.bg }]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Leçon ${number} : ${lesson.title}. Module ${module.title}. ${STATE_LABEL[state]}.`}
        accessibilityHint={state === "locked" ? "Ouvre l'offre Skalzy Pro" : "Ouvre la leçon"}
        style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
      >
        <View
          style={[
            styles.num,
            state === "done"
              ? { backgroundColor: accent, borderColor: accent }
              : { backgroundColor: c.bg, borderColor: state === "locked" ? c.line : accent },
          ]}
        >
          {state === "done" ? (
            <Icon name="check" size={22} />
          ) : state === "locked" ? (
            <Icon name="lock" size={20} />
          ) : (
            <Txt variant="bodyBold" maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.numText}>
              {number}
            </Txt>
          )}
        </View>
        <View style={styles.rowText}>
          <Txt variant="bodyBold" muted={state === "locked"}>
            {lesson.title}
          </Txt>
          <View style={styles.moduleLine}>
            <ModuleArt module={module} size={24} dimmed={state === "locked"} />
            <Txt variant="caption" muted style={styles.shrink} numberOfLines={2}>
              {module.title}
            </Txt>
          </View>
          {state === "locked" ? (
            <Txt variant="caption" color={c.accent} style={styles.bold}>
              Skalzy Pro
            </Txt>
          ) : freeSlot ? (
            <IconText icon="gift" iconSize={16} variant="caption" muted>
              Nouveau module
            </IconText>
          ) : null}
        </View>
        {!highlighted && <SymbolView name="chevron.right" tintColor={c.muted} size={14} type="monochrome" />}
      </Pressable>
      {highlighted && (
        <View style={styles.cta}>
          {state === "locked" ? (
            <Button label="Débloquer avec Pro" icon="lock" onPress={onOpen} />
          ) : (
            <Button
              label={started ? "Continuer" : "Commencer"}
              accessibilityLabel={`${started ? "Continuer" : "Commencer"} avec la leçon ${number} : ${lesson.title}`}
              onPress={onOpen}
            />
          )}
        </View>
      )}
    </View>
  );
}

const NUM = 40;

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { paddingHorizontal: space.sm },
  scroll: { paddingHorizontal: space.lg, gap: space.xl },
  hero: { gap: space.sm },
  heroTop: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: space.xs },
  heroDisc: { width: 112, height: 112, borderRadius: 56, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  puffy: { marginRight: -space.xs },
  progressCard: { borderWidth: 2, borderRadius: radius.lg, padding: space.md, gap: space.sm, marginTop: space.sm },
  progressHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.sm, flexWrap: "wrap" },
  bar: { flexDirection: "row" },
  notice: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg, gap: space.sm },
  list: { gap: space.sm },
  row: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  rowMain: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, minHeight: 72 },
  pressed: { opacity: 0.6 },
  num: { width: NUM, height: NUM, borderRadius: NUM / 2, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  numText: { fontFamily: fonts.black },
  rowText: { flex: 1, gap: 4 },
  moduleLine: { flexDirection: "row", alignItems: "center", gap: space.xs + 2 },
  shrink: { flexShrink: 1 },
  bold: { fontFamily: fonts.extrabold },
  cta: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm },
});

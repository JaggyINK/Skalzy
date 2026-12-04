import { memo, useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Txt } from "../components/Txt";
import { ScreenNav } from "../features/motivation/ScreenNav";
import { StreakCalendar } from "../features/motivation/StreakCalendar";
import { MODULE_TOTAL, useLearningOverview } from "../features/motivation/useMotivationData";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { type DayXp, formatStudyTime } from "../lib/motivation/stats";
import { fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { IconText, type IconName } from "../components/Icon";

const CHART_HEIGHT = 120;

/** Statistiques : XP de la semaine, calendrier de série, précision, temps d'apprentissage, modules. */
export default function Stats() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const o = useLearningOverview();
  const max = Math.max(10, ...o.week.map((d) => d.xp));
  const monthTitle = o.date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <ScreenNav title="Statistiques" />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={styles.tiles}>
          <Tile icon="target" label="Précision" value={o.accuracy === null ? "–" : `${o.accuracy} %`} hint="bonnes réponses du 1er coup" />
          <Tile icon="stopwatch" label="Temps d'étude" value={formatStudyTime(o.studyMs)} hint="estimé" />
          <Tile icon="blocks" label="Modules" value={`${o.modulesDone}/${MODULE_TOTAL}`} hint="terminés (quiz réussi)" />
          <Tile icon="flame" label="Meilleure série" value={`${o.bestStreak} j`} hint="ton record" />
        </View>

        <View style={[styles.box, { borderColor: c.line }]}>
          <View style={styles.boxHead}>
            <Txt variant="heading" accessibilityRole="header">
              XP des 7 derniers jours
            </Txt>
            <IconText icon="bolt" iconSize={20} gap={4} variant="label" color={c.xp}>
              {o.weekTotal}
            </IconText>
          </View>
          <View style={styles.chart} accessibilityRole="image" accessibilityLabel={o.week.map((d) => `${d.label} ${d.xp} XP`).join(", ")}>
            {o.week.map((day, i) => (
              <Bar key={day.day} day={day} max={max} index={i} />
            ))}
          </View>
        </View>

        <View style={[styles.box, { borderColor: c.line }]}>
          <Txt variant="heading" accessibilityRole="header" style={styles.capitalize}>
            Série · {monthTitle}
          </Txt>
          <StreakCalendar weeks={o.calendar} />
        </View>
      </ScrollView>
    </View>
  );
}

const Bar = memo(function Bar({ day, max, index }: { day: DayXp; max: number; index: number }) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const target = day.xp === 0 ? 4 : Math.max(8, (day.xp / max) * CHART_HEIGHT);
  const height = useSharedValue(reduceMotion ? target : 4);

  useEffect(() => {
    height.set(reduceMotion ? target : withDelay(60 * index, withTiming(target, { duration: 500, easing: Easing.out(Easing.cubic) })));
  }, [target, reduceMotion, index, height]);

  const style = useAnimatedStyle(() => ({ height: height.get() }));

  return (
    <View style={styles.barCol}>
      <Txt variant="caption" style={styles.barValue} color={day.xp > 0 ? c.ink : c.muted}>
        {day.xp}
      </Txt>
      <View style={styles.barTrack}>
        <Animated.View style={[styles.bar, { backgroundColor: day.isToday ? c.xp : day.xp > 0 ? c.progress : c.line }, style]} />
      </View>
      <Txt variant="caption" style={[styles.barLabel, day.isToday && { color: c.ink, fontFamily: fonts.black }]} muted={!day.isToday}>
        {day.label}
      </Txt>
    </View>
  );
});

function Tile({ icon, label, value, hint }: { icon: IconName; label: string; value: string; hint: string }) {
  const c = useColors();
  return (
    <View style={styles.tileCell}>
      <View style={[styles.tile, { borderColor: c.line }]} accessible accessibilityLabel={`${label} : ${value}, ${hint}`}>
        <IconText icon={icon} iconSize={26} style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </IconText>
        <Txt variant="bodyBold">{label}</Txt>
        <Txt variant="caption" muted numberOfLines={1}>
          {hint}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.lg },
  tiles: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  tileCell: { width: "50%", padding: 6 },
  tile: { borderWidth: 2, borderRadius: radius.md, padding: space.md, gap: 2 },
  tileValue: { fontFamily: fonts.black, fontSize: 22, lineHeight: 28 },
  box: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  boxHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chart: { flexDirection: "row", alignItems: "flex-end", gap: space.sm, marginTop: space.sm },
  barCol: { flex: 1, alignItems: "center", gap: 4 },
  barValue: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16 },
  barTrack: { height: CHART_HEIGHT, width: "100%", justifyContent: "flex-end", alignItems: "center" },
  bar: { width: "78%", borderRadius: 8 },
  barLabel: { fontFamily: fonts.bold },
  capitalize: { textTransform: "capitalize" },
});

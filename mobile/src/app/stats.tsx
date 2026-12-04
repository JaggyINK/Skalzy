import { memo, useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Txt } from "../components/Txt";
import { ScreenNav } from "../features/motivation/ScreenNav";
import { MODULE_TOTAL, useLearningOverview } from "../features/motivation/useMotivationData";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { type CalendarCell, type DayXp, formatStudyTime } from "../lib/motivation/stats";
import { readableOn } from "../theme/contrast";
import { FONT_SCALE, fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { Icon, IconText, type IconName } from "../components/Icon";

const CHART_HEIGHT = 120;
const WEEK_HEADER = ["L", "M", "M", "J", "V", "S", "D"];
const WEEK_HEADER_A11Y = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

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
          <View style={styles.weekRow}>
            {WEEK_HEADER.map((d, i) => (
              <Txt key={i} variant="caption" muted center style={styles.weekCell} accessibilityLabel={WEEK_HEADER_A11Y[i]}>
                {d}
              </Txt>
            ))}
          </View>
          {o.calendar.map((week, i) => (
            <View key={i} style={styles.weekRow}>
              {week.map((cell, j) => (
                <DayCell key={cell.day ?? `e-${i}-${j}`} cell={cell} />
              ))}
            </View>
          ))}
          <View style={styles.legend}>
            <Legend color={c.streak} label="Leçon faite" />
            <Legend color={c.freeze} label="Gel / réparation" />
            <Legend color={c.line} label="Manqué" />
          </View>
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

const DayCell = memo(function DayCell({ cell }: { cell: CalendarCell }) {
  const c = useColors();
  if (!cell.day) return <View style={styles.weekCell} />;
  const fill =
    cell.status === "active" ? c.streak : cell.status === "protected" ? c.freeze : cell.status === "missed" ? c.surface : "transparent";
  const text = cell.status === "active" || cell.status === "protected" ? readableOn(fill) : cell.status === "future" || cell.status === "empty" ? c.line : c.ink;
  const status = {
    active: "leçon faite",
    protected: "protégé par un gel",
    missed: "manqué",
    today: "aujourd'hui, pas encore de leçon",
    future: "à venir",
    empty: "",
  }[cell.status];
  return (
    <View style={styles.weekCell} accessible accessibilityLabel={`${cell.date} : ${status}`}>
      <View
        style={[
          styles.day,
          { backgroundColor: fill },
          cell.status === "today" && { borderWidth: 2, borderColor: c.streak },
        ]}
      >
        {cell.status === "protected" ? (
          <Icon name="ice-cube" size={24} />
        ) : (
          <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.dayText} color={text}>
            {cell.date}
          </Txt>
        )}
      </View>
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

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Txt variant="caption" muted>
        {label}
      </Txt>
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
  weekRow: { flexDirection: "row" },
  weekCell: { flex: 1, alignItems: "center", paddingVertical: 3 },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  dayText: { fontFamily: fonts.extrabold, fontSize: 13, lineHeight: 17 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: space.md, marginTop: space.xs },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
});

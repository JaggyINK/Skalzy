import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { Icon } from "../../components/Icon";
import { Txt } from "../../components/Txt";
import type { CalendarCell } from "../../lib/motivation/stats";
import { readableOn } from "../../theme/contrast";
import { FONT_SCALE, fonts, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

const WEEK_HEADER = ["L", "M", "M", "J", "V", "S", "D"];
const WEEK_HEADER_A11Y = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

/** Calendrier du mois : jours validés, protégés par un gel, manqués, aujourd'hui (écran Stats, feuille Série). */
export const StreakCalendar = memo(function StreakCalendar({ weeks }: { weeks: CalendarCell[][] }) {
  const c = useColors();
  return (
    <View style={styles.root}>
      <View style={styles.weekRow}>
        {WEEK_HEADER.map((d, i) => (
          <Txt key={i} variant="caption" muted center style={styles.weekCell} accessibilityLabel={WEEK_HEADER_A11Y[i]}>
            {d}
          </Txt>
        ))}
      </View>
      {weeks.map((week, i) => (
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
      <View style={[styles.day, { backgroundColor: fill }, cell.status === "today" && { borderWidth: 2, borderColor: c.streak }]}>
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
  // Même rythme que dans l'écran Stats d'origine (rangées espacées de 8 pt).
  root: { gap: space.sm },
  weekRow: { flexDirection: "row" },
  weekCell: { flex: 1, alignItems: "center", paddingVertical: 3 },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  dayText: { fontFamily: fonts.extrabold, fontSize: 13, lineHeight: 17 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: space.md, marginTop: space.xs },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
});

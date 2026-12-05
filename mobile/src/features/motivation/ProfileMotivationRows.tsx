import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "../../components/Txt";
import { formatGems } from "../../lib/motivation/gems";
import { MAX_FREEZES } from "../../lib/motivation/shop";
import { accuracyPercent } from "../../lib/motivation/stats";
import { TROPHIES } from "../../lib/motivation/trophies";
import { useProgress } from "../../store/progressStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon, type IconName } from "../../components/Icon";

const TOTAL_TIERS = TROPHIES.reduce((n, t) => n + t.tiers.length, 0);

/** Profil : trophées, statistiques et boutique. */
export function ProfileMotivationRows() {
  const c = useColors();
  const tiers = useProgress((s) => TROPHIES.reduce((n, def) => n + Math.min(s.trophies[def.id]?.tier ?? 0, def.tiers.length), 0));
  const accuracy = useProgress((s) => accuracyPercent(s.learning));
  const gems = useProgress((s) => s.gems);
  const freezes = useProgress((s) => s.streakFreezes);

  const rows: { icon: IconName; title: string; detail: string; path: "/trophies" | "/stats" | "/shop" }[] = [
    { icon: "trophy", title: "Trophées", detail: `${tiers} / ${TOTAL_TIERS} paliers débloqués`, path: "/trophies" },
    {
      icon: "chart",
      title: "Statistiques",
      detail: accuracy === null ? "XP de la semaine, calendrier, précision" : `Précision ${accuracy} % · XP, calendrier`,
      path: "/stats",
    },
    { icon: "shop-bag", title: "Boutique", detail: `${formatGems(gems)} gemmes · ${freezes}/${MAX_FREEZES} gels · tenues de Puffy`, path: "/shop" },
  ];

  return (
    <View style={[styles.list, { borderColor: c.line }]}>
      {rows.map((row, i) => (
        <Pressable
          key={row.path}
          onPress={() => router.push(row.path)}
          accessibilityRole="button"
          accessibilityLabel={`${row.title}. ${row.detail}`}
          style={({ pressed }) => [
            styles.row,
            i > 0 && { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth },
            pressed && { backgroundColor: c.surface },
          ]}
        >
          <Icon name={row.icon} size={32} />
          <View style={styles.flex}>
            <Txt variant="bodyBold">{row.title}</Txt>
            <Txt variant="caption" muted numberOfLines={1}>
              {row.detail}
            </Txt>
          </View>
          <Txt variant="bodyBold" muted>
            ›
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, minHeight: 64 },
  flex: { flex: 1 },
});

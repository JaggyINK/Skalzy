import { memo, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProgressBar } from "../components/ProgressBar";
import { Txt } from "../components/Txt";
import { ScreenNav } from "../features/motivation/ScreenNav";
import { useTrophyMetrics } from "../features/motivation/useMotivationData";
import { TIER_COLORS, TIER_GEMS, TIER_MEDALS, TIER_NAMES, TROPHIES, type TrophyView, trophyViews } from "../lib/motivation/trophies";
import { useProgress } from "../store/progressStore";
import { FONT_SCALE, fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

/** Trophées à paliers : palier atteint, avancement vers le suivant, gemmes à gagner. */
export default function Trophies() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const unlocked = useProgress((s) => s.trophies);
  const metrics = useTrophyMetrics();
  const views = useMemo(() => trophyViews(unlocked, metrics), [unlocked, metrics]);
  const totalTiers = TROPHIES.reduce((n, t) => n + t.tiers.length, 0);
  const reached = views.reduce((n, v) => n + v.tier, 0);

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <ScreenNav title="Trophées" />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={[styles.summary, { backgroundColor: c.tint }]} accessible accessibilityLabel={`${reached} paliers débloqués sur ${totalTiers}`}>
          <Txt style={styles.summaryIcon}>🏆</Txt>
          <View style={styles.flex}>
            <Txt variant="title">
              {reached} / {totalTiers}
            </Txt>
            <Txt variant="caption" muted>
              paliers débloqués · chaque palier rapporte des gemmes
            </Txt>
          </View>
        </View>
        {views.map((view, i) => (
          <Animated.View key={view.def.id} entering={FadeInDown.delay(50 * i).duration(300)}>
            <TrophyCard view={view} />
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

const TrophyCard = memo(function TrophyCard({ view }: { view: TrophyView }) {
  const c = useColors();
  const { def, tier, value, next, ratio } = view;
  const tierIndex = tier - 1;
  const medalColor = tier > 0 ? TIER_COLORS[tierIndex] : c.line;
  const nextGems = next !== null ? TIER_GEMS[tier] : null;
  const label =
    `${def.title}. ${tier > 0 ? `Palier ${TIER_NAMES[tierIndex]}` : "Pas encore débloqué"}. ` +
    (next !== null ? `Prochain palier : ${def.describe(next)}, ${value} sur ${next}.` : "Tous les paliers sont débloqués.");

  return (
    <View style={[styles.card, { borderColor: tier > 0 ? medalColor : c.line }]} accessible accessibilityLabel={label}>
      <View style={[styles.medal, { backgroundColor: tier > 0 ? medalColor : c.surface }]}>
        <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={[styles.medalIcon, tier === 0 && styles.locked]}>{def.icon}</Txt>
        {tier > 0 && (
          <View style={[styles.medalBadge, { backgroundColor: c.bg, borderColor: medalColor }]}>
            <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.medalBadgeText}>{TIER_MEDALS[tierIndex]}</Txt>
          </View>
        )}
      </View>
      <View style={styles.flex}>
        <View style={styles.titleRow}>
          <Txt variant="bodyBold" style={styles.flex} numberOfLines={1}>
            {def.title}
          </Txt>
          <Txt variant="label" color={tier > 0 ? medalColor : c.muted}>
            {tier > 0 ? TIER_NAMES[tierIndex] : "À débloquer"}
          </Txt>
        </View>
        <Txt variant="caption" muted numberOfLines={1}>
          {next !== null ? `Prochain : ${def.describe(next)}` : `${def.describe(def.tiers[def.tiers.length - 1])} ✓`}
        </Txt>
        <View style={styles.progressRow}>
          <ProgressBar value={ratio} height={10} color={next === null ? medalColor : c.xp} style={styles.flex} />
          <Txt maxFontSizeMultiplier={FONT_SCALE.badge} variant="caption" muted style={styles.count}>
            {next !== null ? `${Math.min(value, next).toLocaleString("fr-FR")}/${next.toLocaleString("fr-FR")}` : "Max"}
          </Txt>
        </View>
        <View style={styles.tiers}>
          {def.tiers.map((threshold, i) => (
            <View
              key={threshold}
              style={[styles.tierDot, { backgroundColor: i < tier ? TIER_COLORS[i] : c.surface, borderColor: i < tier ? TIER_COLORS[i] : c.line }]}
            />
          ))}
          {nextGems !== null && (
            <Txt variant="caption" color={c.gem} style={styles.nextGems}>
              +{nextGems} 💎
            </Txt>
          )}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
  summary: { flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.lg, padding: space.lg },
  summaryIcon: { fontSize: 40, lineHeight: 48 },
  card: { flexDirection: "row", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md, alignItems: "center" },
  medal: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" },
  medalIcon: { fontSize: 30, lineHeight: 38 },
  locked: { opacity: 0.35 },
  medalBadge: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  medalBadgeText: { fontSize: 13, lineHeight: 17 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  progressRow: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: 6 },
  count: { minWidth: 64, textAlign: "right", fontFamily: fonts.bold },
  tiers: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  tierDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  nextGems: { marginLeft: "auto", fontFamily: fonts.extrabold },
  flex: { flex: 1 },
});

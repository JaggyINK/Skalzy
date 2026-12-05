import { memo, useCallback, useEffect, useMemo } from "react";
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
import { Icon, IconText } from "../components/Icon";
import * as Haptics from "expo-haptics";
import { IconButton } from "../components/IconButton";
import { showToast } from "../components/Toast";
import { SOCIAL_ERROR_TEXT, socialApi } from "../services/social";
import { useAccount } from "../store/accountStore";
import { usePuffy } from "../store/puffyStore";

/** Trophées à paliers : palier atteint, avancement vers le suivant, gemmes à gagner. */
export default function Trophies() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const unlocked = useProgress((s) => s.trophies);
  const metrics = useTrophyMetrics();
  const views = useMemo(() => trophyViews(unlocked, metrics), [unlocked, metrics]);
  const totalTiers = TROPHIES.reduce((n, t) => n + t.tiers.length, 0);
  const reached = views.reduce((n, v) => n + v.tier, 0);
  const userId = useAccount((s) => s.userId);
  const signedIn = userId !== null;
  const showcase = usePuffy((s) => s.showcase);

  // La vitrine enregistrée sur le compte fait foi (autre appareil, réinstallation).
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void socialApi.getPlayerCard(userId).then((result) => {
      if (alive && result.ok && result.data !== "missing") usePuffy.getState().setShowcase(result.data.showcase.map((t) => t.id));
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  // Vitrine du profil public : 3 trophées au plus, enregistrés sur le compte.
  const togglePin = useCallback(
    (id: string) => {
      const next = showcase.includes(id) ? showcase.filter((x) => x !== id) : [...showcase, id];
      if (next.length > 3) return showToast("Ta vitrine contient déjà 3 trophées : retires-en un d'abord.", "error");
      void Haptics.selectionAsync();
      usePuffy.getState().setShowcase(next);
      void socialApi.setShowcase(next).then((result) => {
        if (result.ok && result.data === "ok") return;
        // Refus ou coupure : on revient à la vitrine précédente (l'app et le profil public restent d'accord).
        usePuffy.getState().setShowcase(showcase);
        showToast(result.ok ? "Ce trophée n'est pas encore enregistré sur ton compte. Réessaie dans un instant." : SOCIAL_ERROR_TEXT[result.error], "error");
      });
    },
    [showcase],
  );

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <ScreenNav title="Trophées" />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={[styles.summary, { backgroundColor: c.tint }]} accessible accessibilityLabel={`${reached} paliers débloqués sur ${totalTiers}`}>
          <Icon name="trophy" size={48} />
          <View style={styles.flex}>
            <Txt variant="title">
              {reached} / {totalTiers}
            </Txt>
            <Txt variant="caption" muted>
              paliers débloqués · chaque palier rapporte des gemmes
            </Txt>
          </View>
        </View>
        {signedIn && (
          <Txt variant="caption" muted>
            {`Touche ★ sur un trophée débloqué pour l'afficher sur ton profil public (${showcase.length}/3).`}
          </Txt>
        )}
        {views.map((view, i) => (
          <Animated.View key={view.def.id} entering={FadeInDown.delay(Math.min(i, 12) * 50).duration(300)}>
            <TrophyCard view={view} pinned={showcase.includes(view.def.id)} onTogglePin={signedIn && view.tier > 0 ? () => togglePin(view.def.id) : undefined} />
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

const TrophyCard = memo(function TrophyCard({ view, pinned, onTogglePin }: { view: TrophyView; pinned: boolean; onTogglePin?: () => void }) {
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
        <Icon name={def.icon} size={38} style={tier === 0 ? styles.locked : undefined} />
        {tier > 0 && (
          <View style={[styles.medalBadge, { backgroundColor: c.bg, borderColor: medalColor }]}>
            <Icon name={TIER_MEDALS[tierIndex] ?? "star"} size={18} />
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
          {onTogglePin && (
            <IconButton
              symbol={pinned ? "star.fill" : "star"}
              size={20}
              color={pinned ? c.xp : c.muted}
              onPress={onTogglePin}
              accessibilityLabel={pinned ? `Retirer ${def.title} de la vitrine` : `Mettre ${def.title} en vitrine`}
            />
          )}
        </View>
        <Txt variant="caption" muted numberOfLines={1}>
          {next !== null ? `Prochain : ${def.describe(next)}` : def.describe(def.tiers[def.tiers.length - 1])}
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
            <IconText icon="gem" iconSize={16} gap={3} trailing variant="caption" color={c.gem} style={styles.gemsText} containerStyle={styles.nextGems}>
              +{nextGems}
            </IconText>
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
  card: { flexDirection: "row", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md, alignItems: "center" },
  medal: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" },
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
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  progressRow: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: 6 },
  count: { minWidth: 64, textAlign: "right", fontFamily: fonts.bold },
  tiers: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  tierDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  nextGems: { marginLeft: "auto" },
  gemsText: { fontFamily: fonts.extrabold },
  flex: { flex: 1 },
});

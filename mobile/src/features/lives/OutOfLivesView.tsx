import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Pressable3D } from "../../components/Pressable3D";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { formatCountdown, formatDuration, REVIEW_PASS_CORRECT, REVIEW_SIZE } from "../../lib/gamification";
import type { Consumable, ConsumableId, Plan } from "../../services/purchases";
import { readableOn } from "../../theme/contrast";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { SHINE_SOFT } from "../../theme/themes";
import { useColors } from "../../theme/useTheme";
import { LegalLinks } from "../legal/LegalLinks";
import { useConsumables, usePlans } from "../purchases/useCatalog";
import { PackCheckoutSheet } from "./PackCheckoutSheet";
import { useBuyConsumable, useLives, useReviewAvailability } from "./useLives";
import { Icon, IconText } from "../../components/Icon";

/** Captures en dev : ouvre directement la feuille d'achat d'un pack (ex. « hearts5 »). */
const DEV_CHECKOUT = __DEV__ ? process.env.EXPO_PUBLIC_DEV_CHECKOUT : undefined;

interface OutOfLivesViewProps {
  /** « Attendre » : par défaut, retour à l'accueil. */
  onWait: () => void;
  /** Lance une révision (push depuis une leçon, replace depuis l'écran dédié). */
  onReview: () => void;
  /** Des vies sont revenues (achat, recharge, Pro) : reprendre. */
  onResume: () => void;
  resumeLabel: string;
}

/**
 * « Plus de vies » : Puffy dégonflé et compte à rebours, Skalzy Pro mis en avant,
 * packs d'énergie et de vies, révision pour regagner une vie, ou attendre.
 */
export function OutOfLivesView({ onWait, onReview, onResume, resumeLabel }: OutOfLivesViewProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const lives = useLives(1000);
  const review = useReviewAvailability();
  const { buy, pending } = useBuyConsumable();
  const consumables = useConsumables();
  const plans = usePlans();
  const trialPlan = useMemo(() => plans.find((p) => p.trialDays), [plans]);
  const energyPacks = useMemo(() => consumables.filter((p) => p.grant.kind === "energy"), [consumables]);
  const heartPacks = useMemo(() => consumables.filter((p) => p.grant.kind === "hearts"), [consumables]);
  // Pack en cours de confirmation (feuille avec la renonciation obligatoire).
  const [checkout, setCheckout] = useState<Consumable | null>(() => consumables.find((p) => p.id === DEV_CHECKOUT) ?? null);
  const openCheckout = useCallback((product: Consumable) => setCheckout(product), []);
  const closeCheckout = useCallback(() => setCheckout(null), []);
  const buyProduct = useCallback((product: Consumable) => buy(product.id), [buy]);

  if (!lives.blocked && !checkout) return <Recovered unlimited={lives.unlimited} count={lives.count} onResume={onResume} label={resumeLabel} />;

  const reviewCaption = !review.enoughExercises
    ? "Termine une leçon pour débloquer la révision."
    : review.left === 0
      ? "Plus de révision aujourd'hui : reviens demain !"
      : `${REVIEW_PASS_CORRECT} bonnes réponses sur ${REVIEW_SIZE} · ${review.left} révision${review.left > 1 ? "s" : ""} restante${review.left > 1 ? "s" : ""} aujourd'hui`;

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg }]}
      accessibilityViewIsModal
    >
      <View style={styles.hero}>
        <DeflatingPuffy />
        <Txt variant="title" center accessibilityRole="header">
          Plus de vies !
        </Txt>
        {lives.nextHeartMs !== null && <Countdown ms={lives.nextHeartMs} />}
      </View>

      <Animated.View entering={FadeInDown.delay(120).springify().damping(16)}>
        <ProCard trialPlan={trialPlan} onPress={() => router.push({ pathname: "/paywall", params: { reason: "hearts" } })} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(200).springify().damping(16)} style={styles.section}>
        <IconText icon="bolt" iconSize={20} variant="label" muted>
          Énergie · vies illimitées
        </IconText>
        <View style={styles.tiles}>
          {energyPacks.map((p) => (
            <PackTile key={p.id} product={p} pending={pending} onSelect={openCheckout} />
          ))}
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(260).springify().damping(16)} style={styles.section}>
        <IconText icon="heart" iconSize={20} variant="label" muted>
          Packs de vies
        </IconText>
        <View style={styles.tiles}>
          {heartPacks.map((p) => (
            <PackTile key={p.id} product={p} pending={pending} onSelect={openCheckout} />
          ))}
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(320).springify().damping(16)} style={styles.section}>
        <Button
          label="Réviser pour gagner 1 vie"
          variant="secondary"
          onPress={onReview}
          disabled={!review.canEarn}
          accessibilityHint={reviewCaption}
        />
        <Txt variant="caption" muted center>
          {reviewCaption}
        </Txt>
      </Animated.View>

      <Button label="Attendre" variant="ghost" onPress={onWait} accessibilityHint="Retour à l'accueil" />
      <LegalLinks />
      <PackCheckoutSheet product={checkout} busy={pending !== null} onBuy={buyProduct} onClose={closeCheckout} />
    </ScrollView>
  );
}

/** Puffy se dégonfle à l'arrivée (scale qui retombe, petit tremblement), puis flotte. */
function DeflatingPuffy() {
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 1.22);
  const wobble = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withSequence(
      withTiming(1.22, { duration: 160 }),
      withTiming(0.92, { duration: 520, easing: Easing.out(Easing.quad) }),
      withSpring(1, { damping: 7, stiffness: 160 }),
    );
    wobble.value = withDelay(
      160,
      withSequence(withRepeat(withSequence(withTiming(-5, { duration: 70 }), withTiming(5, { duration: 70 })), 4, true), withTiming(0, { duration: 80 })),
    );
  }, [reduceMotion, scale, wobble]);

  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { rotate: `${wobble.value}deg` }] }));

  return (
    <Animated.View style={anim}>
      <Puffy size={120} pose="degonfle" accessibilityLabel="Puffy, tout dégonflé" />
    </Animated.View>
  );
}

const Countdown = memo(function Countdown({ ms }: { ms: number }) {
  const c = useColors();
  return (
    <View
      style={[styles.countdown, { backgroundColor: c.errorTint }]}
      accessible
      accessibilityLabel={`Prochaine vie dans ${formatDuration(ms)}`}
    >
      <IconText icon="heart" iconSize={18} gap={4} variant="caption" color={c.heart}>
        +1 vie dans
      </IconText>
      <Txt style={styles.countdownValue} color={c.heart}>
        {formatCountdown(ms)}
      </Txt>
    </View>
  );
});

/** Carte Skalzy Pro, mise en avant, avec un reflet qui passe. */
function ProCard({ onPress, trialPlan }: { onPress: () => void; trialPlan: Plan | undefined }) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const shine = useSharedValue(-1);

  useEffect(() => {
    if (reduceMotion) return;
    shine.value = withRepeat(
      withSequence(withDelay(1400, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) })), withTiming(-1, { duration: 0 })),
      -1,
    );
  }, [reduceMotion, shine]);

  const shineAnim = useAnimatedStyle(() => ({ transform: [{ translateX: shine.value * 360 }, { rotate: "20deg" }] }));
  const offer = trialPlan ? `${trialPlan.trialDays} jours gratuits, puis ${trialPlan.priceLabel}` : "Sans engagement";

  return (
    <Pressable3D
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`Skalzy Pro : vies illimitées et tous les modules. ${offer}`}
      accessibilityHint="Ouvre l'offre Skalzy Pro"
      face={c.inverseBg}
      edge={c.inverseEdge}
      borderRadius={radius.lg}
      depth={5}
      faceStyle={styles.pro}
    >
      {!reduceMotion && <Animated.View pointerEvents="none" style={[styles.shine, shineAnim]} />}
      <View style={styles.proTop}>
        <View style={[styles.proBadge, { backgroundColor: c.streak }]}>
          <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.proBadgeText} color={readableOn(c.streak)}>
            RECOMMANDÉ
          </Txt>
        </View>
        <Icon name="star" size={34} />
      </View>
      <Txt variant="display" color={c.inverseInk}>
        Skalzy <Txt variant="display" color={c.inverseAccent}>Pro</Txt>
      </Txt>
      <Txt variant="bodyBold" color={c.inverseInk}>
        Vies illimitées + tous les modules
      </Txt>
      <Txt variant="caption" color={c.inverseMuted}>
        {offer}
      </Txt>
      <View style={[styles.proCta, { backgroundColor: c.primary }]}>
        <Txt style={styles.proCtaText} color={c.onPrimary}>
          {trialPlan ? "Essayer gratuitement" : "Découvrir Pro"}
        </Txt>
      </View>
    </Pressable3D>
  );
}

interface PackTileProps {
  product: Consumable;
  pending: ConsumableId | null;
  onSelect: (product: Consumable) => void;
}

const PackTile = memo(function PackTile({ product, pending, onSelect }: PackTileProps) {
  const c = useColors();
  const isEnergy = product.grant.kind === "energy";
  const busy = pending === product.id;
  const disabled = pending !== null;
  const accent = isEnergy ? c.xp : c.heart;
  return (
    <View style={styles.tileCell}>
      <Pressable3D
        onPress={() => {
          void Haptics.selectionAsync();
          onSelect(product);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${product.title}, ${product.priceLabel}`}
        accessibilityState={{ disabled, busy }}
        face={c.bg}
        edge={c.line}
        border={c.line}
        borderWidth={2}
        borderRadius={radius.lg}
        faceStyle={[styles.tile, disabled && !busy && styles.dimmed]}
      >
        {product.highlight && (
          <View style={[styles.ribbon, { backgroundColor: c.streak }]}>
            <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.ribbonText} color={readableOn(c.streak)}>
              {product.highlight}
            </Txt>
          </View>
        )}
        <Icon name={isEnergy ? "bolt" : "heart"} size={34} />
        <Txt style={styles.tileValue} color={accent}>
          {product.shortLabel}
        </Txt>
        <Txt variant="caption" muted numberOfLines={1}>
          {isEnergy ? "illimitées" : "vies"}
        </Txt>
        <View style={[styles.price, { backgroundColor: c.tint }]}>
          <Txt style={styles.priceText} color={c.accent}>
            {busy ? "…" : product.priceLabel}
          </Txt>
        </View>
      </Pressable3D>
    </View>
  );
});

function Recovered({ unlimited, count, onResume, label }: { unlimited: boolean; count: number; onResume: () => void; label: string }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);
  return (
    <View style={[styles.recovered, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.lg }]}>
      <View style={styles.recoveredBody}>
        <Animated.View entering={ZoomIn.springify().damping(10)}>
          <Puffy size={180} pose="gonfle" reactKey={count} accessibilityLabel="Puffy, regonflé" />
        </Animated.View>
        <Txt variant="display" center color={c.accent} accessibilityRole="header">
          {"C'est reparti !"}
        </Txt>
        <Txt variant="body" muted center>
          {unlimited ? "Tes vies sont illimitées." : `Tu as ${count} vie${count > 1 ? "s" : ""}.`}
        </Txt>
      </View>
      <Button label={label} onPress={onResume} />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: space.xl, gap: space.lg },
  hero: { alignItems: "center", gap: space.sm },
  countdown: { flexDirection: "row", alignItems: "baseline", gap: space.sm, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm },
  countdownValue: { fontFamily: fonts.black, fontSize: 20, lineHeight: 26, fontVariant: ["tabular-nums"] },
  pro: { padding: space.lg, gap: space.xs, overflow: "hidden" },
  shine: { position: "absolute", top: -60, bottom: -60, left: 0, width: 46, backgroundColor: SHINE_SOFT },
  proTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: space.xs },
  proBadge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  proBadgeText: { fontFamily: fonts.black, fontSize: 11, letterSpacing: 0.8 },
  proCta: { marginTop: space.md, borderRadius: radius.md, minHeight: 48, alignItems: "center", justifyContent: "center" },
  proCtaText: { fontFamily: fonts.extrabold, fontSize: 16, letterSpacing: 1, textTransform: "uppercase" },
  section: { gap: space.sm },
  tiles: { flexDirection: "row", marginHorizontal: -6 },
  tileCell: { flex: 1, paddingHorizontal: 6, paddingTop: 8 },
  tile: { alignItems: "center", paddingVertical: space.md, paddingHorizontal: space.sm, gap: 2 },
  dimmed: { opacity: 0.5 },
  tileValue: { fontFamily: fonts.black, fontSize: 24, lineHeight: 30 },
  price: { marginTop: space.sm, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4 },
  priceText: { fontFamily: fonts.black, fontSize: 15, lineHeight: 20 },
  ribbon: { position: "absolute", top: -11, right: 10, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, zIndex: 1 },
  ribbonText: { fontFamily: fonts.black, fontSize: 11, letterSpacing: 0.5 },
  recovered: { flex: 1, paddingHorizontal: space.xl },
  recoveredBody: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md },
});

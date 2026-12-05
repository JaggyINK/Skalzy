import { router } from "expo-router";
import { type ReactNode, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { Button } from "../../components/Button";
import { Icon, IconText } from "../../components/Icon";
import { Txt } from "../../components/Txt";
import { useNow } from "../../hooks/useNow";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { formatCountdown, formatDuration, HEART_REGEN_MS, MAX_HEARTS, REVIEW_DAILY_LIMIT, REVIEW_PASS_CORRECT, REVIEW_SIZE } from "../../lib/gamification";
import { heartSlots, heartsTimers, reviewHint, unlimitedState } from "../../lib/statusSheets";
import { useProgress } from "../../store/progressStore";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { formatEnergyEnd } from "../lives/format";
import { PackCheckoutSheet } from "../lives/PackCheckoutSheet";
import { PackTile, ProCard } from "../lives/OutOfLivesView";
import { useLives, useReviewAvailability } from "../lives/useLives";
import { usePackCheckout } from "../lives/usePackCheckout";
import { usePlans } from "../purchases/useCatalog";
import { InfoRow, SheetCard, SheetScaffold, SheetSection } from "./SheetScaffold";

const REGEN_HOURS = HEART_REGEN_MS / 3_600_000;

/** Feuille « Tes vies » : stock, recharge en direct, révision (+1 vie), packs (5 vies, illimitées 24 h / 7 jours) et Skalzy Pro. */
export function LivesSheet({ packsFirst = false }: { packsFirst?: boolean }) {
  const lives = useLives(60_000);
  const review = useReviewAvailability();
  const plans = usePlans();
  const trialPlan = useMemo(() => plans.find((p) => p.trialDays), [plans]);
  const { livesPacks, checkout, openCheckout, closeCheckout, buyProduct, pending } = usePackCheckout();
  const unlimited = unlimitedState(lives);
  const full = lives.count >= MAX_HEARTS;

  const reviewBlock = (
    <SheetSection title="Comment en regagner" icon="refresh">
      <SheetCard>
        <InfoRow icon="hourglass" title={`+1 vie toutes les ${REGEN_HOURS} h`} detail={`Toute seule, jusqu'à ${MAX_HEARTS} vies.`} />
        <InfoRow
          icon="refresh"
          title="Une révision réussie : +1 vie"
          detail={`${REVIEW_PASS_CORRECT} bonnes réponses sur ${REVIEW_SIZE}. Jusqu'à ${REVIEW_DAILY_LIMIT} vies gagnées par jour (seules les révisions qui rendent une vie comptent).`}
          value={`${review.left}/${REVIEW_DAILY_LIMIT}`}
        />
        {/* Plus de vie à gagner (quota du jour atteint ou vies pleines) : on propose l'entraînement libre,
            pour ne pas laisser croire à une révision qui rendrait une vie. */}
        <Button
          label={review.canEarn ? "Réviser" : "S'entraîner"}
          icon="refresh"
          variant="secondary"
          onPress={() => router.push(review.canEarn ? "/review" : { pathname: "/review", params: { mode: "training" } })}
          disabled={!review.enoughExercises}
          accessibilityHint={reviewHint(review, full)}
        />
        <Txt variant="caption" muted center>
          {reviewHint(review, full)}
        </Txt>
      </SheetCard>
    </SheetSection>
  );

  const packsBlock = (title: string) => (
    <SheetSection title={title} icon="heart">
      <View style={styles.packs}>
        {livesPacks.map((p) => (
          <PackTile key={p.id} product={p} pending={pending} onSelect={openCheckout} />
        ))}
      </View>
    </SheetSection>
  );

  const proCard = <ProCard trialPlan={trialPlan} onPress={() => router.push({ pathname: "/paywall", params: { reason: "hearts" } })} />;

  let offers: ReactNode;
  if (unlimited?.kind === "pro") offers = <ProActive />;
  else if ((unlimited || full) && !packsFirst) {
    // Vies pleines ou illimitées : la révision d'abord, les packs passent au second plan.
    offers = (
      <>
        {reviewBlock}
        {proCard}
        {packsBlock("Pour plus tard · packs de vies")}
      </>
    );
  } else {
    offers = (
      <>
        {packsBlock("Packs de vies")}
        {reviewBlock}
        {proCard}
      </>
    );
  }

  return (
    <SheetScaffold
      title="Tes vies"
      icon="heart"
      overlay={<PackCheckoutSheet product={checkout} busy={pending !== null} onBuy={buyProduct} onClose={closeCheckout} />}
    >
      <HeartsHero />
      {offers}
    </SheetScaffold>
  );
}

/** Rangée de cœurs et comptes à rebours à la seconde (seul ce bloc suit l'horloge). */
function HeartsHero() {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const now = useNow(1000);
  const hearts = useProgress((s) => s.hearts);
  const lives = useLives(1000);
  const unlimited = unlimitedState(lives);
  // Vies illimitées (Pro ou pack 24 h / 7 jours) : cœurs pleins et « ∞ », jamais un compteur « 4 / 5 » trompeur.
  const { slots, extra } = unlimited ? { slots: heartSlots(MAX_HEARTS).slots, extra: 0 } : heartSlots(lives.count);
  const timers = heartsTimers(hearts, now);
  const full = lives.count >= MAX_HEARTS;

  const rowLabel = unlimited ? "Vies illimitées" : `${lives.count} vie${lives.count > 1 ? "s" : ""} sur ${MAX_HEARTS}`;

  return (
    <Animated.View entering={FadeInDown.duration(300)} style={[styles.hero, { backgroundColor: c.errorTint }]}>
      <View style={styles.hearts} accessible accessibilityRole="image" accessibilityLabel={rowLabel}>
        {slots.map((slot, i) => (
          <Animated.View key={i} entering={reduceMotion ? undefined : ZoomIn.delay(60 * i).springify().damping(12)}>
            <Icon name={slot === "full" ? "heart" : "heart-broken"} size={44} style={slot === "full" ? undefined : styles.broken} />
          </Animated.View>
        ))}
        {extra > 0 && (
          <Txt style={styles.extra} color={c.heart} maxFontSizeMultiplier={FONT_SCALE.compact}>
            +{extra}
          </Txt>
        )}
      </View>
      <Txt variant="title" center color={c.ink} maxFontSizeMultiplier={FONT_SCALE.title}>
        {unlimited ? "∞" : `${lives.count} / ${MAX_HEARTS}`}
      </Txt>

      {unlimited ? (
        <View style={[styles.badge, { backgroundColor: c.inverseBg }]} accessible accessibilityLabel={unlimited.kind === "pro" ? "Vies illimitées avec Skalzy Pro" : `Vies illimitées encore ${formatDuration(unlimited.msLeft)}`}>
          <IconText icon={unlimited.kind === "pro" ? "star" : "hourglass"} iconSize={20} variant="bodyBold" color={c.inverseInk} center>
            {unlimited.kind === "pro" ? "Illimitées avec Skalzy Pro" : `Illimitées encore ${formatDuration(unlimited.msLeft)}`}
          </IconText>
          {unlimited.kind === "energy" && (
            <Txt variant="caption" color={c.inverseMuted} center>
              Jusqu&apos;à {formatEnergyEnd(unlimited.until)}
            </Txt>
          )}
        </View>
      ) : null}

      {unlimited ? null : full ? (
        <Txt variant="bodyBold" center>
          {lives.count > MAX_HEARTS ? `Recharge en pause au-dessus de ${MAX_HEARTS} : profites-en !` : "Tes vies sont pleines : fonce !"}
        </Txt>
      ) : (
        <View style={styles.timers}>
          <Timer label="Prochaine vie" value={timers.nextHeartMs} />
          {/* À une vie du plein, les deux comptes sont identiques : un seul suffit. */}
          {timers.fullInMs !== timers.nextHeartMs && <Timer label="Plein dans" value={timers.fullInMs} />}
        </View>
      )}
    </Animated.View>
  );
}

/** Abonné Pro : pas d'offre, juste l'état. */
function ProActive() {
  const c = useColors();
  return (
    <View style={[styles.proActive, { borderColor: c.primary, backgroundColor: c.tint }]} accessible accessibilityLabel="Skalzy Pro actif : vies illimitées">
      <Icon name="star" size={34} />
      <View style={styles.flex}>
        <Txt variant="bodyBold">Pro actif : vies illimitées</Txt>
        <Txt variant="caption" muted>
          Tous les modules et mini-jeux sont ouverts. Merci !
        </Txt>
      </View>
    </View>
  );
}

function Timer({ label, value }: { label: string; value: number | null }) {
  const c = useColors();
  if (value === null) return null;
  return (
    <View style={[styles.timer, { backgroundColor: c.bg }]} accessible accessibilityLabel={`${label} : ${formatDuration(value)}`}>
      <Txt variant="caption" muted center>
        {label}
      </Txt>
      <Txt style={styles.timerValue} color={c.heart} center maxFontSizeMultiplier={FONT_SCALE.title}>
        {formatCountdown(value)}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: space.lg, alignItems: "center", gap: space.sm },
  hearts: { flexDirection: "row", alignItems: "center", gap: space.xs, flexWrap: "wrap", justifyContent: "center" },
  broken: { opacity: 0.45 },
  extra: { fontFamily: fonts.black, fontSize: 22, lineHeight: 28, marginLeft: space.xs },
  badge: { alignSelf: "stretch", borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 2 },
  timers: { flexDirection: "row", gap: space.md, alignSelf: "stretch" },
  timer: { flex: 1, borderRadius: radius.md, paddingVertical: space.sm, paddingHorizontal: space.sm, gap: 2 },
  timerValue: { fontFamily: fonts.black, fontSize: 24, lineHeight: 30, fontVariant: ["tabular-nums"] },
  packs: { flexDirection: "row", marginHorizontal: -6 },
  flex: { flex: 1 },
  proActive: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.lg },
});

import { router } from "expo-router";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { AnimatedNumber } from "../../components/AnimatedNumber";
import { Icon, IconText, type IconName } from "../../components/Icon";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { useStats } from "../../hooks/useStats";
import { MODULES } from "../../lib/content";
import { formatDuration } from "../../lib/gamification";
import { dailyGoalProgress, energyStatusLabel, formatLiveCountdown, msUntilMidnight, unlimitedState, xpRules } from "../../lib/statusSheets";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useIsPro } from "../../store/entitlementsStore";
import { useColors } from "../../theme/useTheme";
import { formatEnergyEnd } from "../lives/format";
import { PackCheckoutSheet } from "../lives/PackCheckoutSheet";
import { PackTile, ProCard } from "../lives/OutOfLivesView";
import { useLives } from "../lives/useLives";
import { usePackCheckout } from "../lives/usePackCheckout";
import { usePlans } from "../purchases/useCatalog";
import { InfoRow, SheetCard, SheetScaffold, SheetSection } from "./SheetScaffold";

// Barèmes lus dans le programme et les constantes du code, une fois pour toutes.
const XP_RULES = xpRules(MODULES);
const RULE_ICONS: Record<(typeof XP_RULES)[number]["id"], IconName> = {
  lesson: "books",
  perfect: "sparkles",
  quiz: "cap",
  game: "controller",
  training: "dumbbell",
  quests: "target",
};

/** Feuille « XP et énergie » : à quoi ça sert, combien, comment en gagner, recharge, packs et Pro. */
export function EnergySheet() {
  const c = useColors();
  const { xp, xpToday, dailyGoal, level } = useStats();
  // Seul le bloc « Énergie active » suit l'horloge à la seconde (pas toute la feuille).
  const isPro = useIsPro();
  const goal = dailyGoalProgress(xpToday, dailyGoal);
  const plans = usePlans();
  const trialPlan = useMemo(() => plans.find((p) => p.trialDays), [plans]);
  const { energyPacks, checkout, openCheckout, closeCheckout, buyProduct, pending } = usePackCheckout();

  return (
    <SheetScaffold
      title="XP et énergie"
      icon="bolt"
      overlay={<PackCheckoutSheet product={checkout} busy={pending !== null} onBuy={buyProduct} onClose={closeCheckout} />}
    >
      <SheetSection title="Combien tu en as" icon="chart">
        <Animated.View entering={FadeInDown.duration(300)} style={styles.tiles}>
          <View style={[styles.tile, { backgroundColor: c.tint }]} accessible accessibilityLabel={`${xp} XP au total, niveau ${level.level}`}>
            <View style={styles.tileHead}>
              <Icon name="bolt" size={30} />
              <AnimatedNumber value={xp} style={styles.bigValue} color={c.xp} maxFontSizeMultiplier={FONT_SCALE.title} numberOfLines={1} adjustsFontSizeToFit />
            </View>
            <Txt variant="caption" muted>
              XP au total · niveau {level.level}
            </Txt>
          </View>
        </Animated.View>

        <SheetCard>
          <View style={styles.goalHead}>
            <Txt variant="bodyBold">Objectif du jour</Txt>
            <Txt variant="bodyBold" color={goal.done ? c.success : c.ink} style={styles.tabular}>
              {xpToday} / {dailyGoal} XP
            </Txt>
          </View>
          <ProgressBar value={goal.ratio} color={c.xp} accessibilityLabel={`Objectif du jour : ${goal.label}`} />
          <Txt variant="caption" muted>
            {goal.done ? "Objectif atteint, bravo !" : `Encore ${dailyGoal - xpToday} XP pour l'atteindre.`}
          </Txt>
        </SheetCard>

        <EnergyStatus />
      </SheetSection>

      <SheetSection title="À quoi ça sert" icon="lightbulb">
        <SheetCard>
          <InfoRow icon="bolt" title="Les XP" detail="Ils mesurent ta progression : objectif du jour, niveau et classement de ta ligue." />
          <InfoRow icon="rocket" title="L'énergie" detail="Elle rend tes vies illimitées pendant un temps : tes erreurs ne coûtent plus de vie." />
        </SheetCard>
      </SheetSection>

      <SheetSection title="Comment en gagner" icon="target">
        <SheetCard>
          {XP_RULES.map((rule) => (
            <InfoRow key={rule.id} icon={RULE_ICONS[rule.id]} title={rule.label} value={rule.value} />
          ))}
          <Txt variant="caption" muted>
            Tes XP font aussi avancer les quêtes du jour. L&apos;énergie, elle, s&apos;obtient avec un pack.
          </Txt>
        </SheetCard>
      </SheetSection>

      <SheetSection title="Quand ça se recharge" icon="refresh">
        <SheetCard>
          <InfoRow icon="chart" title="Les XP s'accumulent" detail="Ils ne se rechargent pas et ne se perdent jamais." />
          <InfoRow icon="calendar" title="L'objectif du jour repart à minuit" detail={`Dans ${formatDuration(msUntilMidnight(new Date()))}.`} />
          <InfoRow icon="hourglass" title="L'énergie dure 24 h ou 7 jours" detail="Le décompte part de l'achat et s'ajoute à l'énergie en cours." />
        </SheetCard>
      </SheetSection>

      {isPro ? (
        <ProActive />
      ) : (
        <>
          <SheetSection title="Packs Énergie · vies illimitées" icon="bolt">
            <View style={styles.packs}>
              {energyPacks.map((p) => (
                <PackTile key={p.id} product={p} pending={pending} onSelect={openCheckout} />
              ))}
            </View>
          </SheetSection>
          <ProCard trialPlan={trialPlan} onPress={() => router.push({ pathname: "/paywall", params: { reason: "hearts" } })} />
        </>
      )}
    </SheetScaffold>
  );
}

/** Énergie en cours avec un compte à rebours à la seconde, ou « aucune énergie active ». */
function EnergyStatus() {
  const c = useColors();
  const lives = useLives(1000);
  const state = unlimitedState(lives);
  const label = energyStatusLabel(lives);

  if (state?.kind === "energy") {
    return (
      <View style={[styles.energy, { backgroundColor: c.inverseBg }]} accessible accessibilityLabel={`${label}, jusqu'au ${formatEnergyEnd(state.until)}`}>
        <IconText icon="bolt" iconSize={22} variant="bodyBold" color={c.inverseInk}>
          Énergie active
        </IconText>
        <Txt style={styles.countdown} color={c.xp} maxFontSizeMultiplier={FONT_SCALE.title}>
          {formatLiveCountdown(state.msLeft)}
        </Txt>
        <Txt variant="caption" color={c.inverseMuted}>
          {label} · jusqu&apos;à {formatEnergyEnd(state.until)}
        </Txt>
      </View>
    );
  }
  return (
    <SheetCard tinted>
      <IconText icon={state?.kind === "pro" ? "star" : "bolt"} iconSize={22} variant="bodyBold">
        {label}
      </IconText>
      {!state && (
        <Txt variant="caption" muted>
          Avec un pack, tes vies deviennent illimitées dès l&apos;achat.
        </Txt>
      )}
    </SheetCard>
  );
}

/** Abonné Pro : pas d'offre, juste l'état. */
export function ProActive() {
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ["tabular-nums"] },
  tiles: { flexDirection: "row", gap: space.md },
  tile: { flex: 1, borderRadius: radius.lg, padding: space.lg, gap: 2 },
  tileHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
  bigValue: { flexShrink: 1, fontFamily: fonts.black, fontSize: 40, lineHeight: 48, fontVariant: ["tabular-nums"] },
  goalHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  energy: { borderRadius: radius.lg, padding: space.lg, gap: 4 },
  countdown: { fontFamily: fonts.black, fontSize: 34, lineHeight: 42, fontVariant: ["tabular-nums"] },
  packs: { flexDirection: "row", marginHorizontal: -6 },
  proActive: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.lg },
});

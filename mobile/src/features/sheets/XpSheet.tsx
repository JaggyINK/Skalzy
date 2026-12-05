import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { AnimatedNumber } from "../../components/AnimatedNumber";
import { Button } from "../../components/Button";
import { Icon, type IconName } from "../../components/Icon";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { useNow } from "../../hooks/useNow";
import { useStats } from "../../hooks/useStats";
import { MODULES } from "../../lib/content";
import { formatDuration } from "../../lib/gamification";
import { formatCountdown, leagueEndsAt } from "../../lib/social/league";
import { dailyGoalProgress, leagueSummary, msUntilMidnight, xpRules } from "../../lib/statusSheets";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { LeagueBadge } from "../social/LeagueBadge";
import { useLeague } from "../social/useLeague";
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

/** Feuille « Tes XP » : total, objectif du jour, ligue de la semaine, barèmes. Les XP ne s'achètent pas. */
export function XpSheet() {
  const c = useColors();
  const { xp, xpToday, dailyGoal, level } = useStats();
  const goal = dailyGoalProgress(xpToday, dailyGoal);

  return (
    <SheetScaffold title="Tes XP" icon="bolt">
      <SheetSection title="Combien tu en as" icon="chart">
        <Animated.View entering={FadeInDown.duration(300)} style={[styles.tile, { backgroundColor: c.tint }]} accessible accessibilityLabel={`${xp} XP au total, niveau ${level.level}`}>
          <View style={styles.tileHead}>
            <Icon name="bolt" size={30} />
            <AnimatedNumber value={xp} style={styles.bigValue} color={c.xp} maxFontSizeMultiplier={FONT_SCALE.title} numberOfLines={1} adjustsFontSizeToFit />
          </View>
          <Txt variant="caption" muted>
            XP au total · niveau {level.level}
          </Txt>
        </Animated.View>

        <SheetCard>
          <View style={styles.goalHead}>
            <Txt variant="bodyBold">Niveau {level.level}</Txt>
            <Txt variant="bodyBold" style={styles.tabular}>
              {level.current} / {level.needed} XP
            </Txt>
          </View>
          <ProgressBar value={level.current / level.needed} accessibilityLabel={`Niveau ${level.level} : ${level.current} XP sur ${level.needed}`} />
          <Txt variant="caption" muted>
            Encore {level.needed - level.current} XP pour passer au niveau {level.level + 1}.
          </Txt>
        </SheetCard>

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
      </SheetSection>

      <LeagueBlock />

      <SheetSection title="À quoi ça sert" icon="lightbulb">
        <SheetCard>
          <InfoRow icon="bolt" title="Ta progression, rien d'autre" detail="Les XP remplissent l'objectif du jour, font monter ton niveau et te classent dans ta ligue." />
          <InfoRow icon="lock" title="Ils ne s'achètent pas" detail="Et ils ne se dépensent jamais : seuls tes efforts comptent." />
        </SheetCard>
      </SheetSection>

      <SheetSection title="Comment en gagner" icon="target">
        <SheetCard>
          {XP_RULES.map((rule) => (
            <InfoRow key={rule.id} icon={RULE_ICONS[rule.id]} title={rule.label} value={rule.value} />
          ))}
          <Txt variant="caption" muted>
            Tes XP font aussi avancer les quêtes du jour.
          </Txt>
        </SheetCard>
      </SheetSection>

      <SheetSection title="Quand ça repart" icon="refresh">
        <SheetCard>
          <InfoRow icon="chart" title="Ton total s'accumule" detail="Il ne baisse jamais." />
          <InfoRow icon="calendar" title="L'objectif du jour repart à minuit" detail={`Dans ${formatDuration(msUntilMidnight(new Date()))}.`} />
          <InfoRow icon="trophy" title="La ligue repart le lundi" detail="Les XP de la semaine font le classement, puis le compteur repart de zéro." />
        </SheetCard>
      </SheetSection>
    </SheetScaffold>
  );
}

/** Ligue de la semaine : palier, place et XP de la semaine (compte), ou invitation (invité). */
function LeagueBlock() {
  const c = useColors();
  const { mode, league } = useLeague();
  const now = useNow(60_000);
  const summary = leagueSummary(league);
  if (mode === "unconfigured") return null;

  if (!summary) {
    if (mode !== "guest") return null;
    return (
      <SheetSection title="Ta ligue de la semaine" icon="trophy">
        <SheetCard tinted>
          <Txt variant="bodyBold">Les ligues t&apos;attendent</Txt>
          <Txt variant="caption" muted>
            Crée un compte pour être classé chaque semaine avec d&apos;autres apprenants, selon tes XP.
          </Txt>
          <Button label="Créer mon compte" variant="secondary" onPress={() => router.push("/account")} />
        </SheetCard>
      </SheetSection>
    );
  }

  const endsIn = formatCountdown(Math.max(0, leagueEndsAt(league, now) - now));
  const label =
    summary.kind === "ranked"
      ? `Ligue ${summary.tierName}, ${summary.rank}, ${summary.weekXp} XP cette semaine. Fin dans ${endsIn}.`
      : `Ligue ${summary.tierName}. Gagne des XP pour entrer dans le classement de la semaine.`;

  return (
    <SheetSection title="Ta ligue de la semaine" icon="trophy">
      <View style={[styles.league, { borderColor: c.line }]} accessible accessibilityLabel={label}>
        <LeagueBadge tier={summary.tier} size={56} decorative />
        <View style={styles.flex}>
          <Txt variant="bodyBold">Ligue {summary.tierName}</Txt>
          <Txt variant="caption" muted>
            {summary.kind === "ranked" ? `${summary.rank} · ${summary.weekXp} XP cette semaine` : "Gagne des XP pour entrer dans le classement."}
          </Txt>
          <Txt variant="caption" muted>
            Fin dans {endsIn}
          </Txt>
        </View>
      </View>
    </SheetSection>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ["tabular-nums"] },
  tile: { borderRadius: radius.lg, padding: space.lg, gap: 2 },
  tileHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
  bigValue: { flexShrink: 1, fontFamily: fonts.black, fontSize: 40, lineHeight: 48, fontVariant: ["tabular-nums"] },
  goalHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  league: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md },
});

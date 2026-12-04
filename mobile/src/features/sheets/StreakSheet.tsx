import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { StyleSheet, Switch, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { AnimatedNumber } from "../../components/AnimatedNumber";
import { Button } from "../../components/Button";
import { Icon, IconText } from "../../components/Icon";
import { Txt } from "../../components/Txt";
import { useNow } from "../../hooks/useNow";
import { dayKey, displayStreak, formatDuration } from "../../lib/gamification";
import { formatGems } from "../../lib/motivation/gems";
import { FREEZE_COST, MAX_FREEZES } from "../../lib/motivation/shop";
import { msUntilMidnight, streakSummary } from "../../lib/statusSheets";
import { purchaseWithGems } from "../../services/gems";
import { refreshPermission } from "../../services/notifications/session";
import { useNotifications } from "../../store/notificationsStore";
import { useProgress } from "../../store/progressStore";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { confirmGemsPurchase } from "../motivation/confirmGemsPurchase";
import { StreakCalendar } from "../motivation/StreakCalendar";
import { useLearningOverview } from "../motivation/useMotivationData";
import { KIND_META } from "../notifications/kinds";
import { ReminderTimeStepper } from "../notifications/ReminderTimeStepper";
import { useNotificationPermission } from "../notifications/useNotificationPermission";
import { PuffySays } from "./PuffySays";
import { SheetCard, SheetScaffold, SheetSection } from "./SheetScaffold";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Feuille « Ta série » : série, record, calendrier du mois, gels et rappel quotidien. */
export function StreakSheet() {
  const c = useColors();
  // Le temps restant avant minuit s'affiche à la minute : une horloge toutes les 30 s suffit.
  const now = useNow(30_000);
  const date = useMemo(() => new Date(now), [now]);
  const overview = useLearningOverview();
  const streak = useProgress((s) => s.streak);
  const freezes = useProgress((s) => s.streakFreezes);
  const gems = useProgress((s) => s.gems);
  const today = dayKey(date);
  const doneToday = streak.lastDay === today;
  const shown = displayStreak(streak, date);
  const lost = shown === 0 && streak.count > 0;
  const summary = streakSummary({ streak: shown, best: overview.bestStreak, doneToday, lost });
  const monthTitle = date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const leftToday = msUntilMidnight(date);

  const buyFreeze = useCallback(() => {
    confirmGemsPurchase("Gel de série", FREEZE_COST, () => purchaseWithGems({ kind: "freeze" }));
  }, []);

  const freezesFull = freezes >= MAX_FREEZES;
  const canAfford = gems >= FREEZE_COST;

  return (
    <SheetScaffold title="Ta série" icon="flame">
      <Animated.View entering={FadeInDown.duration(300)} style={[styles.hero, { backgroundColor: c.tint }]}>
        <View style={styles.heroRow} accessible accessibilityLabel={`Série : ${plural(shown, "jour")} de suite`}>
          <Icon name="flame" size={56} />
          <AnimatedNumber value={shown} style={styles.heroValue} color={shown > 0 ? c.streak : c.muted} maxFontSizeMultiplier={FONT_SCALE.title} />
        </View>
        <Txt variant="bodyBold" center>
          {shown > 1 ? "jours de suite" : "jour de suite"}
        </Txt>
        <View
          style={[styles.status, { backgroundColor: c.bg, borderColor: doneToday ? c.success : c.streak }]}
          accessible
          accessibilityLabel={doneToday ? "Journée validée" : `Journée pas encore validée. Encore ${formatDuration(leftToday)} pour faire une leçon`}
        >
          <IconText icon={doneToday ? "check" : "hourglass"} iconSize={18} variant="caption" color={doneToday ? c.success : c.ink} style={styles.statusText}>
            {doneToday ? "Journée validée" : `À valider : encore ${formatDuration(leftToday)}`}
          </IconText>
        </View>
      </Animated.View>

      <View style={styles.tiles}>
        <View style={[styles.tile, { borderColor: c.line }]} accessible accessibilityLabel={`Record personnel : ${plural(summary.record, "jour")}`}>
          <IconText icon="trophy" iconSize={24} style={styles.tileValue} maxFontSizeMultiplier={FONT_SCALE.title}>
            {`${summary.record} j`}
          </IconText>
          <Txt variant="caption" muted>
            Ton record
          </Txt>
        </View>
        <View style={[styles.tile, { borderColor: c.line }]} accessible accessibilityLabel={`Gels de série : ${freezes} sur ${MAX_FREEZES}`}>
          <IconText icon="ice-cube" iconSize={24} style={styles.tileValue} maxFontSizeMultiplier={FONT_SCALE.title}>
            {`${freezes}/${MAX_FREEZES}`}
          </IconText>
          <Txt variant="caption" muted>
            Gels en stock
          </Txt>
        </View>
      </View>

      <PuffySays pose={summary.pose} message={summary.message} />

      <SheetSection title={`Calendrier · ${monthTitle}`} icon="calendar">
        <SheetCard>
          <StreakCalendar weeks={overview.calendar} />
        </SheetCard>
      </SheetSection>

      <SheetSection title="Gels de série" icon="ice-cube">
        <SheetCard>
          <View style={styles.freezeIcons} accessible accessibilityLabel={`${freezes} gel${freezes > 1 ? "s" : ""} sur ${MAX_FREEZES}`}>
            {Array.from({ length: MAX_FREEZES }, (_, i) => (
              <Icon key={i} name="ice-cube" size={40} style={i < freezes ? undefined : styles.freezeEmpty} />
            ))}
          </View>
          <Txt variant="caption" muted>
            Un gel protège ta série si tu rates une journée : il est utilisé tout seul. {MAX_FREEZES} au maximum.
          </Txt>
          <Button
            label={freezesFull ? "Stock de gels plein" : `Acheter un gel · ${formatGems(FREEZE_COST)} gemmes`}
            icon={freezesFull ? undefined : "gem"}
            variant="secondary"
            disabled={freezesFull || !canAfford}
            onPress={buyFreeze}
            accessibilityHint={freezesFull ? undefined : canAfford ? `Tu as ${gems} gemmes` : `Il te faut ${FREEZE_COST} gemmes, tu en as ${gems}`}
          />
          {!freezesFull && !canAfford && (
            <Txt variant="caption" muted center>
              Il te manque {formatGems(FREEZE_COST - gems)} gemmes : gagne-les en jouant.
            </Txt>
          )}
          <Button label="Voir la boutique" variant="ghost" onPress={() => router.push("/shop")} />
        </SheetCard>
      </SheetSection>

      <ReminderSection />
    </SheetScaffold>
  );
}

/** Rappel quotidien : même réglage que l'écran Notifications (autorisation iOS demandée si besoin). */
function ReminderSection() {
  const c = useColors();
  const enabled = useNotifications((s) => s.prefs.enabled.dailyReminder);
  const setKindEnabled = useNotifications((s) => s.setKindEnabled);
  const { status, canAskAgain, ask, openSettings } = useNotificationPermission();
  const granted = status === "granted";
  const blocked = status === "denied" && !canAskAgain;
  const on = enabled && granted;
  const meta = KIND_META.dailyReminder;

  // L'autorisation a pu changer dans les Réglages iOS.
  useFocusEffect(
    useCallback(() => {
      void refreshPermission();
    }, []),
  );

  const toggle = useCallback(
    (value: boolean) => {
      if (!value) {
        setKindEnabled("dailyReminder", false);
        return;
      }
      setKindEnabled("dailyReminder", true);
      if (granted) return;
      if (blocked) openSettings();
      else void ask();
    },
    [granted, blocked, ask, openSettings, setKindEnabled],
  );

  return (
    <SheetSection title="Rappel quotidien" icon="bell">
      <SheetCard>
        <View style={styles.reminderRow}>
          <View style={styles.flex}>
            <Txt variant="bodyBold">Me rappeler de jouer</Txt>
            <Txt variant="caption" muted>
              {meta.caption}
            </Txt>
          </View>
          <Switch
            value={on}
            onValueChange={toggle}
            trackColor={{ true: c.primary, false: c.line }}
            ios_backgroundColor={c.line}
            accessibilityLabel="Rappel quotidien"
            accessibilityHint={granted ? meta.caption : "Demande l'autorisation d'envoyer des notifications"}
          />
        </View>
        {on && (
          <View style={[styles.timeRow, { backgroundColor: c.surface }]}>
            <Txt variant="body" style={styles.flex}>
              Heure du rappel
            </Txt>
            <ReminderTimeStepper />
          </View>
        )}
        {!granted && (
          <Txt variant="caption" muted>
            {blocked
              ? "Les notifications sont coupées dans iOS : Réglages iOS, Skalzy, Notifications."
              : "En l'activant, iOS te demandera l'autorisation d'envoyer des notifications."}
          </Txt>
        )}
        {blocked && <Button label="Ouvrir les Réglages iOS" variant="secondary" onPress={openSettings} />}
        <Button label="Toutes les notifications" variant="ghost" onPress={() => router.push("/notifications-settings")} />
      </SheetCard>
    </SheetSection>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { borderRadius: radius.lg, paddingVertical: space.lg, paddingHorizontal: space.lg, alignItems: "center", gap: space.xs },
  heroRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  heroValue: { fontFamily: fonts.black, fontSize: 60, lineHeight: 68, fontVariant: ["tabular-nums"] },
  status: { marginTop: space.sm, borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
  statusText: { fontFamily: fonts.extrabold },
  tiles: { flexDirection: "row", gap: space.md },
  tile: { flex: 1, borderWidth: 2, borderRadius: radius.md, padding: space.md, gap: 2 },
  tileValue: { fontFamily: fonts.black, fontSize: 22, lineHeight: 28 },
  freezeIcons: { flexDirection: "row", gap: space.sm },
  freezeEmpty: { opacity: 0.25 },
  reminderRow: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56 },
  timeRow: { flexDirection: "row", alignItems: "center", borderRadius: radius.md, paddingLeft: space.md, paddingRight: space.xs, minHeight: 52 },
});

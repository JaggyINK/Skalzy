import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";

import { Confetti } from "../../components/Confetti";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { useNow } from "../../hooks/useNow";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { dayKey, formatDuration } from "../../lib/gamification";
import { addDays, startOfDay } from "../../lib/motivation/days";
import { chestOutcome } from "../../lib/motivation/claims";
import { canOpenChest, questStateFor, questViews, type QuestView } from "../../lib/motivation/quests";
import { awaitClaim } from "../../services/gems";
import { useProgress } from "../../store/progressStore";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { playSound } from "../../services/sounds";
import { Icon, IconText } from "../../components/Icon";
import { usePuffyHunger } from "../puffy/usePuffyHunger";

/** Carte « Quêtes du jour » de l'accueil : 3 quêtes, progression, récompenses et coffre bonus. */
export const QuestsCard = memo(function QuestsCard() {
  const c = useColors();
  const now = useNow(60_000);
  const day = dayKey(new Date(now));
  const quests = useProgress((s) => s.quests);
  const views = useMemo(() => questViews(quests, day), [quests, day]);
  const doneCount = views.filter((v) => v.done).length;
  const resetIn = startOfDay(addDays(day, 1)) - now;

  return (
    <View style={[styles.card, { backgroundColor: c.bg, borderColor: c.line }]}>
      <View style={styles.head}>
        <Txt variant="heading" accessibilityRole="header">
          Quêtes du jour
        </Txt>
        <IconText icon="hourglass" iconSize={18} gap={4} variant="caption" muted accessibilityLabel={`Nouvelles quêtes dans ${formatDuration(resetIn)}`}>
          {formatDuration(resetIn)}
        </IconText>
      </View>
      {views.map((quest) => (
        <QuestRow key={quest.id} quest={quest} />
      ))}
      <Chest day={day} doneCount={doneCount} total={views.length} opened={questStateFor(quests, day).chestOpened} />
    </View>
  );
});

const QuestRow = memo(function QuestRow({ quest }: { quest: QuestView }) {
  const c = useColors();
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${quest.title} : ${quest.progress} sur ${quest.target}. Récompense ${quest.reward} gemmes${quest.done ? ", terminée" : ""}`}
    >
      <View style={[styles.questIcon, { backgroundColor: quest.done ? c.tint : c.surface }]}>
        <Icon name={quest.done ? "check" : quest.icon} size={28} />
      </View>
      <View style={styles.flex}>
        <Txt variant="bodyBold" numberOfLines={2} style={quest.done && { color: c.muted }}>
          {quest.title}
        </Txt>
        <View style={styles.progressRow}>
          <ProgressBar value={quest.progress / quest.target} height={10} color={quest.done ? c.progress : c.xp} style={styles.flex} />
          <Txt variant="caption" muted style={styles.count}>
            {quest.progress}/{quest.target}
          </Txt>
        </View>
      </View>
      <View style={[styles.reward, { backgroundColor: quest.done ? c.surface : c.tint }]}>
        <IconText icon="gem" iconSize={16} gap={3} trailing maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.rewardText} color={quest.done ? c.muted : c.gem}>
          +{quest.reward}
        </IconText>
      </View>
    </View>
  );
});

function Chest({ day, doneCount, total, opened }: { day: string; doneCount: number; total: number; opened: boolean }) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const quests = useProgress((s) => s.quests);
  const openQuestChest = useProgress((s) => s.openQuestChest);
  // Malus : Puffy affamé (pas nourri depuis 2 jours) garde le coffre fermé.
  const starving = usePuffyHunger() === "starving";
  const chestReady = canOpenChest(quests, day);
  const ready = chestReady && !starving;
  const [won, setWon] = useState<{ amount: number; note: string | null } | null>(null);
  const [counting, setCounting] = useState(false);
  const wobble = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (!ready || reduceMotion) {
      wobble.set(withTiming(0));
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    wobble.set(
      withRepeat(
        withSequence(
          withTiming(-8, { duration: 90, easing: ease }),
          withTiming(8, { duration: 90, easing: ease }),
          withTiming(-5, { duration: 90, easing: ease }),
          withTiming(0, { duration: 90, easing: ease }),
          withTiming(0, { duration: 1400 }),
        ),
        -1,
      ),
    );
  }, [ready, reduceMotion, wobble]);

  const chestStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${wobble.get()}deg` }, { scale: pop.get() }] }));

  const open = useCallback(async () => {
    const opening = openQuestChest();
    if (opening === null) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    playSound("chest");
    if (!reduceMotion) pop.set(withSequence(withTiming(1.35, { duration: 140 }), withSpring(1, { damping: 6 })));
    if (!opening.claim) {
      setWon({ amount: opening.gems, note: null });
      return;
    }
    // Sur un compte : le montant affiché est celui renvoyé par le serveur (claim_gems « chest »).
    setCounting(true);
    const response = await awaitClaim(opening.claim.id);
    setCounting(false);
    setWon(chestOutcome(response, opening.gems));
  }, [openQuestChest, reduceMotion, pop]);

  const label = chestReady && starving
    ? "Puffy est affamé : nourris-le dans ton Profil pour ouvrir le coffre."
    : ready
    ? "Ouvre ton coffre !"
    : opened
      ? counting
        ? "Puffy compte tes gemmes…"
        : won !== null
          ? won.amount > 0
            ? `+${won.amount} gemmes dans ta poche !${won.note ? ` ${won.note}` : ""}`
            : (won.note ?? "Coffre ouvert. Reviens demain !")
          : "Coffre ouvert. Reviens demain !"
      : `Termine les ${total} quêtes pour ouvrir le coffre (${doneCount}/${total})`;

  return (
    <Pressable
      onPress={() => (chestReady && starving ? router.push("/profile") : void open())}
      disabled={!ready && !(chestReady && starving)}
      accessibilityRole="button"
      accessibilityState={{ disabled: !ready && !(chestReady && starving) }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.chest,
        { backgroundColor: ready ? c.tint : c.surface, borderColor: ready ? c.gem : c.line },
        pressed && styles.pressed,
      ]}
    >
      <Animated.View style={chestStyle}>
        <Icon name={opened ? "party" : "chest"} size={40} style={!ready && !opened ? styles.dim : undefined} />
      </Animated.View>
      <View style={styles.flex}>
        <Txt variant="bodyBold" color={ready ? c.gem : undefined}>
          {ready ? "Coffre du jour" : opened ? "Coffre ouvert" : "Coffre bonus"}
        </Txt>
        {won !== null ? (
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <Txt variant="caption" color={c.gem} style={styles.bold}>
              {label}
            </Txt>
          </Animated.View>
        ) : (
          <Txt variant="caption" muted>
            {label}
          </Txt>
        )}
      </View>
      {ready && (
        <Txt variant="label" color={c.gem}>
          Ouvrir ›
        </Txt>
      )}
      {won !== null && won.amount > 0 && <Confetti count={28} burstKey={won.amount} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  questIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  progressRow: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: 4 },
  count: { minWidth: 38, textAlign: "right" },
  reward: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 4 },
  rewardText: { fontFamily: fonts.black, fontSize: 13, lineHeight: 17 },
  chest: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.md, padding: space.md, overflow: "visible" },
  dim: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  flex: { flex: 1 },
  bold: { fontFamily: fonts.extrabold },
});

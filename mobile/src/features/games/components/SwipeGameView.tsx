import * as Haptics from "expo-haptics";
import { useCallback, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Button } from "../../../components/Button";
import { Markdown } from "../../../components/Markdown";
import { ProgressBar } from "../../../components/ProgressBar";
import { Txt } from "../../../components/Txt";
import { fonts, radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { SwipeCard, SwipeGame } from "../../../types/content";
import { gradeSwipe, type Side, swipeDecision } from "../engine/swipe";
import type { GameProps } from "./types";
import { playSound } from "../../../services/sounds";
import { IconText } from "../../../components/Icon";

/** Tri express : glisser chaque carte à gauche ou à droite (boutons pour VoiceOver). */
export function SwipeGameView({ game, onFinish }: GameProps<SwipeGame>) {
  const c = useColors();
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; card: SwipeCard } | null>(null);
  const total = game.cards.length;
  const card = game.cards[index];

  const decide = useCallback(
    (side: Side) => {
      if (!card || feedback) return;
      const ok = gradeSwipe(card, side);
      void Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
      playSound(ok ? "correct" : "wrong");
      if (ok) setCorrect((n) => n + 1);
      setFeedback({ ok, card });
    },
    [card, feedback],
  );

  const next = () => {
    setFeedback(null);
    if (index + 1 >= total) {
      onFinish({ score: correct / total, summary: `${correct} / ${total} cartes bien triées` });
    } else setIndex(index + 1);
  };

  return (
    <View style={styles.root}>
      <View style={styles.progress}>
        <ProgressBar value={(index + (feedback ? 1 : 0)) / total} height={10} accessibilityLabel="Cartes triées" />
      </View>
      <View style={styles.labels}>
        <Txt variant="label" color={c.accent} style={styles.flex}>
          ← {game.leftLabel}
        </Txt>
        <Txt variant="label" color={c.accent} style={[styles.flex, styles.right]}>
          {game.rightLabel} →
        </Txt>
      </View>

      <View style={styles.deck}>
        <View style={styles.stack}>
        {game.cards[index + 1] && !feedback && (
          <View style={[styles.card, styles.behind, { backgroundColor: c.surface, borderColor: c.line }]} />
        )}
        {card && !feedback && (
          <TopCard key={index} card={card} leftLabel={game.leftLabel} rightLabel={game.rightLabel} onDecide={decide} />
        )}
        {feedback && (
          <Animated.View
            entering={FadeInDown.springify().damping(15)}
            style={[
              styles.card,
              styles.feedback,
              { backgroundColor: feedback.ok ? c.tint : c.errorTint, borderColor: feedback.ok ? c.progress : c.error },
            ]}
            accessibilityLiveRegion="polite"
          >
            <IconText icon={feedback.ok ? "check" : "cross"} iconSize={28} variant="title" color={feedback.ok ? c.accent : c.errorDark}>
              {feedback.ok ? "Bien vu !" : "Raté !"}
            </IconText>
            <Txt variant="bodyBold">{feedback.card.text}</Txt>
            <Txt variant="label" color={feedback.ok ? c.accent : c.errorDark}>
              → {feedback.card.side === "left" ? game.leftLabel : game.rightLabel}
            </Txt>
            <Markdown variant="caption">{feedback.card.why}</Markdown>
          </Animated.View>
        )}
        </View>
      </View>

      {feedback ? (
        <Button label={index + 1 >= total ? "Voir mon score" : "Carte suivante"} onPress={next} />
      ) : (
        <View style={styles.buttons}>
          <Button
            label={`← ${game.leftLabel}`}
            accessibilityLabel={`Gauche : ${game.leftLabel}`}
            accessibilityHint="Range la carte à gauche, sans glisser"
            variant="secondary"
            onPress={() => decide("left")}
            style={styles.flex}
          />
          <Button
            label={`${game.rightLabel} →`}
            accessibilityLabel={`Droite : ${game.rightLabel}`}
            accessibilityHint="Range la carte à droite, sans glisser"
            variant="secondary"
            onPress={() => decide("right")}
            style={styles.flex}
          />
        </View>
      )}
    </View>
  );
}

interface TopCardProps {
  card: SwipeCard;
  leftLabel: string;
  rightLabel: string;
  onDecide: (side: Side) => void;
}

function TopCard({ card, leftLabel, rightLabel, onDecide }: TopCardProps) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const threshold = width * 0.28;
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  const pan = usePanGesture({
    onUpdate: (e) => {
      "worklet";
      x.value = e.translationX;
      y.value = e.translationY * 0.3;
    },
    onDeactivate: (e) => {
      "worklet";
      const side = swipeDecision(e.translationX, e.velocityX, threshold);
      if (side) {
        x.value = withTiming(side === "right" ? width * 1.3 : -width * 1.3, { duration: 220 }, (done) => {
          if (done) scheduleOnRN(onDecide, side);
        });
      } else {
        x.value = withSpring(0, { damping: 14 });
        y.value = withSpring(0, { damping: 14 });
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { rotate: `${interpolate(x.value, [-width, 0, width], [-14, 0, 14])}deg` },
    ],
  }));
  const leftTag = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-threshold, -20], [1, 0], Extrapolation.CLAMP),
  }));
  const rightTag = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [20, threshold], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[styles.card, styles.top, { backgroundColor: c.bg, borderColor: c.line }, cardStyle]}
        accessible
        accessibilityLabel={card.text}
        accessibilityHint={`Balaie vers le haut ou le bas pour choisir ${leftLabel} ou ${rightLabel}, ou utilise les boutons Gauche et Droite.`}
        accessibilityActions={[
          { name: "left", label: `Gauche : ${leftLabel}` },
          { name: "right", label: `Droite : ${rightLabel}` },
        ]}
        onAccessibilityAction={(e) => {
          const side = e.nativeEvent.actionName;
          if (side === "left" || side === "right") onDecide(side);
        }}
      >
        <Animated.View style={[styles.tag, styles.tagLeft, { borderColor: c.accent }, leftTag]}>
          <Txt style={[styles.tagText, { color: c.accent }]}>{leftLabel}</Txt>
        </Animated.View>
        <Animated.View style={[styles.tag, styles.tagRight, { borderColor: c.accent }, rightTag]}>
          <Txt style={[styles.tagText, { color: c.accent }]}>{rightLabel}</Txt>
        </Animated.View>
        <Txt variant="title" center>
          {card.text}
        </Txt>
        <Txt variant="caption" muted center importantForAccessibility="no">
          Glisse à gauche ou à droite, ou touche un bouton
        </Txt>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: space.lg },
  labels: { flexDirection: "row", gap: space.md },
  flex: { flex: 1 },
  right: { textAlign: "right" },
  progress: { height: 10, flexDirection: "row" },
  deck: { flex: 1, minHeight: 300, justifyContent: "center" },
  stack: { minHeight: 280 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 2,
    borderBottomWidth: 6,
    padding: space.xl,
    minHeight: 280,
  },
  top: { justifyContent: "center", gap: space.md },
  behind: { position: "absolute", left: 12, right: 12, top: 14, bottom: -12 },
  feedback: { gap: space.sm, justifyContent: "center" },
  tag: {
    position: "absolute",
    top: 16,
    borderWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: "60%",
  },
  tagLeft: { right: 16, transform: [{ rotate: "8deg" }] },
  tagRight: { left: 16, transform: [{ rotate: "-8deg" }] },
  tagText: { fontFamily: fonts.black, fontSize: 15 },
  buttons: { flexDirection: "row", gap: space.md },
});

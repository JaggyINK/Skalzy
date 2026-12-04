import * as Haptics from "expo-haptics";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Button } from "../../../components/Button";
import { Txt } from "../../../components/Txt";
import { readableOn } from "../../../theme/contrast";
import { FONT_SCALE, fonts, radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { SpeedRoundGame } from "../../../types/content";
import { shuffle } from "../../lesson/engine/shuffle";
import { answerSpeed, comboMultiplier, initialSpeedState, type SpeedState } from "../engine/speedRound";
import type { GameProps } from "./types";
import { playSound } from "../../../services/sounds";
import { IconText } from "../../../components/Icon";

/** Vert « Vrai » fixe : il doit se distinguer du rouge « Faux » quel que soit le thème. */

/** Chrono : vrai ou faux le plus vite possible, avec combo. */
export function SpeedRoundGameView({ game, onFinish }: GameProps<SpeedRoundGame>) {
  const c = useColors();
  const statements = useMemo(() => shuffle(game.statements), [game.statements]);
  const [state, setState] = useState<SpeedState>(initialSpeedState);
  const [secondsLeft, setSecondsLeft] = useState(game.durationSec);
  const finished = useRef(false);
  const timer = useSharedValue(1);
  const comboScale = useSharedValue(1);
  const flash = useSharedValue(0);

  const end = (final: SpeedState) => {
    if (finished.current) return;
    finished.current = true;
    onFinish({
      score: final.correct / statements.length,
      summary: `${final.correct} / ${statements.length} bonnes réponses · ${final.score} pts · meilleure série ${final.bestCombo}`,
    });
  };

  // Chrono : la barre s'anime sur le thread UI ; le décompte en secondes sert à l'affichage et à la fin.
  useEffect(() => {
    timer.value = withTiming(0, { duration: game.durationSec * 1000, easing: Easing.linear });
    const started = Date.now();
    const id = setInterval(() => {
      const left = Math.max(0, game.durationSec - Math.floor((Date.now() - started) / 1000));
      setSecondsLeft(left);
    }, 250);
    return () => clearInterval(id);
  }, [game.durationSec, timer]);

  // Effect Event : lit l'état le plus récent sans relancer l'effet à chaque réponse.
  const endOnTimeUp = useEffectEvent(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    end(state);
  });

  useEffect(() => {
    if (secondsLeft === 0) endOnTimeUp();
  }, [secondsLeft]);

  const answer = (value: boolean) => {
    if (finished.current) return;
    const statement = statements[state.index];
    if (!statement) return;
    const next = answerSpeed(state, statement.answer, value);
    setState(next);
    void Haptics.notificationAsync(next.lastCorrect ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    playSound(next.lastCorrect ? "correct" : "wrong");
    flash.value = withSequence(withTiming(next.lastCorrect ? 1 : -1, { duration: 80 }), withTiming(0, { duration: 260 }));
    if (next.lastCorrect && next.combo >= 2) {
      comboScale.value = withSequence(withTiming(1.35, { duration: 90 }), withSpring(1, { damping: 6 }));
    }
    if (next.index >= statements.length) end(next);
  };

  const timerStyle = useAnimatedStyle(() => ({ width: `${timer.value * 100}%` }));
  const flashStyle = useAnimatedStyle(() => ({
    opacity: Math.abs(flash.value) * 0.35,
    backgroundColor: flash.value >= 0 ? c.progress : c.error,
  }));
  const comboStyle = useAnimatedStyle(() => ({ transform: [{ scale: comboScale.value }] }));

  const statement = statements[state.index];
  const multiplier = comboMultiplier(state.combo);
  const urgent = secondsLeft <= 10;

  return (
    <View style={styles.root}>
      <View style={styles.topRow}>
        <IconText icon="stopwatch" iconSize={24} gap={4} style={[styles.time, { color: urgent ? c.error : c.ink }]} accessibilityLabel={`${secondsLeft} secondes restantes`}>
          {secondsLeft}s
        </IconText>
        <Animated.View style={[styles.combo, { backgroundColor: state.combo >= 3 ? c.streak : c.surface }, comboStyle]}>
          <IconText icon="flame" iconSize={18} gap={3} maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.comboText} color={state.combo >= 3 ? readableOn(c.streak) : c.muted}>
            ×{multiplier}
          </IconText>
        </Animated.View>
        <Txt style={styles.score} accessibilityLabel={`${state.score} points`}>
          {state.score} pts
        </Txt>
      </View>
      <View style={[styles.track, { backgroundColor: c.line }]} accessibilityElementsHidden>
        <Animated.View style={[styles.bar, { backgroundColor: urgent ? c.error : c.xp }, timerStyle]} />
      </View>

      <View style={styles.cardZone}>
        {statement && (
          <Animated.View
            key={state.index}
            entering={state.index === 0 ? FadeIn : SlideInRight.duration(160)}
            style={[styles.card, { backgroundColor: c.bg, borderColor: c.line }]}
          >
            <Txt variant="label" muted>
              {state.index + 1} / {statements.length}
            </Txt>
            <Txt variant="title" center accessibilityLiveRegion="polite">
              {statement.text}
            </Txt>
          </Animated.View>
        )}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, flashStyle]} />
      </View>

      <View style={styles.buttons}>
        <Button
          label="Faux"
          onPress={() => answer(false)}
          colorsOverride={{ face: c.error, edge: c.errorDark, text: c.onError }}
          style={styles.flex}
        />
        <Button
          label="Vrai"
          onPress={() => answer(true)}
          colorsOverride={{ face: c.success, edge: c.successDark, text: c.onColor }}
          style={styles.flex}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: space.lg },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  time: { fontFamily: fonts.black, fontSize: 22, minWidth: 90 },
  combo: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
  comboText: { fontFamily: fonts.black, fontSize: 16 },
  score: { fontFamily: fonts.black, fontSize: 20, minWidth: 90, textAlign: "right" },
  track: { height: 12, borderRadius: 6, overflow: "hidden" },
  bar: { height: "100%", borderRadius: 6 },
  cardZone: { flex: 1, minHeight: 260, justifyContent: "center" },
  card: { borderWidth: 2, borderBottomWidth: 6, borderRadius: radius.lg, padding: space.xl, gap: space.md, minHeight: 220, justifyContent: "center", alignItems: "center" },
  flash: { borderRadius: radius.lg },
  buttons: { flexDirection: "row", gap: space.md },
  flex: { flex: 1 },
});

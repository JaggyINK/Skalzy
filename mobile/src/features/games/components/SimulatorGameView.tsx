import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { AnimatedNumber } from "../../../components/AnimatedNumber";
import { Button } from "../../../components/Button";
import { Markdown } from "../../../components/Markdown";
import { Slider } from "../../../components/Slider";
import { Txt } from "../../../components/Txt";
import { fonts, radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { SimulatorGame } from "../../../types/content";
import { ContextCard } from "../../lesson/exercises/ContextCard";
import { compileSimulator, defaultValues, gaugeRatio, isInTarget, resultRange, type Values } from "../engine/simulator";
import type { GameProps } from "./types";
import { Icon, IconText } from "../../../components/Icon";

function decimalsFor(value: number): number {
  const abs = Math.abs(value);
  if (abs >= 100) return 0;
  if (abs >= 10) return 1;
  return 2;
}

function formatValue(value: number, unit: string): string {
  const text = value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  return unit ? `${text} ${unit}` : text;
}

/** Simulateur : curseurs, résultat recalculé en direct, jauge vers la cible. */
export function SimulatorGameView({ game, onFinish }: GameProps<SimulatorGame>) {
  const c = useColors();
  const evaluate = useMemo(() => compileSimulator(game), [game]);
  const range = useMemo(() => resultRange(game), [game]);
  const [values, setValues] = useState<Values>(() => defaultValues(game));
  const [hintShown, setHintShown] = useState(false);
  const [moves, setMoves] = useState(0);
  const result = evaluate(values);
  const reached = isInTarget(result, game.target);
  const wasReached = useRef(false);

  useEffect(() => {
    if (reached && !wasReached.current) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    wasReached.current = reached;
  }, [reached]);

  // Jauge : échelle sur la plage atteignable, cible bornée à cette plage.
  const scaleMin = range.min;
  const scaleMax = range.max;
  const targetStart = gaugeRatio(Math.max(game.target.min, scaleMin), scaleMin, scaleMax);
  const targetEnd = gaugeRatio(Math.min(game.target.max, scaleMax), scaleMin, scaleMax);
  const marker = useSharedValue(gaugeRatio(result, scaleMin, scaleMax));
  const gaugeWidth = useSharedValue(0);
  useEffect(() => {
    marker.value = withSpring(gaugeRatio(result, scaleMin, scaleMax), { damping: 12, stiffness: 140 });
  }, [result, scaleMin, scaleMax, marker]);
  const markerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: marker.value * gaugeWidth.value - 9 }] }));

  const finish = () =>
    onFinish({
      score: hintShown ? 0.7 : 1,
      summary: `${game.resultLabel} : ${formatValue(Number(result.toFixed(2)), game.resultUnit)}${hintShown ? " (avec un indice)" : ""}`,
    });

  return (
    <View style={styles.root}>
      <ContextCard text={game.context} />

      <View
        style={[styles.result, { backgroundColor: reached ? c.tint : c.surface, borderColor: reached ? c.progress : c.line }]}
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${game.resultLabel} : ${Number.isFinite(result) ? formatValue(Number(result.toFixed(2)), game.resultUnit) : "indéfini"}${reached ? ", objectif atteint" : ""}`}
      >
        <Txt variant="label" muted>
          {game.resultLabel}
        </Txt>
        {Number.isFinite(result) ? (
          <AnimatedNumber
            value={result}
            decimals={decimalsFor(result)}
            suffix={game.resultUnit ? ` ${game.resultUnit}` : ""}
            durationMs={350}
            style={styles.resultValue}
            color={reached ? c.accent : c.ink}
          />
        ) : (
          <Txt style={styles.resultValue}>—</Txt>
        )}
        <View style={styles.gaugeWrap} onLayout={(e) => (gaugeWidth.value = e.nativeEvent.layout.width)}>
          <View style={[styles.gauge, { backgroundColor: c.line }]}>
            <View
              style={[
                styles.target,
                {
                  left: `${targetStart * 100}%`,
                  width: `${Math.max(0.03, targetEnd - targetStart) * 100}%`,
                  backgroundColor: c.progress,
                },
              ]}
            />
          </View>
          <Animated.View style={[styles.marker, { backgroundColor: c.ink, borderColor: c.bg }, markerStyle]} />
        </View>
        <IconText icon="target" iconSize={18} gap={4} variant="caption" muted>
          Objectif : entre {formatValue(game.target.min, game.resultUnit)} et {formatValue(game.target.max, game.resultUnit)}
        </IconText>
      </View>

      {game.variables.map((variable) => (
        <View key={variable.id} style={styles.variable}>
          <View style={styles.variableHead}>
            <Txt variant="bodyBold" style={styles.flex}>
              {variable.label}
            </Txt>
            <Txt style={[styles.variableValue, { color: c.accent }]}>{formatValue(values[variable.id], variable.unit)}</Txt>
          </View>
          <Slider
            value={values[variable.id]}
            min={variable.min}
            max={variable.max}
            step={variable.step}
            accessibilityLabel={variable.label}
            accessibilityValueText={formatValue(values[variable.id], variable.unit)}
            onChange={(v) => {
              setMoves((m) => m + 1);
              setValues((prev) => ({ ...prev, [variable.id]: v }));
            }}
          />
        </View>
      ))}

      {reached ? (
        <Animated.View entering={FadeInDown.springify().damping(15)} style={[styles.success, { backgroundColor: c.tint, borderColor: c.progress }]}>
          <IconText icon="party" iconSize={26} variant="heading" color={c.accent}>
            Objectif atteint !
          </IconText>
          <Markdown variant="caption">{game.successText}</Markdown>
          <Button label="Terminer" onPress={finish} />
        </Animated.View>
      ) : hintShown ? (
        <Animated.View entering={FadeIn} style={[styles.hint, { backgroundColor: c.surface }]}>
          <Icon name="lightbulb" size={24} />
          <View style={styles.flex}>
            <Markdown variant="caption">{game.hint}</Markdown>
          </View>
        </Animated.View>
      ) : (
        moves >= 4 && <Button label="Un indice ?" variant="secondary" onPress={() => setHintShown(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  result: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm, alignItems: "center" },
  resultValue: { fontFamily: fonts.black, fontSize: 40, lineHeight: 48 },
  gaugeWrap: { alignSelf: "stretch", height: 24, justifyContent: "center" },
  gauge: { height: 12, borderRadius: 6, overflow: "hidden" },
  target: { position: "absolute", top: 0, bottom: 0, opacity: 0.85 },
  marker: { position: "absolute", left: 0, width: 18, height: 24, borderRadius: 6, borderWidth: 3 },
  variable: { gap: 2 },
  variableHead: { flexDirection: "row", alignItems: "baseline" },
  variableValue: { fontFamily: fonts.black, fontSize: 18 },
  flex: { flex: 1 },
  success: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  hint: { flexDirection: "row", alignItems: "flex-start", gap: space.sm, borderRadius: radius.md, padding: space.md },
});

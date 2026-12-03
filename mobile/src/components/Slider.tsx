import * as Haptics from "expo-haptics";
import { memo, useCallback, useEffect, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { HIT } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  accessibilityLabel: string;
  /** Texte lu par VoiceOver pour la valeur (avec l'unité). */
  accessibilityValueText: string;
}

const THUMB = 30;

function snap(value: number, min: number, max: number, step: number): number {
  "worklet";
  const clamped = Math.min(max, Math.max(min, value));
  if (step <= 0) return clamped;
  return Math.min(max, min + Math.round((clamped - min) / step) * step);
}

/** Curseur maison : glisser ou toucher la piste ; réglable au doigt et avec VoiceOver. */
export const Slider = memo(function Slider({
  value,
  min,
  max,
  step,
  onChange,
  accessibilityLabel,
  accessibilityValueText,
}: SliderProps) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const trackWidth = useSharedValue(0);
  const ratio = useSharedValue((value - min) / (max - min || 1));
  const lastValue = useSharedValue(value);

  // Valeur pilotée de l'extérieur (réinitialisation, VoiceOver).
  useEffect(() => {
    ratio.value = (value - min) / (max - min || 1);
    lastValue.value = value;
  }, [value, min, max, ratio, lastValue]);

  const emit = useCallback(
    (next: number) => {
      void Haptics.selectionAsync();
      onChange(next);
    },
    [onChange],
  );

  const updateFromX = (x: number) => {
    "worklet";
    if (trackWidth.value <= 0) return;
    const r = Math.min(1, Math.max(0, x / trackWidth.value));
    const next = snap(min + r * (max - min), min, max, step);
    ratio.value = (next - min) / (max - min || 1);
    if (Math.abs(next - lastValue.value) > step / 1000) {
      lastValue.value = next;
      scheduleOnRN(emit, next);
    }
  };

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      "worklet";
      updateFromX(e.x - THUMB / 2);
    },
    onUpdate: (e) => {
      "worklet";
      updateFromX(e.x - THUMB / 2);
    },
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width - THUMB;
    setWidth(w);
    trackWidth.value = w;
  };

  const fill = useAnimatedStyle(() => ({ width: ratio.value * trackWidth.value + THUMB / 2 }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: ratio.value * trackWidth.value }] }));

  const decimals = (String(step).split(".")[1] ?? "").length;
  const nudge = (dir: 1 | -1) => {
    const next = Number(snap(value + dir * step, min, max, step).toFixed(decimals));
    if (next !== value) emit(next);
  };

  return (
    <GestureDetector gesture={pan}>
      <View
        style={styles.hit}
        onLayout={onLayout}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ text: accessibilityValueText }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === "increment" ? 1 : -1)}
      >
        <View style={[styles.track, { backgroundColor: c.line }]}>
          <Animated.View style={[styles.fill, { backgroundColor: c.primary }, fill]} />
        </View>
        {width > 0 && (
          <Animated.View
            style={[styles.thumb, { backgroundColor: c.bg, borderColor: c.primary, shadowColor: c.ink }, thumb]}
          />
        )}
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  hit: { height: HIT, justifyContent: "center" },
  track: { height: 10, borderRadius: 5, marginHorizontal: THUMB / 2 - 4, overflow: "hidden" },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 5 },
  thumb: {
    position: "absolute",
    left: 0,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 4,
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
});

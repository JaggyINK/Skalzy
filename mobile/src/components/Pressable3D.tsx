import { type ReactNode, useCallback } from "react";
import { Pressable, type PressableProps, type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { DEPTH, radius } from "../theme/tokens";

interface Pressable3DProps extends Omit<PressableProps, "style" | "children"> {
  face: string;
  edge: string;
  border?: string;
  borderWidth?: number;
  depth?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * Surface « 3D » façon Duolingo : une bordure basse plus foncée
 * qui s'écrase quand on appuie (animation sur le thread UI).
 */
export function Pressable3D({
  face,
  edge,
  border,
  borderWidth = 0,
  depth = DEPTH,
  borderRadius = radius.md,
  style,
  faceStyle,
  disabled,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: Pressable3DProps) {
  const pressed = useSharedValue(0);

  const handleIn = useCallback<NonNullable<PressableProps["onPressIn"]>>(
    (e) => {
      pressed.value = withTiming(1, { duration: 60 });
      onPressIn?.(e);
    },
    [onPressIn, pressed],
  );
  const handleOut = useCallback<NonNullable<PressableProps["onPressOut"]>>(
    (e) => {
      pressed.value = withTiming(0, { duration: 110 });
      onPressOut?.(e);
    },
    [onPressOut, pressed],
  );

  const faceAnim = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * depth }] }));

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={handleIn}
      onPressOut={handleOut}
      style={[{ paddingBottom: depth, borderRadius }, style]}
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { top: depth, backgroundColor: edge, borderRadius }]}
      />
      <Animated.View
        style={[
          { backgroundColor: face, borderRadius, borderColor: border ?? face, borderWidth },
          faceStyle,
          faceAnim,
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

// Toast : court message de résultat en bas de l'écran, au-dessus de n'importe quel écran poussé.
// `showToast` s'appelle de partout (hors rendu) ; <ToastHost /> est monté une fois à la racine.
import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";

import { useReduceMotion } from "../hooks/useReduceMotion";
import { SHADOW } from "../theme/themes";
import { radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { Txt } from "./Txt";
import { Icon, type IconName } from "./Icon";

export type ToastTone = "success" | "info" | "error";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastState {
  current: ToastItem | null;
  show: (message: string, tone: ToastTone) => void;
  hide: (id: number) => void;
}

let nextId = 1;

export const useToast = create<ToastState>()((set) => ({
  current: null,
  show: (message, tone) => set({ current: { id: nextId++, message, tone } }),
  hide: (id) => set((s) => (s.current?.id === id ? { current: null } : s)),
}));

/** Affiche un toast (remplace celui en cours). */
export function showToast(message: string, tone: ToastTone = "success"): void {
  useToast.getState().show(message, tone);
}

const VISIBLE_MS = 2800;
const ICONS: Record<ToastTone, IconName> = { success: "check", info: "lightbulb", error: "warning" };

export function ToastHost() {
  const current = useToast((s) => s.current);
  if (!current) return null;
  return <ToastView key={current.id} item={current} />;
}

function ToastView({ item }: { item: ToastItem }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const hide = useToast((s) => s.hide);

  useEffect(() => {
    void Haptics.notificationAsync(
      item.tone === "error" ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success,
    );
    AccessibilityInfo.announceForAccessibility(item.message);
    const timer = setTimeout(() => hide(item.id), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [item, hide]);

  const accent = item.tone === "error" ? c.error : item.tone === "success" ? c.success : c.gem;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View
        entering={reduceMotion ? FadeIn.duration(150) : FadeInDown.springify().damping(16)}
        exiting={reduceMotion ? FadeOut.duration(150) : FadeOutDown.duration(200)}
        style={[styles.wrap, { bottom: insets.bottom + space.xl }]}
      >
        <Pressable
          onPress={() => hide(item.id)}
          accessibilityRole="alert"
          accessibilityHint="Touche pour fermer"
          style={[styles.card, { backgroundColor: c.inverseBg, borderColor: accent }]}
        >
          <Icon name={ICONS[item.tone]} size={26} />
          <Txt variant="bodyBold" color={c.inverseInk} style={styles.flex}>
            {item.message}
          </Txt>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: space.lg, right: space.lg },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 2,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    shadowColor: SHADOW,
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  flex: { flex: 1 },
});

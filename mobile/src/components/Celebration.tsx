import { type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PuffyPose } from "../mascot/getPuffy";
import { readableOn } from "../theme/contrast";
import { fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { AnimatedNumber } from "./AnimatedNumber";
import { TrophyCelebration } from "../features/motivation/TrophyCelebration";
import { Confetti } from "./Confetti";
import { Puffy } from "./Puffy";
import { Txt } from "./Txt";
import { Icon, type IconName } from "./Icon";

export interface CelebrationStat {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  icon: IconName;
  color: string;
}

interface CelebrationProps {
  title: string;
  subtitle: string;
  pose: PuffyPose;
  confetti: boolean;
  stats: CelebrationStat[];
  actions: ReactNode;
  children?: ReactNode;
}

/** Écran de fin (leçon, quiz, mini-jeu) : Puffy, confettis, compteurs animés. */
export function Celebration({ title, subtitle, pose, confetti, stats, actions, children }: CelebrationProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.md }]}>
      <View style={styles.body}>
        <Animated.View entering={ZoomIn.springify().damping(12)}>
          <Puffy size={200} pose={pose} reactKey={1} accessibilityLabel="Puffy" />
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(150)} style={styles.texts}>
          <Txt variant="display" center color={c.accent} accessibilityRole="header">
            {title}
          </Txt>
          <Txt variant="body" muted center>
            {subtitle}
          </Txt>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(300)} style={styles.stats}>
          {stats.map((stat, i) => (
            <View
              key={stat.label}
              style={[styles.stat, { borderColor: stat.color }]}
              accessible
              accessibilityLabel={`${stat.label} : ${stat.prefix ?? ""}${stat.value}${stat.suffix ?? ""}`}
            >
              <View style={[styles.statHead, { backgroundColor: stat.color }]}>
                <Txt variant="label" color={readableOn(stat.color)} numberOfLines={1}>
                  {stat.label}
                </Txt>
              </View>
              <View style={[styles.statBody, { backgroundColor: c.bg }]}>
                <View style={styles.statRow}>
                  <Icon name={stat.icon} size={24} />
                  <AnimatedNumber
                    value={stat.value}
                    prefix={stat.prefix}
                    suffix={stat.suffix}
                    delayMs={450 + i * 150}
                    style={styles.statValue}
                    color={stat.color}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  />
                </View>
              </View>
            </View>
          ))}
        </Animated.View>
        {children}
      </View>
      <View style={styles.actions}>{actions}</View>
      {confetti && <Confetti />}
      {/* Les écrans de fin sont des modales natives : la célébration des trophées s'affiche ici. */}
      <TrophyCelebration />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space.xl },
  body: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.xl },
  texts: { gap: space.sm, alignItems: "center" },
  stats: { flexDirection: "row", gap: space.md, alignSelf: "stretch" },
  stat: { flex: 1, borderWidth: 2, borderRadius: radius.md, overflow: "hidden" },
  statHead: { paddingVertical: 4, paddingHorizontal: 4, alignItems: "center" },
  statBody: { paddingVertical: space.md, alignItems: "center" },
  statRow: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%", paddingHorizontal: 4 },
  statValue: { flexShrink: 1, fontFamily: fonts.black, fontSize: 20, lineHeight: 26 },
  actions: { gap: space.sm },
});

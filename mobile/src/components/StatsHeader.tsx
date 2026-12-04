import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { LivesPill } from "../features/lives/LivesPill";
import { GemsPill } from "../features/motivation/GemsPill";
import { useStats } from "../hooks/useStats";
import { useColors } from "../theme/useTheme";
import { StatPill } from "./StatPill";

const openStreak = () => router.push("/sheets/streak");
const openXp = () => router.push("/sheets/xp");

/** Série, XP, gemmes et vies de l'apprenant (∞ avec des vies illimitées ou Pro). Chaque pastille ouvre son menu. */
export function StatsHeader() {
  const c = useColors();
  const { streak, xp } = useStats();
  return (
    <View style={styles.row}>
      <StatPill
        icon="flame"
        value={streak}
        color={streak > 0 ? c.streak : c.muted}
        accessibilityLabel={`Série : ${streak} jour${streak > 1 ? "s" : ""}`}
        accessibilityHint="Ouvre le détail de ta série, le calendrier et le rappel"
        onPress={openStreak}
      />
      <StatPill
        icon="bolt"
        value={xp}
        color={c.xp}
        accessibilityLabel={`${xp} points d'expérience`}
        accessibilityHint="Ouvre le détail de tes XP, de ton objectif du jour et de ta ligue"
        onPress={openXp}
      />
      <GemsPill />
      <LivesPill />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", zIndex: 5 },
});

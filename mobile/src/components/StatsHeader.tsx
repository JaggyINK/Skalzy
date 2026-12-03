import { StyleSheet, View } from "react-native";

import { LivesPill } from "../features/lives/LivesPill";
import { useStats } from "../hooks/useStats";
import { useColors } from "../theme/useTheme";
import { StatPill } from "./StatPill";

/** Série 🔥, XP ⚡ et vies ❤️ de l'apprenant (∞ pendant l'énergie ou avec Pro). */
export function StatsHeader() {
  const c = useColors();
  const { streak, xp } = useStats();
  return (
    <View style={styles.row}>
      <StatPill icon="🔥" value={streak} color={streak > 0 ? c.streak : c.muted} accessibilityLabel={`Série : ${streak} jour${streak > 1 ? "s" : ""}`} />
      <StatPill icon="⚡" value={xp} color={c.xp} accessibilityLabel={`${xp} points d'expérience`} />
      <LivesPill />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", zIndex: 5 },
});

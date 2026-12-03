import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { ModuleArt } from "../../components/ModuleArt";
import { Pressable3D } from "../../components/Pressable3D";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { Module } from "../../types/content";

interface ModuleCardProps {
  module: Module;
  completion: number;
  locked: boolean;
  hasBadge: boolean;
  isCurrent: boolean;
  onPress: (id: string) => void;
}

/** Carte module de la grille d'accueil : illustration, titre, progression, cadenas. */
export const ModuleCard = memo(function ModuleCard({ module, completion, locked, hasBadge, isCurrent, onPress }: ModuleCardProps) {
  const c = useColors();
  const pct = Math.round(completion * 100);
  const status = locked ? "verrouillé, réservé à Skalzy Pro" : hasBadge ? "badge obtenu" : `${pct} % terminé`;
  return (
    <Pressable3D
      accessibilityRole="button"
      accessibilityLabel={`Module ${module.order} : ${module.title}, ${status}`}
      accessibilityHint="Ouvre le module"
      onPress={() => onPress(module.id)}
      face={isCurrent ? c.tint : c.bg}
      edge={isCurrent ? c.primaryDark : c.line}
      border={isCurrent ? c.primary : c.line}
      borderWidth={2}
      borderRadius={radius.lg}
      faceStyle={styles.face}
    >
      <View style={styles.artWrap}>
        <ModuleArt module={module} size={84} dimmed={locked} />
        {(locked || hasBadge) && (
          <View style={[styles.badge, { backgroundColor: locked ? c.surface : c.xp, borderColor: c.bg }]}>
            <Txt style={styles.badgeIcon}>{locked ? "🔒" : "🏅"}</Txt>
          </View>
        )}
      </View>
      <Txt variant="label" muted style={styles.order}>
        Module {module.order}
      </Txt>
      <Txt variant="bodyBold" numberOfLines={2} style={styles.title} muted={locked}>
        {module.title}
      </Txt>
      <View style={styles.progressRow}>
        <ProgressBar value={completion} height={8} accessibilityLabel={`${pct} % du module`} />
        <Txt variant="caption" muted style={styles.pct}>
          {pct}%
        </Txt>
      </View>
    </Pressable3D>
  );
});

const styles = StyleSheet.create({
  face: { padding: space.md, gap: 4, minHeight: 196 },
  artWrap: { alignSelf: "center", marginBottom: space.xs },
  badge: {
    position: "absolute",
    right: -6,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeIcon: { fontSize: 14, lineHeight: 18 },
  order: { fontSize: 11 },
  title: { flexGrow: 1, fontSize: 15, lineHeight: 20 },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  pct: { fontSize: 12, minWidth: 34, textAlign: "right" },
});

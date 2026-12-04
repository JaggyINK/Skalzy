import { StyleSheet, View } from "react-native";

import { Button } from "../../components/Button";
import { ModuleArt } from "../../components/ModuleArt";
import { ProgressBar } from "../../components/ProgressBar";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import type { PuffyPose } from "../../mascot/getPuffy";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { Module } from "../../types/content";
import { IconText } from "../../components/Icon";

interface ContinueCardProps {
  module: Module;
  lessonsDone: number;
  nextLessonTitle?: string;
  puffyPose: PuffyPose;
  xpToday: number;
  dailyGoal: number;
  onContinue: () => void;
}

/** Carte « Continuer » : module en cours + Puffy + objectif du jour. */
export function ContinueCard({ module, lessonsDone, nextLessonTitle, puffyPose, xpToday, dailyGoal, onContinue }: ContinueCardProps) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.tint, borderColor: c.line }]}>
      <View style={styles.row}>
        <Puffy size={76} pose={puffyPose} />
        <View style={styles.text}>
          <Txt variant="label" color={c.accent}>
            {lessonsDone === 0 ? "Pour commencer" : "Continue"}
          </Txt>
          <Txt variant="heading" numberOfLines={2}>
            {module.title}
          </Txt>
          <Txt variant="caption" muted numberOfLines={1}>
            {nextLessonTitle ? `Ensuite : ${nextLessonTitle}` : "Toutes les leçons sont faites !"}
          </Txt>
        </View>
        <ModuleArt module={module} size={56} />
      </View>
      <View style={styles.goal}>
        <IconText icon="target" iconSize={18} gap={4} variant="caption" muted>
          Objectif du jour
        </IconText>
        <ProgressBar
          value={xpToday / dailyGoal}
          height={10}
          color={c.xp}
          accessibilityLabel={`Objectif du jour : ${xpToday} sur ${dailyGoal} XP`}
        />
        <Txt variant="caption" muted>
          {Math.min(xpToday, dailyGoal)}/{dailyGoal} XP
        </Txt>
      </View>
      <Button label={nextLessonTitle ? "Continuer" : "Voir le module"} onPress={onContinue} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg, gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  text: { flex: 1, gap: 2 },
  goal: { flexDirection: "row", alignItems: "center", gap: space.sm },
});

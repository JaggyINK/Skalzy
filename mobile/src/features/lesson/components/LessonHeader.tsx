import { StyleSheet, View } from "react-native";

import { IconButton } from "../../../components/IconButton";
import { ProgressBar } from "../../../components/ProgressBar";
import { space } from "../../../theme/tokens";
import { LivesPill } from "../../lives/LivesPill";

interface LessonHeaderProps {
  progress: number;
  onQuit: () => void;
  quitLabel?: string;
}

export function LessonHeader({ progress, onQuit, quitLabel = "Quitter la leçon" }: LessonHeaderProps) {
  return (
    <View style={styles.row}>
      <IconButton symbol="xmark" onPress={onQuit} accessibilityLabel={quitLabel} />
      <ProgressBar value={progress} accessibilityLabel="Progression" />
      <LivesPill />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.sm, paddingRight: space.md, zIndex: 5 },
});

import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../../../components/IconButton";
import { Txt } from "../../../components/Txt";
import { LessonPlayer } from "../../../features/lesson/LessonPlayer";
import { QUIZ_ID, resolveLessonSource } from "../../../features/lesson/useLessonSession";
import { usePlayGuard } from "../../../hooks/usePlayGuard";
import { goBack } from "../../../features/navigation/goBack";

export default function LessonScreen() {
  const { moduleId, lessonId } = useLocalSearchParams<{ moduleId: string; lessonId: string }>();
  const source = useMemo(() => resolveLessonSource(moduleId, lessonId), [moduleId, lessonId]);
  const insets = useSafeAreaInsets();
  // Lien direct (Safari, notification…) : paywall ou écran du module si le contenu n'est pas ouvert.
  const guard = usePlayGuard(moduleId, source ? { kind: lessonId === QUIZ_ID ? "quiz" : "lesson" } : null);

  if (!source) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <IconButton symbol="xmark" onPress={() => goBack()} accessibilityLabel="Fermer" />
        <Txt center>Leçon introuvable.</Txt>
      </View>
    );
  }
  return guard ?? <LessonPlayer source={source} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../../../components/IconButton";
import { Txt } from "../../../components/Txt";
import { LessonPlayer } from "../../../features/lesson/LessonPlayer";
import { resolveLessonSource } from "../../../features/lesson/useLessonSession";

export default function LessonScreen() {
  const { moduleId, lessonId } = useLocalSearchParams<{ moduleId: string; lessonId: string }>();
  const source = useMemo(() => resolveLessonSource(moduleId, lessonId), [moduleId, lessonId]);
  const insets = useSafeAreaInsets();

  if (!source) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <IconButton symbol="xmark" onPress={() => router.back()} accessibilityLabel="Fermer" />
        <Txt center>Leçon introuvable.</Txt>
      </View>
    );
  }
  return <LessonPlayer source={source} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

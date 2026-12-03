import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { LessonPlayer } from "../features/lesson/LessonPlayer";
import { reviewSource } from "../features/lesson/useLessonSession";
import { REVIEW_SIZE } from "../lib/gamification";
import { buildReview } from "../lib/review";
import { useProgress } from "../store/progressStore";
import { space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

/** Révision : 5 exercices déjà vus (ratés en priorité), avec le lecteur de leçon. */
export default function ReviewScreen() {
  // Tirage figé à l'ouverture : la session ne change pas quand le store bouge.
  const [source] = useState(() => {
    const { completedLessons, missedExercises } = useProgress.getState();
    return reviewSource(buildReview(completedLessons, missedExercises));
  });
  const c = useColors();
  const insets = useSafeAreaInsets();

  if (source.exercises.length < REVIEW_SIZE) {
    return (
      <View style={[styles.empty, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.body}>
          <Puffy size={160} pose="reflechit" />
          <Txt variant="title" center accessibilityRole="header">
            Pas encore de révision
          </Txt>
          <Txt variant="body" muted center>
            Termine une leçon : ses exercices serviront à tes révisions.
          </Txt>
        </View>
        <Button label="Retour" onPress={() => router.back()} />
      </View>
    );
  }
  return <LessonPlayer source={source} />;
}

const styles = StyleSheet.create({
  empty: { flex: 1, paddingHorizontal: space.xl },
  body: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md },
});

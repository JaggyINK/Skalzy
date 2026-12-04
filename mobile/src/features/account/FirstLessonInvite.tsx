import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { Txt } from "../../components/Txt";
import { isSupabaseConfigured } from "../../services/supabase/config";
import { useAccount } from "../../store/accountStore";
import { useProgress } from "../../store/progressStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon } from "../../components/Icon";

/**
 * Invitation douce, une seule fois, à la fin de la 1re leçon d'un invité :
 * « Sauvegarde ta progression ». Pas de blocage, on peut l'ignorer.
 */
export function FirstLessonInvite() {
  const c = useColors();
  const signedIn = useAccount((s) => s.userId !== null);
  const seen = useAccount((s) => s.invitePromptSeen);
  const markSeen = useAccount((s) => s.markInvitePromptSeen);
  const lessons = useProgress((s) => Object.keys(s.completedLessons).length);
  // Décidé au montage : l'invitation reste visible sur cet écran même une fois marquée « vue ».
  const [visible] = useState(() => isSupabaseConfigured && !signedIn && !seen && lessons >= 1);

  useEffect(() => {
    if (visible) markSeen();
  }, [visible, markSeen]);

  if (!visible || signedIn) return null;

  return (
    <Animated.View entering={FadeInDown.delay(900).duration(350)} style={styles.wrap}>
      <Pressable
        onPress={() => router.push("/account")}
        accessibilityRole="button"
        accessibilityLabel="Première leçon dans la poche ! Crée ton compte pour sauvegarder ta progression"
        style={({ pressed }) => [styles.card, { backgroundColor: c.tint, borderColor: c.primary }, pressed && styles.pressed]}
      >
        <Icon name="cloud" size={36} />
        <View style={styles.texts}>
          <Txt variant="bodyBold">Première leçon dans la poche !</Txt>
          <Txt variant="caption" muted>
            Crée ton compte pour ne jamais perdre ta progression.
          </Txt>
        </View>
        <Txt variant="label" color={c.accent}>
          Créer ›
        </Txt>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch" },
  card: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md },
  texts: { flex: 1, gap: 2 },
  pressed: { opacity: 0.85 },
});

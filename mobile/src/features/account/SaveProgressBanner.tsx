import { router } from "expo-router";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";

import { IconButton } from "../../components/IconButton";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { useNow } from "../../hooks/useNow";
import { isSupabaseConfigured } from "../../services/supabase/config";
import { useAccount } from "../../store/accountStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

interface SaveProgressBannerProps {
  /** Affiche une croix pour masquer la bannière quelques jours. */
  dismissible?: boolean;
  style?: StyleProp<ViewStyle>;
}

const HIDE_FOR_MS = 3 * 24 * 60 * 60 * 1000;

/** « Sauvegarde ta progression » : invitation douce à créer un compte, pour les invités. */
export function SaveProgressBanner({ dismissible = false, style }: SaveProgressBannerProps) {
  const c = useColors();
  const signedIn = useAccount((s) => s.userId !== null);
  const dismissedAt = useAccount((s) => s.bannerDismissedAt);
  const dismiss = useAccount((s) => s.dismissBanner);
  const now = useNow(60_000);
  const hidden = dismissible && dismissedAt !== null && now - dismissedAt < HIDE_FOR_MS;

  if (!isSupabaseConfigured || signedIn || hidden) return null;

  return (
    <Animated.View entering={FadeInDown.duration(300)} exiting={FadeOut.duration(150)} style={style}>
      <Pressable
        onPress={() => router.push("/account")}
        accessibilityRole="button"
        accessibilityLabel="Sauvegarde ta progression. Créer mon compte gratuit"
        style={({ pressed }) => [styles.card, { backgroundColor: c.tint, borderColor: c.primary }, pressed && styles.pressed]}
      >
        <Puffy size={52} pose="bravo" float={false} />
        <View style={styles.texts}>
          <Txt variant="bodyBold">💾 Sauvegarde ta progression</Txt>
          <Txt variant="caption" muted>
            Crée ton compte gratuit : tes XP et ta série te suivent sur tous tes appareils.
          </Txt>
        </View>
        {dismissible ? (
          <IconButton symbol="xmark" size={14} onPress={() => dismiss(Date.now())} accessibilityLabel="Masquer pour l'instant" />
        ) : (
          <Txt variant="bodyBold" color={c.accent}>
            ›
          </Txt>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 2,
    borderRadius: radius.lg,
    paddingVertical: space.md,
    paddingLeft: space.md,
    paddingRight: space.xs,
  },
  texts: { flex: 1, gap: 2 },
  pressed: { opacity: 0.85 },
});

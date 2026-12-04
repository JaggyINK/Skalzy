import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "../../components/Txt";
import { badgeLabel } from "../../lib/alerts";
import { useAccount } from "../../store/accountStore";
import { useSocial } from "../../store/socialStore";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon } from "../../components/Icon";

/** Entrée « Amis » du profil, avec le nombre de demandes reçues. */
export function FriendsProfileRow() {
  const c = useColors();
  const signedIn = useAccount((s) => s.userId !== null);
  const friends = useSocial((s) => s.feed.filter((f) => !f.isMe).length);
  const incoming = useSocial((s) => s.requests.incoming.length);
  const detail = !signedIn
    ? "Crée ton compte pour ajouter tes amis"
    : incoming > 0
      ? `${incoming} demande${incoming > 1 ? "s" : ""} en attente`
      : friends > 0
        ? `${friends} ami${friends > 1 ? "s" : ""} · séries et XP de la semaine`
        : "Ajoute tes amis par pseudo ou code ami";

  return (
    <Pressable
      onPress={() => router.push("/friends")}
      accessibilityRole="button"
      accessibilityLabel={`Amis. ${detail}`}
      style={({ pressed }) => [styles.row, { borderColor: c.line }, pressed && { backgroundColor: c.surface }]}
    >
      <Icon name="handshake" size={32} />
      <View style={styles.flex}>
        <Txt variant="bodyBold">Amis</Txt>
        <Txt variant="caption" muted numberOfLines={1}>
          {detail}
        </Txt>
      </View>
      {incoming > 0 && (
        <View style={[styles.badge, { backgroundColor: c.error }]}>
          <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.badgeText} color={c.onError}>
            {badgeLabel(incoming)}
          </Txt>
        </View>
      )}
      <Txt variant="bodyBold" muted>
        ›
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.lg, minHeight: 64 },
  flex: { flex: 1 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  badgeText: { fontFamily: fonts.black, fontSize: 13, lineHeight: 17 },
});

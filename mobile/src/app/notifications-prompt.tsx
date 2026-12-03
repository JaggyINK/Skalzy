import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { NotificationPreview } from "../features/notifications/NotificationPreview";
import { useNotificationPermission } from "../features/notifications/useNotificationPermission";
import { useStats } from "../hooks/useStats";
import { space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

// Revient à l'écran qui a lancé la leçon (comme la fin de leçon).
const goNext = () => (router.canGoBack() ? router.back() : router.replace("/learn"));

/**
 * Explication de Puffy avant la demande système iOS (montrée après la 1re leçon, puis au plus tous les 7 jours
 * après un refus). Si iOS a déjà refusé, le bouton ouvre les Réglages.
 */
export default function NotificationsPrompt() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { streak } = useStats();
  const { canAskAgain, status, ask, decline, openSettings } = useNotificationPermission();
  const [busy, setBusy] = useState(false);
  const blockedByIos = status === "denied" && !canAskAgain;

  const accept = async () => {
    if (blockedByIos) {
      decline();
      openSettings();
      goNext();
      return;
    }
    setBusy(true);
    await ask();
    setBusy(false);
    goNext();
  };

  const later = () => {
    decline();
    goNext();
  };

  const days = Math.max(1, streak);

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top, paddingBottom: insets.bottom + space.md }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(350)} style={styles.hero}>
          <Puffy size={170} pose="bravo" accessibilityLabel="Puffy, tout content" />
          <Txt variant="title" center accessibilityRole="header">
            Je peux te rappeler ta série ?
          </Txt>
          <Txt variant="body" muted center>
            Un petit signe le soir si ta série est en danger, et quand tes vies sont rechargées. Jamais plus de 2 par jour, et
            rien la nuit. Promis.
          </Txt>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(150).duration(350)} style={styles.preview}>
          <NotificationPreview
            title={`Ta série de ${days} jour${days > 1 ? "s" : ""} tremble 🔥`}
            body="Une leçon avant minuit et elle est sauvée. Je compte sur toi !"
          />
          <Txt variant="caption" muted center>
            Tu choisis quoi et à quelle heure dans ton profil.
          </Txt>
        </Animated.View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          label={blockedByIos ? "Ouvrir les Réglages iOS" : busy ? "Un instant…" : "Oui, rappelle-moi"}
          onPress={() => void accept()}
          disabled={busy}
          accessibilityHint={blockedByIos ? "Les notifications sont coupées dans les Réglages iOS" : "Affiche la demande d'autorisation d'iOS"}
        />
        <Button label="Pas maintenant" variant="ghost" onPress={later} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: space.xl, paddingVertical: space.lg, gap: space.xl },
  hero: { alignItems: "center", gap: space.md },
  preview: { gap: space.sm },
  footer: { paddingHorizontal: space.xl, gap: space.sm },
});

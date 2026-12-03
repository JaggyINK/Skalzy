import { router } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../../components/IconButton";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import type { PuffyPose } from "../../mascot/getPuffy";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { useCloseAccount } from "./useCloseAccount";

interface AuthScaffoldProps {
  title: string;
  subtitle?: string;
  pose?: PuffyPose;
  puffySize?: number;
  /** Premier écran de la feuille : croix ; sinon flèche retour. */
  root?: boolean;
  /** Message global (erreur réseau, compte non configuré). */
  banner?: string | null;
  children: ReactNode;
  footer?: ReactNode;
}

/** Mise en page des écrans de compte : Puffy, titre, formulaire qui remonte avec le clavier. */
export function AuthScaffold({ title, subtitle, pose = "base", puffySize = 120, root = false, banner, children, footer }: AuthScaffoldProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const close = useCloseAccount();

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: c.bg }]}>
      {/* En feuille modale l'encart du haut vaut 0 ; affiché en plein écran (lien direct), il évite la barre d'état. */}
      <View style={[styles.nav, { paddingTop: insets.top + space.sm }]}>
        {root ? (
          <IconButton symbol="xmark" onPress={close} accessibilityLabel="Fermer" />
        ) : (
          <IconButton symbol="chevron.left" onPress={() => router.back()} accessibilityLabel="Retour" />
        )}
      </View>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xl }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(300)} style={styles.hero}>
          <Puffy size={puffySize} pose={pose} />
          <Txt variant="title" center accessibilityRole="header">
            {title}
          </Txt>
          {subtitle ? (
            <Txt variant="body" muted center>
              {subtitle}
            </Txt>
          ) : null}
        </Animated.View>
        {banner ? (
          <Animated.View
            entering={FadeInDown.duration(200)}
            style={[styles.banner, { backgroundColor: c.errorTint, borderColor: c.error }]}
            accessibilityLiveRegion="polite"
          >
            <Txt variant="caption" color={c.errorDark}>
              {banner}
            </Txt>
          </Animated.View>
        ) : null}
        <Animated.View entering={FadeInDown.delay(80).duration(300)} style={styles.body}>
          {children}
        </Animated.View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { paddingHorizontal: space.sm, flexDirection: "row" },
  scroll: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  hero: { alignItems: "center", gap: space.sm },
  banner: { borderWidth: 2, borderRadius: radius.md, padding: space.md },
  body: { gap: space.md },
  footer: { gap: space.sm, marginTop: "auto" },
});

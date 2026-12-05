import { type ReactNode, useEffect } from "react";
import { AccessibilityInfo, KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../../components/IconButton";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import type { PuffyPose } from "../../mascot/getPuffy";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { useCloseAccount } from "./useCloseAccount";
import { goBack } from "../navigation/goBack";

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
  // VoiceOver (iOS) : le message d'erreur est annoncé (accessibilityLiveRegion n'existe que sur Android).
  useEffect(() => {
    if (banner) AccessibilityInfo.announceForAccessibility(banner);
  }, [banner]);
  const c = useColors();
  const insets = useSafeAreaInsets();
  const close = useCloseAccount();

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: c.bg }]}>
      {/*
        Encart du haut mesuré par la vue native (et non par le contexte, qui peut valoir 0 dans la pile
        imbriquée de la modale) : 0 en feuille, hauteur de la barre d'état en plein écran.
      */}
      <SafeAreaView edges={["top"]} style={styles.nav}>
        {root ? (
          <IconButton symbol="xmark" onPress={close} accessibilityLabel="Fermer" />
        ) : (
          <IconButton symbol="chevron.left" onPress={() => goBack()} accessibilityLabel="Retour" />
        )}
      </SafeAreaView>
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
  nav: { paddingHorizontal: space.sm, paddingTop: space.sm, flexDirection: "row" },
  scroll: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  hero: { alignItems: "center", gap: space.sm },
  banner: { borderWidth: 2, borderRadius: radius.md, padding: space.md },
  body: { gap: space.md },
  footer: { gap: space.sm, marginTop: "auto" },
});

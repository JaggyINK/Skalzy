import * as Haptics from "expo-haptics";
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { ScrollView, Share, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedNumber } from "../components/AnimatedNumber";
import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Puffy } from "../components/Puffy";
import { ReferralCodeInput } from "../components/ReferralCodeInput";
import { Txt } from "../components/Txt";
import { useNow } from "../hooks/useNow";
import { REFEREE_BONUS_DAYS, referralLink, shareMessage } from "../lib/referral";
import { __simulateReferralSignup } from "../services/referrals";
import { useEntitlements } from "../store/entitlementsStore";
import { fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

/** Parrainage : code personnel, partage, filleuls = jours Pro offerts. */
export default function Referral() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const now = useNow(60_000);
  const code = useEntitlements((s) => s.referralCode);
  const referrals = useEntitlements((s) => s.creditedReferrals);
  const proUntil = useEntitlements((s) => s.proUntil);
  const proPurchased = useEntitlements((s) => s.proPurchased);
  const syncReferrals = useEntitlements((s) => s.syncReferrals);

  useFocusEffect(
    useCallback(() => {
      void syncReferrals();
    }, [syncReferrals]),
  );

  const share = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Share.share({ message: shareMessage(code), url: referralLink(code) });
  };

  const activeGift = proUntil !== null && proUntil > now;
  const until = activeGift
    ? new Date(proUntil).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.nav, { paddingTop: insets.top }]}>
        <IconButton symbol="chevron.left" onPress={() => router.back()} accessibilityLabel="Retour" />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <Animated.View entering={FadeInDown} style={styles.hero}>
          <Puffy size={140} pose="bravo" />
          <Txt variant="title" center accessibilityRole="header">
            Invite tes amis
          </Txt>
          <Txt variant="body" muted center>
            Chaque ami inscrit avec ton code t'offre <Txt variant="bodyBold">1 jour de Skalzy Pro</Txt>, cumulable. Lui gagne{" "}
            <Txt variant="bodyBold">{REFEREE_BONUS_DAYS} jours</Txt> de Pro.
          </Txt>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(80)}
          style={[styles.codeCard, { backgroundColor: c.tint, borderColor: c.primary }]}
          accessible
          accessibilityLabel={`Ton code : ${code.split("").join(" ")}`}
        >
          <Txt variant="label" muted>
            Ton code
          </Txt>
          <Txt style={[styles.code, { color: c.ink }]} selectable>
            {code}
          </Txt>
          <Txt variant="caption" muted selectable>
            {referralLink(code).replace("https://", "")}
          </Txt>
        </Animated.View>

        <Button label="Partager mon code" onPress={share} />

        <Animated.View entering={FadeInDown.delay(160)} style={[styles.stats, { borderColor: c.line }]}>
          <View style={styles.statRow}>
            <AnimatedNumber value={referrals} style={styles.statValue} color={c.accent} />
            <Txt variant="body" style={styles.flex}>
              filleul{referrals > 1 ? "s" : ""} = {referrals} jour{referrals > 1 ? "s" : ""} Pro offert{referrals > 1 ? "s" : ""}
            </Txt>
          </View>
          {activeGift && !proPurchased && (
            <View style={[styles.until, { backgroundColor: c.tint }]}>
              <Txt variant="bodyBold">⭐ Pro jusqu'au {until}</Txt>
            </View>
          )}
          {proPurchased && (
            <Txt variant="caption" muted>
              Tu es déjà abonné : les jours offerts s'ajouteront si ton abonnement s'arrête.
            </Txt>
          )}
        </Animated.View>

        <ReferralCodeInput collapsible />

        {__DEV__ && (
          <Button
            label="DEV · Simuler un filleul"
            variant="ghost"
            onPress={() => {
              __simulateReferralSignup();
              void syncReferrals();
            }}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { paddingHorizontal: space.sm },
  scroll: { paddingHorizontal: space.xl, gap: space.lg },
  hero: { alignItems: "center", gap: space.sm },
  codeCard: { borderWidth: 2, borderStyle: "dashed", borderRadius: radius.lg, padding: space.lg, alignItems: "center", gap: 4 },
  code: { fontFamily: fonts.black, fontSize: 36, letterSpacing: 6, lineHeight: 44 },
  stats: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  statRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  statValue: { fontFamily: fonts.black, fontSize: 36, lineHeight: 42 },
  flex: { flex: 1 },
  until: { borderRadius: radius.md, padding: space.md },
});

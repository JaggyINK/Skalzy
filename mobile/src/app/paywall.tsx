import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { Confetti } from "../components/Confetti";
import { IconButton } from "../components/IconButton";
import { Pressable3D } from "../components/Pressable3D";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { FREE_MODULE_LIMIT } from "../lib/freemium";
import { PLANS, type PlanId } from "../services/purchases";
import { useEntitlements, useIsPro } from "../store/entitlementsStore";
import { fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

// TODO(légal) : remplacer par les vraies pages avant la soumission.
const TERMS_URL = "https://skalzy.app/cgu";
const PRIVACY_URL = "https://skalzy.app/confidentialite";

const REASONS: Record<string, string> = {
  modules: `Tu as choisi tes ${FREE_MODULE_LIMIT} modules gratuits. Passe Pro pour continuer.`,
  hearts: "Plus de vies ? Avec Pro, elles sont illimitées, et tous les modules sont ouverts.",
};

const BENEFITS = [
  { icon: "📚", title: "Les 26 modules", text: "Tout le programme, de l'idée à la première vente." },
  { icon: "🎮", title: "Tous les mini-jeux", text: "Simulateurs, chrono, tri express…" },
  { icon: "❤️", title: "Vies illimitées", text: "Apprends à ton rythme, sans attendre." },
];

/** Paywall Skalzy Pro : annuel mis en avant (essai 7 jours), mensuel, restauration. */
export default function Paywall() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const isPro = useIsPro();
  const purchase = useEntitlements((s) => s.purchase);
  const restore = useEntitlements((s) => s.restore);
  const [plan, setPlan] = useState<PlanId>("annual");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const selected = PLANS.find((p) => p.id === plan)!;

  const buy = async () => {
    setBusy(true);
    const ok = await purchase(plan);
    setBusy(false);
    if (ok) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSuccess(true);
    }
  };

  const onRestore = async () => {
    setBusy(true);
    const active = await restore();
    setBusy(false);
    Alert.alert(active ? "Achats restaurés" : "Aucun achat trouvé", active ? "Skalzy Pro est actif 🎉" : "Aucun abonnement actif sur ce compte Apple.");
  };

  if (success || isPro) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: c.bg, paddingBottom: insets.bottom + space.lg }]}>
        <Puffy size={200} pose="fete" reactKey={1} />
        <Txt variant="display" center color={c.accent}>
          {success ? "Bienvenue dans Pro !" : "Tu es déjà Pro 💪"}
        </Txt>
        <Txt variant="body" muted center>
          Tous les modules, tous les mini-jeux et des vies illimitées.
        </Txt>
        <Button label="C'est parti" onPress={() => router.back()} style={styles.fullWidth} />
        {success && <Confetti />}
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.nav, { paddingTop: insets.top || space.md }]}>
        <IconButton symbol="xmark" onPress={() => router.back()} accessibilityLabel="Fermer" />
        <Pressable onPress={onRestore} accessibilityRole="button" hitSlop={8} style={styles.restoreTop}>
          <Txt variant="caption" muted>
            Restaurer
          </Txt>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Animated.View entering={FadeInDown} style={styles.hero}>
          <Puffy size={96} pose="gonfle" />
          <Txt variant="display" center accessibilityRole="header">
            Skalzy <Txt variant="display" color={c.accent}>Pro</Txt>
          </Txt>
          <Txt variant="body" muted center>
            {(reason && REASONS[reason]) ?? "Lance ton business plus vite, sans limites."}
          </Txt>
        </Animated.View>

        <View style={styles.benefits}>
          {BENEFITS.map((b, i) => (
            <Animated.View key={b.title} entering={FadeInDown.delay(80 + i * 70)} style={styles.benefit}>
              <View style={[styles.benefitIcon, { backgroundColor: c.tint }]}>
                <Txt style={styles.benefitEmoji}>{b.icon}</Txt>
              </View>
              <View style={styles.flex}>
                <Txt variant="bodyBold">{b.title}</Txt>
                <Txt variant="caption" muted>
                  {b.text}
                </Txt>
              </View>
            </Animated.View>
          ))}
        </View>

        <View style={styles.plans} accessibilityRole="radiogroup">
          {PLANS.map((p, i) => {
            const active = p.id === plan;
            return (
              <Animated.View key={p.id} entering={FadeInDown.delay(300 + i * 80)}>
                <Pressable3D
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${p.title}, ${p.priceLabel}${p.monthlyEquivalentLabel ? `, soit ${p.monthlyEquivalentLabel}` : ""}${p.trialDays ? `, ${p.trialDays} jours d'essai gratuit` : ""}`}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setPlan(p.id);
                  }}
                  face={active ? c.tint : c.bg}
                  edge={active ? c.primaryDark : c.line}
                  border={active ? c.primary : c.line}
                  borderWidth={active ? 3 : 2}
                  borderRadius={radius.lg}
                  faceStyle={styles.plan}
                >
                  {p.savingsLabel && (
                    <View style={[styles.ribbon, { backgroundColor: c.streak }]}>
                      <Txt style={styles.ribbonText} color="#FFFFFF">
                        {p.savingsLabel} · LE PLUS CHOISI
                      </Txt>
                    </View>
                  )}
                  <View style={[styles.radio, { borderColor: active ? c.primary : c.line }]}>
                    {active && <View style={[styles.radioDot, { backgroundColor: c.primary }]} />}
                  </View>
                  <View style={styles.flex}>
                    <Txt variant="bodyBold">{p.title}</Txt>
                    <Txt variant="caption" muted>
                      {p.trialDays ? `${p.trialDays} jours gratuits, puis ${p.priceLabel}` : `Sans engagement`}
                    </Txt>
                  </View>
                  <View style={styles.priceCol}>
                    <Txt style={styles.price}>{p.monthlyEquivalentLabel ?? p.priceLabel}</Txt>
                    {p.monthlyEquivalentLabel && (
                      <Txt variant="caption" muted>
                        {p.priceLabel}
                      </Txt>
                    )}
                  </View>
                </Pressable3D>
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md, borderTopColor: c.line, backgroundColor: c.bg }]}>
        <Button
          label={busy ? "Un instant…" : selected.trialDays ? `Essayer ${selected.trialDays} jours gratuits` : "S'abonner"}
          onPress={buy}
          disabled={busy}
        />
        <Txt variant="caption" muted center style={styles.legal}>
          {selected.trialDays
            ? `Gratuit pendant ${selected.trialDays} jours, puis ${selected.priceLabel}. `
            : `${selected.priceLabel}. `}
          Renouvellement automatique, résiliable à tout moment dans les réglages de ton compte Apple.
        </Txt>
        <View style={styles.links}>
          <LinkText label="Restaurer mes achats" onPress={onRestore} />
          <LinkText label="CGU" onPress={() => void Linking.openURL(TERMS_URL)} />
          <LinkText label="Confidentialité" onPress={() => void Linking.openURL(PRIVACY_URL)} />
        </View>
      </View>
    </View>
  );
}

function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={10} style={styles.linkHit}>
      <Txt variant="caption" muted style={styles.underline}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", gap: space.lg, paddingHorizontal: space.xl },
  fullWidth: { alignSelf: "stretch" },
  nav: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: space.sm },
  restoreTop: { padding: space.md },
  scroll: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg },
  hero: { alignItems: "center", gap: space.sm },
  benefits: { gap: space.sm },
  benefit: { flexDirection: "row", alignItems: "center", gap: space.md },
  benefitIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  benefitEmoji: { fontSize: 24, lineHeight: 30 },
  flex: { flex: 1 },
  plans: { gap: space.lg },
  plan: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 68 },
  ribbon: { position: "absolute", top: -12, right: 16, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  ribbonText: { fontFamily: fonts.black, fontSize: 11, letterSpacing: 0.5 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  priceCol: { alignItems: "flex-end" },
  price: { fontFamily: fonts.black, fontSize: 18 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  legal: { fontSize: 11, lineHeight: 15 },
  links: { flexDirection: "row", justifyContent: "center", gap: space.lg },
  linkHit: { minHeight: 32, justifyContent: "center" },
  underline: { textDecorationLine: "underline", fontSize: 12 },
});

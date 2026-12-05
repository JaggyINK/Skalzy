import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { Confetti } from "../components/Confetti";
import { IconButton } from "../components/IconButton";
import { Pressable3D } from "../components/Pressable3D";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { LegalLinks } from "../features/legal/LegalLinks";
import { usePlansStatus } from "../features/purchases/useCatalog";
import { useWaiverGate } from "../features/purchases/useWaiverGate";
import { WaiverCheckbox } from "../features/purchases/WaiverCheckbox";
import { FREE_MODULE_LIMIT } from "../lib/freemium";
import { subscriptionDisclosure } from "../lib/legal";
import { openManageSubscriptions, type PlanId } from "../services/purchases";
import { useEntitlements, useIsPro } from "../store/entitlementsStore";
import { readableOn } from "../theme/contrast";
import { FONT_SCALE, fonts, HIT, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { Icon, type IconName } from "../components/Icon";
import { goBack } from "../features/navigation/goBack";

const REASONS: Record<string, string> = {
  modules: `Tu as choisi tes ${FREE_MODULE_LIMIT} modules gratuits. Passe Pro pour continuer.`,
  hearts: "Plus de vies ? Avec Pro, elles sont illimitées, et tous les modules sont ouverts.",
};

const BENEFITS: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: "books", title: "Les 26 modules", text: "Tout le programme, de l'idée à la première vente." },
  { icon: "controller", title: "Tous les mini-jeux", text: "Simulateurs, chrono, tri express…" },
  { icon: "heart", title: "Vies illimitées", text: "Apprends à ton rythme, sans attendre." },
];

/** Paywall Skalzy Pro : annuel mis en avant (essai 7 jours), mensuel, restauration. */
export default function Paywall() {
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const isPro = useIsPro();
  // Un abonnement Apple seulement (pas le Pro offert par le parrainage) : sinon la page Apple est vide.
  const proPurchased = useEntitlements((s) => s.proPurchased);
  const purchase = useEntitlements((s) => s.purchase);
  const restore = useEntitlements((s) => s.restore);
  const { plans, loaded } = usePlansStatus();
  // Prix du store pas encore reçus (réseau, produits en attente chez Apple) : pas de prix codés en dur
  // affichés comme réels en production (règle 2.1). Pendant le chargement : rien d'affiché comme erreur ;
  // après une réponse sans offre du store : un message et « Réessayer ».
  const storeReady = __DEV__ || plans.some((p) => p.source === "store");
  const storeFailed = loaded && !storeReady;
  const waiver = useWaiverGate();
  const [plan, setPlan] = useState<PlanId>("annual");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const selected = plans.find((p) => p.id === plan) ?? plans[0];

  const buy = async () => {
    if (busy) return;
    const outcome = await waiver.guard(selected.productId, async () => {
      setBusy(true);
      try {
        return await purchase(selected.id);
      } finally {
        setBusy(false);
      }
    });
    if (!outcome || outcome.cancelled) return;
    if (outcome.ok) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSuccess(true);
      return;
    }
    if (outcome.message) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(outcome.pending ? "Achat en attente" : outcome.preview ? "Achat simulé" : "Achat non abouti", outcome.message);
    }
  };

  const onRestore = async () => {
    if (busy) return;
    setBusy(true);
    const { active, message } = await restore();
    setBusy(false);
    if (message) Alert.alert("Restauration impossible", message);
    else Alert.alert(active ? "Achats restaurés" : "Aucun achat trouvé", active ? "Skalzy Pro est actif !" : "Aucun abonnement actif sur ce compte Apple.");
  };

  if (success || isPro) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: c.bg, paddingBottom: insets.bottom + space.lg }]}>
        <Puffy size={200} pose="fete" reactKey={1} />
        <Txt variant="display" center color={c.accent}>
          {success ? "Bienvenue dans Pro !" : "Tu es déjà Pro !"}
        </Txt>
        <Txt variant="body" muted center>
          Tous les modules, tous les mini-jeux et des vies illimitées.
        </Txt>
        <Button label="C'est parti" onPress={() => goBack()} style={styles.fullWidth} />
        {/* Passer du mensuel à l'annuel (ou l'inverse) : Apple gère le changement dans le même groupe d'abonnements. */}
        {!success && proPurchased && (
          <Button
            label="Changer de formule"
            variant="secondary"
            onPress={() => void openManageSubscriptions()}
            accessibilityHint="Ouvre tes abonnements Apple pour passer au mensuel ou à l'annuel"
            style={styles.fullWidth}
          />
        )}
        {success && <Confetti />}
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      {/* Encart mesuré par la vue native : juste en feuille comme en plein écran. */}
      <SafeAreaView edges={["top"]} style={styles.nav}>
        <IconButton symbol="xmark" onPress={() => goBack()} accessibilityLabel="Fermer" />
        <Pressable onPress={onRestore} accessibilityRole="button" hitSlop={8} style={styles.restoreTop}>
          <Txt variant="caption" muted>
            Restaurer
          </Txt>
        </Pressable>
      </SafeAreaView>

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
                <Icon name={b.icon} size={32} />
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

        {!storeReady && !storeFailed && <ActivityIndicator accessibilityLabel="Chargement des offres" />}
        {storeFailed && (
          <View style={[styles.unavailable, { backgroundColor: c.surface }]}>
            <Txt variant="body" center>
              {"Les offres n'ont pas pu être chargées. Vérifie ta connexion, puis réessaie."}
            </Txt>
            <Button label="Réessayer" variant="secondary" onPress={() => router.replace({ pathname: "/paywall", params: { reason } })} />
          </View>
        )}

        <View style={[styles.plans, !storeReady && styles.hidden]} accessibilityRole="radiogroup">
          {plans.map((p, i) => {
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
                      <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.ribbonText} color={readableOn(c.streak)}>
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
                  {/* Règle App Store 3.1.2 : le montant facturé domine, l'équivalent mensuel reste secondaire. */}
                  <View style={styles.priceCol}>
                    <Txt style={styles.price}>{p.priceLabel}</Txt>
                    {p.monthlyEquivalentLabel && (
                      <Txt variant="caption" muted>
                        soit {p.monthlyEquivalentLabel}
                      </Txt>
                    )}
                  </View>
                </Pressable3D>
              </Animated.View>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.sm, borderTopColor: c.line, backgroundColor: c.bg }]}>
        <WaiverCheckbox checked={waiver.checked} onChange={waiver.setChecked} nudge={waiver.nudge} />
        <Button
          label={busy ? "Un instant…" : selected.trialDays ? `Essayer ${selected.trialDays} jours gratuits` : "S'abonner"}
          onPress={buy}
          disabled={busy || !storeReady}
          accessibilityHint={waiver.checked ? undefined : "Coche d'abord la case sur le droit de rétractation"}
        />
        <Txt variant="caption" muted center style={styles.legal}>
          {subscriptionDisclosure(selected)}
        </Txt>
        <LegalLinks onRestore={onRestore} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", gap: space.lg, paddingHorizontal: space.xl },
  fullWidth: { alignSelf: "stretch" },
  nav: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: space.sm, paddingTop: space.sm },
  restoreTop: { padding: space.md, minHeight: HIT, justifyContent: "center" },
  scroll: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg },
  hero: { alignItems: "center", gap: space.sm },
  benefits: { gap: space.sm },
  benefit: { flexDirection: "row", alignItems: "center", gap: space.md },
  benefitIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  plans: { gap: space.lg },
  hidden: { display: "none" },
  unavailable: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  plan: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 68 },
  ribbon: { position: "absolute", top: -12, right: 16, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  ribbonText: { fontFamily: fonts.black, fontSize: 11, letterSpacing: 0.5 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  priceCol: { alignItems: "flex-end" },
  price: { fontFamily: fonts.black, fontSize: 18 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  legal: { fontSize: 11, lineHeight: 15 },
});

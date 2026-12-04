import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { Icon, type IconName } from "../../components/Icon";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { subscriptionDisclosure } from "../../lib/legal";
import { useIsPro } from "../../store/entitlementsStore";
import { readableOn } from "../../theme/contrast";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { LegalLinks } from "../legal/LegalLinks";
import { usePlans } from "../purchases/useCatalog";

const BENEFITS: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: "books", title: "Les 26 modules", text: "Tout le programme, de l'idée au scaling." },
  { icon: "heart", title: "Vies illimitées", text: "Apprends à ton rythme, sans attendre." },
  { icon: "controller", title: "Tous les mini-jeux", text: "Simulateurs, chrono, tri express…" },
];

/**
 * Étape « Passe à Skalzy Pro » : offre douce. L'achat se fait dans le paywall existant (bouton du pied
 * « Essayer gratuitement ») ; « Continuer gratuitement » est aussi visible que l'offre. Prix, durée et
 * renouvellement sont affichés ici comme sur le paywall (règle 3.1.2 de l'App Store).
 */
export function ProStep() {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const isPro = useIsPro();
  const plans = usePlans();
  const annual = plans.find((p) => p.id === "annual") ?? plans[0];
  const monthly = plans.find((p) => p.id === "monthly");
  // L'essai n'est annoncé que si le store le propose vraiment (prix et durée exacts, règle 3.1.2).
  const trial = annual.trialDays ?? 0;
  const enter = (i: number) => (reduceMotion ? undefined : FadeInDown.delay(80 + i * 60).duration(320));

  if (isPro) {
    return (
      <View style={styles.hero}>
        <Puffy size={180} pose="fete" accessibilityLabel="Puffy fait la fête" />
        <Txt variant="title" center accessibilityRole="header">
          Tu es Pro !
        </Txt>
        <Txt variant="body" muted center>
          Tous les modules, tous les mini-jeux et des vies illimitées. On y va ?
        </Txt>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <Puffy size={88} pose="gonfle" accessibilityLabel="Puffy, gonflé à bloc" />
        <Txt variant="title" center accessibilityRole="header">
          Passe à Skalzy <Txt variant="title" color={c.accent}>Pro</Txt>
        </Txt>
        <Txt variant="body" muted center>
          {trial > 0 ? `Essaie tout gratuitement pendant ${trial} jours. ` : "Débloque tout le programme. "}
          Tu peux aussi continuer gratuitement avec 3 modules au choix.
        </Txt>
      </View>

      <View style={styles.benefits}>
        {BENEFITS.map((b, i) => (
          <Animated.View key={b.title} entering={enter(i)} style={styles.benefit}>
            <View style={[styles.benefitIcon, { backgroundColor: c.tint }]}>
              <Icon name={b.icon} size={30} />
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

      <Animated.View
        entering={reduceMotion ? undefined : ZoomIn.delay(260).springify().damping(15)}
        style={[styles.offer, { backgroundColor: c.tint, borderColor: c.primary }]}
        accessible
        accessibilityLabel={`Offre annuelle : ${trial > 0 ? `${trial} jours gratuits, puis ` : ""}${annual.priceLabel}${annual.monthlyEquivalentLabel ? `, soit ${annual.monthlyEquivalentLabel}` : ""}.${monthly ? ` Ou ${monthly.priceLabel} sans essai.` : ""}`}
      >
        {annual.savingsLabel && (
          <View style={[styles.ribbon, { backgroundColor: c.streak }]}>
            <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.ribbonText} color={readableOn(c.streak)}>
              {annual.savingsLabel}
              {trial > 0 ? " · ESSAI GRATUIT" : ""}
            </Txt>
          </View>
        )}
        <Txt variant="bodyBold">{trial > 0 ? `${trial} jours gratuits` : "Annuel"}</Txt>
        <Txt variant="body">
          {trial > 0 ? "puis " : ""}
          <Txt variant="bodyBold">{annual.priceLabel}</Txt>
          {annual.monthlyEquivalentLabel ? ` (${annual.monthlyEquivalentLabel})` : ""}
        </Txt>
        {monthly && (
          <Txt variant="caption" muted>
            Ou {monthly.priceLabel}, sans essai. Sans engagement, résiliable à tout moment.
          </Txt>
        )}
      </Animated.View>

      <View style={styles.legal}>
        <Txt variant="caption" muted center style={styles.disclosure}>
          {subscriptionDisclosure(annual)}
        </Txt>
        <LegalLinks />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  hero: { alignItems: "center", gap: space.sm },
  benefits: { gap: space.md },
  benefit: { flexDirection: "row", alignItems: "center", gap: space.md },
  benefitIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  offer: { borderWidth: 3, borderRadius: radius.lg, padding: space.lg, paddingTop: space.lg + 4, gap: 2 },
  ribbon: { position: "absolute", top: -12, right: 16, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  ribbonText: { fontFamily: fonts.black, fontSize: 11, letterSpacing: 0.5 },
  legal: { gap: space.xs },
  disclosure: { fontSize: 11, lineHeight: 15 },
});

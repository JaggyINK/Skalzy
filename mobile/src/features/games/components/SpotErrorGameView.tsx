import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { Button } from "../../../components/Button";
import { Markdown } from "../../../components/Markdown";
import { Txt } from "../../../components/Txt";
import { MOCK_PAGE } from "../../../theme/themes";
import { readableOn } from "../../../theme/contrast";
import { FONT_SCALE, fonts, radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { MockBlock, MockKind, SpotErrorGame } from "../../../types/content";
import { ContextCard } from "../../lesson/exercises/ContextCard";
import { type BlockVerdict, gradeSpotError, type SpotErrorResult } from "../engine/spotError";
import type { GameProps } from "./types";
import { Icon, IconText, type IconName } from "../../../components/Icon";
import { SymbolView } from "expo-symbols";

const MOCK_CHROME: Record<MockKind, { icon: IconName; label: string }> = {
  product_page: { icon: "shop-bag", label: "boutique.fr" },
  landing: { icon: "rocket", label: "ma-landing.fr" },
  ad: { icon: "megaphone", label: "Sponsorisé" },
  email: { icon: "mail", label: "Boîte de réception" },
  post: { icon: "thumbs-up", label: "Publication" },
};

/** Trouve l'erreur : toucher les blocs fautifs d'une maquette, puis révélation. */
export function SpotErrorGameView({ game, onFinish }: GameProps<SpotErrorGame>) {
  const c = useColors();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<SpotErrorResult | null>(null);
  const chrome = MOCK_CHROME[game.mock] ?? MOCK_CHROME.landing;

  const toggle = (id: string) => {
    if (result) return;
    void Haptics.selectionAsync();
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const validate = () => {
    const graded = gradeSpotError(game, selected);
    void Haptics.notificationAsync(
      graded.perfect ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
    setResult(graded);
  };

  const finish = () => {
    if (!result) return;
    const score = Math.max(0, (result.found - result.wrong * 0.5) / Math.max(1, result.total));
    onFinish({ score, summary: `${result.found} / ${result.total} erreur${result.total > 1 ? "s" : ""} trouvée${result.found > 1 ? "s" : ""}` });
  };

  const n = game.errors.length;

  return (
    <View style={styles.root}>
      <ContextCard text={game.context} />
      <Txt variant="caption" muted center>
        {result
          ? "Voici le verdict :"
          : `Touche ${n > 1 ? `les ${n} éléments fautifs` : "l'élément fautif"} (${selected.size} sélectionné${selected.size > 1 ? "s" : ""})`}
      </Txt>

      <View style={[styles.mock, { borderColor: c.line, backgroundColor: MOCK_PAGE.bg }]}>
        <View style={[styles.chrome, { backgroundColor: c.surface, borderBottomColor: c.line }]}>
          <IconText icon={chrome.icon} iconSize={18} variant="caption" muted numberOfLines={1}>
            {chrome.label}
          </IconText>
        </View>
        <View style={styles.blocks}>
          {game.blocks.map((block) => (
            <BlockView
              key={block.id}
              block={block}
              selected={selected.has(block.id)}
              verdict={result?.verdicts[block.id]}
              onPress={() => toggle(block.id)}
            />
          ))}
        </View>
      </View>

      {result ? (
        <Animated.View entering={FadeInDown.springify().damping(15)} style={styles.reveal}>
          <IconText icon={result.perfect ? "search" : "target"} iconSize={26} variant="heading" color={result.perfect ? c.accent : c.errorDark}>
            {result.perfect ? "Œil de lynx !" : `${result.found} / ${result.total} trouvée${result.found > 1 ? "s" : ""}`}
          </IconText>
          {game.errors.map((error) => {
            const block = game.blocks.find((b) => b.id === error.blockId);
            const found = result.verdicts[error.blockId] === "found";
            return (
              <View
                key={error.blockId}
                style={[styles.why, { backgroundColor: found ? c.tint : c.errorTint, borderColor: found ? c.progress : c.error }]}
              >
                <IconText icon={found ? "check" : "cross"} iconSize={20} variant="label" color={found ? c.accent : c.errorDark}>
                  {found ? "Trouvée" : "Manquée"} · {block?.text.slice(0, 40)}
                  {block && block.text.length > 40 ? "…" : ""}
                </IconText>
                <Markdown variant="caption">{error.why}</Markdown>
              </View>
            );
          })}
          {result.wrong > 0 && (
            <Txt variant="caption" muted>
              Les éléments en rouge barré étaient corrects.
            </Txt>
          )}
          <Button label="Terminer" onPress={finish} />
        </Animated.View>
      ) : (
        <Button label="Valider" onPress={validate} disabled={selected.size === 0} />
      )}
    </View>
  );
}

interface BlockViewProps {
  block: MockBlock;
  selected: boolean;
  verdict?: BlockVerdict;
  onPress: () => void;
}

function BlockView({ block, selected, verdict, onPress }: BlockViewProps) {
  const c = useColors();
  const ring =
    verdict === "found"
      ? c.progress
      : verdict === "missed"
        ? c.streak
        : verdict === "wrong"
          ? c.error
          : selected
            ? c.primary
            : "transparent";
  const verdictLabel =
    verdict === "found" ? ", erreur trouvée" : verdict === "missed" ? ", erreur manquée" : verdict === "wrong" ? ", cet élément était correct" : "";

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${ROLE_LABEL[block.role]} : ${block.text}${verdictLabel}`}
      accessibilityHint={verdict ? undefined : "Marque cet élément comme fautif"}
      style={[styles.block, { borderColor: ring, borderStyle: verdict === "missed" ? "dashed" : "solid" }]}
    >
      <BlockContent block={block} strike={verdict === "wrong"} />
      {verdict && verdict !== "neutral" && (
        <Animated.View
          entering={ZoomIn.springify()}
          style={[styles.verdict, verdict === "missed" && { backgroundColor: ring }]}
          importantForAccessibility="no-hide-descendants"
        >
          {verdict === "missed" ? (
            <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.verdictText} color={readableOn(ring)}>
              !
            </Txt>
          ) : (
            <Icon name={verdict === "found" ? "check" : "cross"} size={28} />
          )}
        </Animated.View>
      )}
    </Pressable>
  );
}

const ROLE_LABEL: Record<MockBlock["role"], string> = {
  title: "Titre",
  subtitle: "Sous-titre",
  image: "Image",
  price: "Prix",
  badge: "Badge",
  text: "Texte",
  button: "Bouton",
  review: "Avis",
  meta: "Info",
};

/** Rendu d'un bloc selon son rôle (couleurs neutres, comme une vraie page). */
function BlockContent({ block, strike }: { block: MockBlock; strike: boolean }) {
  const deco = strike ? { textDecorationLine: "line-through" as const } : null;
  switch (block.role) {
    case "image":
      return (
        <View style={styles.image}>
          <SymbolView name="photo" tintColor={MOCK_PAGE.imageText} size={30} type="monochrome" />
          <Txt variant="caption" center color={MOCK_PAGE.imageText} style={[styles.imageText, deco]}>
            {block.text}
          </Txt>
        </View>
      );
    case "title":
      return (
        <Txt style={[styles.mockTitle, deco]} color={MOCK_PAGE.title}>
          {block.text}
        </Txt>
      );
    case "subtitle":
      return (
        <Txt style={[styles.mockSubtitle, deco]} color={MOCK_PAGE.subtitle}>
          {block.text}
        </Txt>
      );
    case "price":
      return (
        <Txt style={[styles.mockPrice, deco]} color={MOCK_PAGE.title}>
          {block.text}
        </Txt>
      );
    case "badge":
      return (
        <View style={styles.badge}>
          <Txt style={[styles.badgeText, deco]} color={MOCK_PAGE.badgeText}>
            {block.text}
          </Txt>
        </View>
      );
    case "button":
      return (
        <View style={styles.cta}>
          <Txt style={[styles.ctaText, deco]} color={MOCK_PAGE.ctaText}>
            {block.text}
          </Txt>
        </View>
      );
    case "review":
      return (
        <View style={styles.review}>
          <Txt variant="caption" color={MOCK_PAGE.subtitle} style={deco}>
            {block.text}
          </Txt>
        </View>
      );
    case "meta":
      return (
        <Txt variant="caption" color={MOCK_PAGE.faint} style={deco}>
          {block.text}
        </Txt>
      );
    case "text":
    default:
      return (
        <Txt variant="caption" color={MOCK_PAGE.body} style={[styles.mockText, deco]}>
          {block.text}
        </Txt>
      );
  }
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  mock: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  chrome: { paddingHorizontal: space.md, paddingVertical: 8, borderBottomWidth: 1 },
  blocks: { padding: space.md, gap: 6 },
  block: { borderWidth: 3, borderRadius: 12, padding: 6, minHeight: 44, justifyContent: "center" },
  image: {
    height: 130,
    borderRadius: 8,
    backgroundColor: MOCK_PAGE.image,
    alignItems: "center",
    justifyContent: "center",
    padding: space.md,
    gap: 4,
  },
  imageText: { fontStyle: "italic" },
  mockTitle: { fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 25 },
  mockSubtitle: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21 },
  mockPrice: { fontFamily: fonts.black, fontSize: 22, lineHeight: 28 },
  mockText: { lineHeight: 20 },
  badge: { alignSelf: "flex-start", backgroundColor: MOCK_PAGE.badge, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontFamily: fonts.extrabold, fontSize: 13 },
  cta: { backgroundColor: MOCK_PAGE.cta, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  ctaText: { fontFamily: fonts.extrabold, fontSize: 15 },
  review: { backgroundColor: MOCK_PAGE.review, borderRadius: 8, padding: 8 },
  verdict: {
    position: "absolute",
    top: -8,
    right: -8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  verdictText: { fontFamily: fonts.black, fontSize: 13, lineHeight: 16 },
  reveal: { gap: space.sm },
  why: { borderWidth: 2, borderRadius: radius.md, padding: space.md, gap: 4 },
});

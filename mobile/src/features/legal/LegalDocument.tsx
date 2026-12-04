import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Fragment, memo, useMemo } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";

import { Txt, type TxtVariant } from "../../components/Txt";
import { type InlineSpan, type LegalBlock, type LinkTarget, parseLegalDoc, spansText } from "../../lib/legalDoc";
import { fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

export function openLinkTarget(target: LinkTarget) {
  if (target.kind === "legal") router.push({ pathname: "/legal/[page]", params: { page: target.page } });
  else if (target.kind === "mail") void Linking.openURL(`mailto:${target.address}`).catch(() => undefined);
  else
    void WebBrowser.openBrowserAsync(target.url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET }).catch(
      () => undefined,
    );
}

function Spans({ spans }: { spans: readonly InlineSpan[] }) {
  const c = useColors();
  return (
    <>
      {spans.map((s, i) =>
        s.kind === "link" ? (
          <Text
            key={i}
            onPress={() => openLinkTarget(s.target)}
            accessibilityRole="link"
            style={[styles.link, s.bold && styles.bold, { color: c.accent }]}
          >
            {s.text}
          </Text>
        ) : (
          <Text key={i} style={s.bold ? styles.bold : undefined}>
            {s.text}
          </Text>
        ),
      )}
    </>
  );
}

function Line({ spans, variant = "body", color, style }: { spans: readonly InlineSpan[]; variant?: TxtVariant; color?: string; style?: object }) {
  return (
    <Txt variant={variant} color={color} style={style} selectable>
      <Spans spans={spans} />
    </Txt>
  );
}

/** Un tableau devient une suite de cartes : 1re colonne en titre, les autres en « entête : valeur ». */
function TableCards({ headers, rows }: Extract<LegalBlock, { kind: "table" }>) {
  const c = useColors();
  return (
    <View style={styles.cards}>
      {rows.map((row, r) => (
        <View key={r} style={[styles.card, { borderColor: c.line, backgroundColor: c.surface }]}>
          <Line spans={row[0] ?? []} variant="bodyBold" />
          {row.slice(1).map((cell, k) =>
            cell.length ? (
              <View key={k} style={styles.cardField}>
                <Txt variant="label" muted>
                  {spansText(headers[k + 1] ?? [])}
                </Txt>
                <Line spans={cell} variant="caption" />
              </View>
            ) : null,
          )}
        </View>
      ))}
    </View>
  );
}

function Block({ block }: { block: LegalBlock }) {
  const c = useColors();
  switch (block.kind) {
    case "title":
      return null; // Le titre est dans la barre de l'écran.
    case "meta":
      return <Line spans={block.spans} variant="caption" color={c.muted} />;
    case "heading":
      return (
        <Txt variant={block.level === 2 ? "heading" : "bodyBold"} accessibilityRole="header" style={block.level === 2 ? styles.h2 : styles.h3}>
          <Spans spans={block.spans} />
        </Txt>
      );
    case "paragraph":
      return <Line spans={block.spans} />;
    case "list":
      return (
        <View style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.item}>
              <Txt variant="body" color={c.muted} style={styles.bullet}>
                {block.ordered ? `${i + 1}.` : "•"}
              </Txt>
              <Line spans={item} style={styles.flex} />
            </View>
          ))}
        </View>
      );
    case "table":
      return <TableCards {...block} />;
  }
}

/** Document légal en markdown (docs/legal), mis en page pour l'iPhone. */
export const LegalDocument = memo(function LegalDocument({ source }: { source: string }) {
  const blocks = useMemo(() => parseLegalDoc(source), [source]);
  return (
    <View style={styles.root}>
      {blocks.map((b, i) => (
        <Fragment key={i}>
          <Block block={b} />
        </Fragment>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: space.md },
  bold: { fontFamily: fonts.extrabold },
  link: { textDecorationLine: "underline" },
  h2: { marginTop: space.md },
  h3: { marginTop: space.xs },
  list: { gap: space.xs },
  item: { flexDirection: "row", gap: space.sm },
  bullet: { minWidth: 16 },
  flex: { flex: 1 },
  cards: { gap: space.sm },
  card: { borderWidth: 1.5, borderRadius: radius.md, padding: space.md, gap: space.xs },
  cardField: { gap: 1 },
});

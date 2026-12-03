import { memo, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { parseMarkdown, type Span, stripMarkdown } from "../lib/markdown";
import { fonts } from "../theme/tokens";
import { Txt, type TxtVariant } from "./Txt";

interface MarkdownProps {
  children: string;
  variant?: TxtVariant;
  color?: string;
  center?: boolean;
}

function Spans({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((span, i) =>
        span.bold ? (
          <Text key={i} style={styles.bold}>
            {span.text}
          </Text>
        ) : (
          span.text
        ),
      )}
    </>
  );
}

/** Rendu du markdown léger du contenu (**gras** et listes « - »). */
export const Markdown = memo(function Markdown({ children, variant = "body", color, center }: MarkdownProps) {
  const blocks = useMemo(() => parseMarkdown(children), [children]);
  return (
    <View style={styles.root} accessible accessibilityLabel={stripMarkdown(children)}>
      {blocks.map((block, i) =>
        block.kind === "paragraph" ? (
          <Txt key={i} variant={variant} color={color} center={center}>
            <Spans spans={block.spans} />
          </Txt>
        ) : (
          <View key={i} style={styles.list}>
            {block.items.map((item, j) => (
              <View key={j} style={styles.item}>
                <Txt variant={variant} color={color} style={styles.bullet}>
                  •
                </Txt>
                <Txt variant={variant} color={color} style={styles.itemText}>
                  <Spans spans={item} />
                </Txt>
              </View>
            ))}
          </View>
        ),
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: 10 },
  bold: { fontFamily: fonts.black },
  list: { gap: 6 },
  item: { flexDirection: "row", gap: 8 },
  bullet: { width: 12 },
  itemText: { flex: 1 },
});

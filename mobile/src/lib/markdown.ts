// Markdown léger du contenu Skalzy : **gras** et listes « - ». Rien d'autre.

export interface Span {
  text: string;
  bold: boolean;
}

export type Block = { kind: "paragraph"; spans: Span[] } | { kind: "list"; items: Span[][] };

export function parseInline(text: string): Span[] {
  const spans: Span[] = [];
  const parts = text.split("**");
  // Un nombre impair de « ** » : le dernier n'est pas fermé, on le garde tel quel.
  const unbalanced = parts.length % 2 === 0;
  parts.forEach((part, i) => {
    const isLast = i === parts.length - 1;
    const bold = i % 2 === 1 && !(unbalanced && isLast);
    const value = unbalanced && isLast && i % 2 === 1 ? `**${part}` : part;
    if (value) spans.push({ text: value, bold });
  });
  return spans;
}

const LIST_ITEM = /^\s*[-•]\s+/;

export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: Span[][] = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", spans: parseInline(paragraph.join("\n")) });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ kind: "list", items: list });
    list = [];
  };

  for (const line of source.split("\n")) {
    if (LIST_ITEM.test(line)) {
      flushParagraph();
      list.push(parseInline(line.replace(LIST_ITEM, "")));
    } else if (line.trim() === "") {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks;
}

/** Texte brut sans balises, pour VoiceOver et les comparaisons. */
export function stripMarkdown(source: string): string {
  return source.replace(/\*\*/g, "").replace(/^\s*-\s+/gm, "• ");
}

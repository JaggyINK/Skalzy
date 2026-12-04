// Lecture des documents légaux (docs/legal/*.md) pour les afficher dans l'app.
// Sous-ensemble de markdown utilisé par ces textes : titres #, ## et ###, paragraphes, listes « - » ou « 1. »,
// tableaux « | a | b | », **gras**, _italique_ sur une ligne entière, liens [texte](cible) et adresses https:// nues.
import type { LegalPage } from "./legal";

export type InlineSpan =
  | { kind: "text"; text: string; bold: boolean }
  | { kind: "link"; text: string; target: LinkTarget; bold: boolean };

/** Cible d'un lien : autre document légal (lu dans l'app), page web ou email. */
export type LinkTarget = { kind: "legal"; page: LegalPage } | { kind: "web"; url: string } | { kind: "mail"; address: string };

export type LegalBlock =
  | { kind: "title"; spans: InlineSpan[] }
  | { kind: "heading"; level: 2 | 3; spans: InlineSpan[] }
  | { kind: "meta"; spans: InlineSpan[] }
  | { kind: "paragraph"; spans: InlineSpan[] }
  | { kind: "list"; ordered: boolean; items: InlineSpan[][] }
  | { kind: "table"; headers: InlineSpan[][]; rows: InlineSpan[][][] };

const FILE_TO_PAGE: Record<string, LegalPage> = {
  "cgu-cgv.md": "terms",
  "confidentialite.md": "privacy",
  "mentions-legales.md": "legalNotice",
};

export function linkTarget(href: string): LinkTarget | null {
  const file = href.replace(/^\.\//, "").split("#")[0];
  if (FILE_TO_PAGE[file]) return { kind: "legal", page: FILE_TO_PAGE[file] };
  if (/^https?:\/\//.test(href)) return { kind: "web", url: href };
  if (href.startsWith("mailto:")) return { kind: "mail", address: href.slice(7) };
  return null;
}

// [texte](cible) | https://… (sans la ponctuation finale) | adresse email
const TOKEN = /\[([^\]]+)\]\(([^)]+)\)|(https?:\/\/[^\s)]+[^\s).,;:!?»])|([\w.+-]+@[\w-]+\.[\w.-]*\w)/g;

function linkify(text: string, bold: boolean): InlineSpan[] {
  const out: InlineSpan[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ kind: "text", text: text.slice(last, at), bold });
    if (m[1] !== undefined) {
      const target = linkTarget(m[2]);
      out.push(target ? { kind: "link", text: m[1], target, bold } : { kind: "text", text: m[1], bold });
    } else if (m[3] !== undefined) {
      out.push({ kind: "link", text: m[3], target: { kind: "web", url: m[3] }, bold });
    } else {
      out.push({ kind: "link", text: m[4], target: { kind: "mail", address: m[4] }, bold });
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last), bold });
  return out;
}

/** Texte d'une ligne : **gras** (fermé), liens et emails. */
export function parseInlineLegal(text: string): InlineSpan[] {
  const parts = text.split("**");
  const balanced = parts.length % 2 === 1;
  return parts.flatMap((part, i) => {
    const bold = balanced && i % 2 === 1;
    const value = !balanced && i === parts.length - 1 && i % 2 === 1 ? `**${part}` : part;
    return value ? linkify(value, bold) : [];
  });
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

const isSeparator = (line: string) => /^\s*\|?\s*:?-{3,}/.test(line) && cells(line).every((c) => /^:?-{3,}:?$/.test(c));
const BULLET = /^\s*-\s+/;
const NUMBERED = /^\s*\d+\.\s+/;

export function parseLegalDoc(source: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  const lines = source.replace(/\r/g, "").split("\n");
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", spans: parseInlineLegal(paragraph.join("\n")) });
    paragraph = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      const level = heading[1].length;
      const spans = parseInlineLegal(heading[2]);
      blocks.push(level === 1 ? { kind: "title", spans } : { kind: "heading", level: level as 2 | 3, spans });
    } else if (/^_.+_$/.test(line.trim())) {
      flush();
      blocks.push({ kind: "meta", spans: parseInlineLegal(line.trim().slice(1, -1)) });
    } else if (line.trim().startsWith("|") && i + 1 < lines.length && isSeparator(lines[i + 1])) {
      flush();
      const headers = cells(line).map(parseInlineLegal);
      const rows: InlineSpan[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(cells(lines[i++]).map(parseInlineLegal));
      i--;
      blocks.push({ kind: "table", headers, rows });
    } else if (BULLET.test(line) || NUMBERED.test(line)) {
      flush();
      const ordered = NUMBERED.test(line);
      const pattern = ordered ? NUMBERED : BULLET;
      const items: InlineSpan[][] = [];
      while (i < lines.length && pattern.test(lines[i])) {
        let item = lines[i].replace(pattern, "");
        // Suite d'un élément sur la ligne suivante (sans puce ni ligne vide).
        while (i + 1 < lines.length && lines[i + 1].trim() && !BULLET.test(lines[i + 1]) && !NUMBERED.test(lines[i + 1]) && /^\s/.test(lines[i + 1])) {
          item += ` ${lines[++i].trim()}`;
        }
        items.push(parseInlineLegal(item));
        i++;
      }
      i--;
      blocks.push({ kind: "list", ordered, items });
    } else if (line.trim() === "") {
      flush();
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

export const spansText = (spans: readonly InlineSpan[]) => spans.map((s) => s.text).join("");

/** Champs encore à compléter (« [À COMPLÉTER : …] »), pour les repérer avant la publication. */
export function placeholdersIn(source: string): string[] {
  return [...source.matchAll(/\[À COMPLÉTER[^\]]*\]/g)].map((m) => m[0]);
}

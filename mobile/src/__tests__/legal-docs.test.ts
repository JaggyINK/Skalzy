import { LEGAL_DOCS } from "../content/legal";
import { isLegalPage, LEGAL_TITLES } from "../lib/legal";
import { type InlineSpan, type LegalBlock, linkTarget, parseInlineLegal, parseLegalDoc, placeholdersIn, spansText } from "../lib/legalDoc";

const links = (blocks: LegalBlock[]): InlineSpan[] =>
  blocks.flatMap((b) => {
    if (b.kind === "list") return b.items.flat();
    if (b.kind === "table") return [...b.headers.flat(), ...b.rows.flat(2)];
    return b.spans;
  }).filter((s) => s.kind === "link");

describe("documents légaux dans l'app", () => {
  it("les 3 documents sont embarqués, avec leur titre d'écran", () => {
    expect(Object.keys(LEGAL_DOCS).sort()).toEqual(Object.keys(LEGAL_TITLES).sort());
    for (const page of Object.keys(LEGAL_DOCS)) {
      expect(isLegalPage(page)).toBe(true);
      expect(LEGAL_DOCS[page as keyof typeof LEGAL_DOCS].length).toBeGreaterThan(1000);
    }
    expect(isLegalPage("autre")).toBe(false);
    expect(isLegalPage("toString")).toBe(false);
    expect(isLegalPage("constructor")).toBe(false);
  });

  it("chaque document se lit en titres, paragraphes, listes et tableaux", () => {
    for (const source of Object.values(LEGAL_DOCS)) {
      const blocks = parseLegalDoc(source);
      expect(blocks[0].kind).toBe("title");
      expect(blocks.filter((b) => b.kind === "heading").length).toBeGreaterThan(4);
      // Aucune syntaxe markdown ne doit rester visible.
      const text = blocks.map((b) => (b.kind === "list" ? b.items.map(spansText).join(" ") : b.kind === "table" ? "" : spansText(b.spans))).join("\n");
      expect(text).not.toMatch(/\*\*|^#|\]\(/m);
    }
  });

  it("les liens entre documents restent dans l'app, les autres ouvrent le web ou le mail", () => {
    const all = Object.values(LEGAL_DOCS).flatMap((s) => links(parseLegalDoc(s)));
    expect(all.some((l) => l.kind === "link" && l.target.kind === "legal")).toBe(true);
    expect(all.some((l) => l.kind === "link" && l.target.kind === "web")).toBe(true);
    expect(all.some((l) => l.kind === "link" && l.target.kind === "mail" && l.target.address === "app.skalzy@gmail.com")).toBe(true);
    expect(linkTarget("./confidentialite.md")).toEqual({ kind: "legal", page: "privacy" });
    expect(linkTarget("ftp://x")).toBeNull();
  });

  it("contenu attendu : médiateur, profil public, Puffy, aucun emoji", () => {
    expect(LEGAL_DOCS.terms).toMatch(/CM2C/);
    expect(LEGAL_DOCS.terms).toMatch(/Profil public/);
    expect(LEGAL_DOCS.privacy).toMatch(/Demande à Puffy/);
    expect(LEGAL_DOCS.legalNotice).toMatch(/Supabase Pte\. Ltd\./);
    for (const source of Object.values(LEGAL_DOCS)) expect(source).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("repère les champs encore à compléter", () => {
    expect(placeholdersIn("a [À COMPLÉTER : SIRET] b")).toEqual(["[À COMPLÉTER : SIRET]"]);
    // Les documents sont publiés (app et skalzy.app) : aucun champ à compléter ne doit rester.
    for (const source of Object.values(LEGAL_DOCS)) expect(placeholdersIn(source)).toEqual([]);
  });
});

describe("lecture du markdown légal", () => {
  it("gras, liens nommés, adresses web nues (sans la ponctuation) et emails", () => {
    expect(parseInlineLegal("Lis **ceci** sur https://cnil.fr/plaintes. Ou [les CGU](./cgu-cgv.md), ou écris à a.b@c.fr")).toEqual([
      { kind: "text", text: "Lis ", bold: false },
      { kind: "text", text: "ceci", bold: true },
      { kind: "text", text: " sur ", bold: false },
      { kind: "link", text: "https://cnil.fr/plaintes", target: { kind: "web", url: "https://cnil.fr/plaintes" }, bold: false },
      { kind: "text", text: ". Ou ", bold: false },
      { kind: "link", text: "les CGU", target: { kind: "legal", page: "terms" }, bold: false },
      { kind: "text", text: ", ou écris à ", bold: false },
      { kind: "link", text: "a.b@c.fr", target: { kind: "mail", address: "a.b@c.fr" }, bold: false },
    ]);
  });

  it("tableau, liste numérotée, ligne en italique et titres", () => {
    const blocks = parseLegalDoc(
      ["# Titre", "_Mise à jour : hier_", "## Partie", "| Pack | Prix |", "|---|---|", "| 5 vies | **0,99 €** |", "", "1. un", "2. deux", "### Sous-partie", "Texte."].join("\n"),
    );
    expect(blocks.map((b) => b.kind)).toEqual(["title", "meta", "heading", "table", "list", "heading", "paragraph"]);
    const table = blocks[3] as Extract<LegalBlock, { kind: "table" }>;
    expect(table.headers.map(spansText)).toEqual(["Pack", "Prix"]);
    expect(table.rows[0].map(spansText)).toEqual(["5 vies", "0,99 €"]);
    expect((blocks[4] as Extract<LegalBlock, { kind: "list" }>).ordered).toBe(true);
  });
});

import { AA_LARGE, AA_TEXT, contrastRatio, luminance, readableOn } from "../theme/contrast";
import { DARK_THEMES, getTheme, type Palette, THEME_IDS, THEMES } from "../theme/themes";

/** Couples texte / fond principaux de l'app, vérifiés au niveau AA. */
const TEXT_PAIRS: [text: keyof Palette, background: keyof Palette, min: number][] = [
  ["ink", "bg", AA_TEXT],
  ["muted", "bg", AA_TEXT],
  ["ink", "surface", AA_TEXT],
  ["muted", "surface", AA_TEXT],
  ["ink", "tint", AA_TEXT],
  ["ink", "errorTint", AA_TEXT],
  ["accent", "bg", AA_TEXT],
  ["error", "bg", AA_TEXT],
  ["onPrimary", "primary", AA_TEXT],
  ["onProgress", "progress", AA_TEXT],
  ["onError", "error", AA_TEXT],
  ["onColor", "success", AA_TEXT],
  ["onXp", "xp", AA_TEXT],
  ["inverseInk", "inverseBg", AA_TEXT],
  ["inverseMuted", "inverseBg", AA_TEXT],
  ["inverseAccent", "inverseBg", AA_TEXT],
  // Grand texte / éléments d'interface : 3:1.
  ["onColor", "gem", AA_LARGE],
];

describe("contraste WCAG", () => {
  it("calcule les ratios de référence", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFF", "#FFFFFF")).toBeCloseTo(1, 5);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
    expect(() => luminance("rouge")).toThrow();
  });

  for (const [label, set] of [
    ["clair", THEMES],
    ["sombre", DARK_THEMES],
  ] as const) {
    describe(`thèmes ${label}s`, () => {
      it.each(THEME_IDS)("%s : couples texte / fond au niveau AA", (id) => {
        const c = set[id].colors;
        const failures = TEXT_PAIRS.filter(([fg, bg, min]) => contrastRatio(c[fg], c[bg]) < min).map(
          ([fg, bg, min]) => `${fg}/${bg} = ${contrastRatio(c[fg], c[bg]).toFixed(2)} < ${min}`,
        );
        expect(failures).toEqual([]);
      });
    });
  }

  it("les variantes sombres ont un fond sombre et un texte clair", () => {
    for (const id of THEME_IDS) {
      const dark = DARK_THEMES[id].colors;
      expect(DARK_THEMES[id].scheme).toBe("dark");
      expect(luminance(dark.bg)).toBeLessThan(0.02);
      expect(luminance(dark.ink)).toBeGreaterThan(0.8);
    }
  });

  it("readableOn choisit le texte le plus lisible sur une pastille", () => {
    for (const set of [THEMES, DARK_THEMES]) {
      for (const id of THEME_IDS) {
        const c = set[id].colors;
        for (const fill of [c.accent, c.xp, c.streak, c.progress, c.error, c.freeze]) {
          expect(contrastRatio(readableOn(fill), fill)).toBeGreaterThanOrEqual(AA_LARGE);
        }
      }
    }
    expect(readableOn("#FFFFFF")).toBe("#111111");
    expect(readableOn("#111111")).toBe("#FFFFFF");
  });

  it("getTheme renvoie la bonne variante", () => {
    expect(getTheme("corail", "dark")).toBe(DARK_THEMES.corail);
    expect(getTheme("corail", "light")).toBe(THEMES.corail);
  });
});

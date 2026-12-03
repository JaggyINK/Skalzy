/** Contraste WCAG 2.x entre deux couleurs hexadécimales (#RGB ou #RRGGBB). */

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((ch) => ch + ch).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`Couleur invalide : ${hex}`);
  const n = parseInt(h, 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** AA : 4,5:1 pour le texte courant, 3:1 pour le grand texte (≥ 18,66 px gras) et les éléments d'interface. */
export const AA_TEXT = 4.5;
export const AA_LARGE = 3;

const LIGHT_TEXT = "#FFFFFF";
const DARK_TEXT = "#111111";

/** Texte blanc ou quasi noir, celui qui contraste le plus avec le fond (pastilles de couleur variable). */
export function readableOn(background: string): string {
  return contrastRatio(LIGHT_TEXT, background) >= contrastRatio(DARK_TEXT, background) ? LIGHT_TEXT : DARK_TEXT;
}

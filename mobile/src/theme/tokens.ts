export const fonts = {
  regular: "Nunito_400Regular",
  semibold: "Nunito_600SemiBold",
  bold: "Nunito_700Bold",
  extrabold: "Nunito_800ExtraBold",
  black: "Nunito_900Black",
} as const;

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Hauteur de la bordure basse « 3D » des boutons et tuiles. */
export const DEPTH = 4;

/** Cible tactile minimale (HIG). */
export const HIT = 44;

/**
 * Plafonds de la taille de texte dynamique (Dynamic Type) : le texte courant grandit jusqu'à 1,8×,
 * les éléments compacts (en-tête de stats, pastilles, icônes dans un cercle) moins, pour ne pas casser la mise en page.
 */
export const FONT_SCALE = { body: 1.8, title: 1.4, compact: 1.35, badge: 1.2 } as const;

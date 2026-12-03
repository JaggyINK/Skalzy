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

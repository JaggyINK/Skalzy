export type ThemeId = "menthe" | "indigo" | "corail" | "lime";
export type ColorScheme = "light" | "dark";

export interface Palette {
  bg: string;
  surface: string;
  line: string;
  ink: string;
  muted: string;
  primary: string;
  primaryDark: string;
  onPrimary: string;
  tint: string;
  progress: string;
  /** Bord bas des éléments en couleur de progression. */
  progressDark: string;
  /** Texte / icône posé sur `progress`. */
  onProgress: string;
  /** Couleur d'accent lisible sur `bg` (texte, onglet actif). */
  accent: string;
  error: string;
  errorDark: string;
  errorTint: string;
  /** Texte posé sur `error` (bouton danger, bouton FAUX). */
  onError: string;
  /** Vert « vrai / juste » des mini-jeux (bouton VRAI). */
  success: string;
  successDark: string;
  heart: string;
  streak: string;
  xp: string;
  /** Bord bas des éléments en couleur `xp`. */
  xpDark: string;
  /** Texte posé sur `xp`. */
  onXp: string;
  /** Gemmes 💎. */
  gem: string;
  /** Gel de série 🧊. */
  freeze: string;
  /** Texte blanc sur les pastilles saturées (erreur, gemmes, série, gel). */
  onColor: string;
  /** Carte « mise en avant » (Pro, bulle d'aide) : contraste inverse du fond. */
  inverseBg: string;
  inverseEdge: string;
  inverseInk: string;
  inverseMuted: string;
  inverseAccent: string;
  /** Voile derrière les feuilles modales. */
  scrim: string;
}

export interface Theme {
  id: ThemeId;
  name: string;
  scheme: ColorScheme;
  colors: Palette;
}

const commonLight = {
  error: "#D0353B",
  errorDark: "#A92F34",
  errorTint: "#FDECEC",
  onError: "#FFFFFF",
  success: "#15875A",
  successDark: "#0F6342",
  heart: "#E5484D",
  streak: "#FF9F1C",
  xp: "#F5B400",
  xpDark: "#C99400",
  onXp: "#3D2C00",
  gem: "#1A8FE0",
  freeze: "#5BC8F5",
  onColor: "#FFFFFF",
  inverseEdge: "#000000",
  scrim: "rgba(0,0,0,0.4)",
} as const;

const commonDark = {
  error: "#FF6369",
  errorDark: "#B83A3F",
  errorTint: "#3A1C1E",
  onError: "#2B0507",
  success: "#15875A",
  successDark: "#0F6342",
  heart: "#FF5C61",
  streak: "#FF9F1C",
  xp: "#F5B400",
  xpDark: "#B08100",
  onXp: "#3D2C00",
  gem: "#1A8FE0",
  freeze: "#4FB8E3",
  onColor: "#FFFFFF",
  scrim: "rgba(0,0,0,0.6)",
} as const;

const LIGHT: Record<ThemeId, Theme> = {
  menthe: {
    id: "menthe",
    name: "Menthe",
    scheme: "light",
    colors: {
      bg: "#FFFFFF",
      surface: "#EEF3F0",
      line: "#DCE5E0",
      ink: "#10231A",
      muted: "#52635A",
      primary: "#2BD48A",
      primaryDark: "#1FA86C",
      onPrimary: "#06301C",
      tint: "#E3FAEF",
      progress: "#2BD48A",
      progressDark: "#1FA86C",
      onProgress: "#06301C",
      accent: "#157A4C",
      inverseBg: "#10231A",
      inverseInk: "#FFFFFF",
      inverseMuted: "#B9CCC2",
      inverseAccent: "#2BD48A",
      ...commonLight,
    },
  },
  indigo: {
    id: "indigo",
    name: "Indigo",
    scheme: "light",
    colors: {
      bg: "#FFFFFF",
      surface: "#F0F0FA",
      line: "#DEDDF2",
      ink: "#17163A",
      muted: "#5A5978",
      primary: "#5048E5",
      primaryDark: "#3A33B8",
      onPrimary: "#FFFFFF",
      tint: "#ECEBFF",
      progress: "#5048E5",
      progressDark: "#3A33B8",
      onProgress: "#FFFFFF",
      accent: "#5048E5",
      inverseBg: "#17163A",
      inverseInk: "#FFFFFF",
      inverseMuted: "#C4C3E0",
      inverseAccent: "#A9A4FF",
      ...commonLight,
    },
  },
  corail: {
    id: "corail",
    name: "Corail",
    scheme: "light",
    colors: {
      bg: "#FFF8F3",
      surface: "#FBEBDF",
      line: "#F1DACB",
      ink: "#2A1A14",
      muted: "#6E5649",
      primary: "#FF7A59",
      primaryDark: "#D9573A",
      onPrimary: "#2A1A14",
      tint: "#FFE7DE",
      progress: "#FF7A59",
      progressDark: "#D9573A",
      onProgress: "#2A1A14",
      accent: "#B4432A",
      inverseBg: "#2A1A14",
      inverseInk: "#FFF8F3",
      inverseMuted: "#E2CBBE",
      inverseAccent: "#FF9A7E",
      ...commonLight,
    },
  },
  lime: {
    id: "lime",
    name: "Noir & Lime",
    scheme: "light",
    colors: {
      bg: "#FFFFFF",
      surface: "#F2F2EF",
      line: "#E2E2DC",
      ink: "#111111",
      muted: "#5E5E58",
      primary: "#111111",
      primaryDark: "#444444",
      onPrimary: "#FFFFFF",
      tint: "#F4FCD9",
      progress: "#C8F031",
      progressDark: "#9DBE1F",
      onProgress: "#111111",
      accent: "#111111",
      inverseBg: "#111111",
      inverseInk: "#FFFFFF",
      inverseMuted: "#CFCFC8",
      inverseAccent: "#C8F031",
      ...commonLight,
    },
  },
};

/**
 * Variantes sombres : fonds quasi noirs teintés de la couleur du thème (jamais #000 pur, pour garder
 * la profondeur des bordures « 3D »), textes clairs, couleurs vives conservées pour l'identité.
 */
const DARK: Record<ThemeId, Theme> = {
  menthe: {
    id: "menthe",
    name: "Menthe",
    scheme: "dark",
    colors: {
      bg: "#0E1813",
      surface: "#17241D",
      line: "#28392F",
      ink: "#E8F4EE",
      muted: "#9FB3A8",
      primary: "#2BD48A",
      primaryDark: "#17895A",
      onPrimary: "#06301C",
      tint: "#123323",
      progress: "#2BD48A",
      progressDark: "#17895A",
      onProgress: "#06301C",
      accent: "#4FE0A0",
      inverseBg: "#E8F4EE",
      inverseEdge: "#9FB3A8",
      inverseInk: "#0E1813",
      inverseMuted: "#3E5246",
      inverseAccent: "#137A4F",
      ...commonDark,
    },
  },
  indigo: {
    id: "indigo",
    name: "Indigo",
    scheme: "dark",
    colors: {
      bg: "#100F24",
      surface: "#1A1935",
      line: "#2D2B52",
      ink: "#ECEBFF",
      muted: "#A8A6D0",
      primary: "#5B53EE",
      primaryDark: "#3A33B8",
      onPrimary: "#FFFFFF",
      tint: "#222057",
      progress: "#5B53EE",
      progressDark: "#3A33B8",
      onProgress: "#FFFFFF",
      accent: "#A9A4FF",
      inverseBg: "#ECEBFF",
      inverseEdge: "#A8A6D0",
      inverseInk: "#100F24",
      inverseMuted: "#4A4870",
      inverseAccent: "#4038C9",
      ...commonDark,
    },
  },
  corail: {
    id: "corail",
    name: "Corail",
    scheme: "dark",
    colors: {
      bg: "#1A110D",
      surface: "#271A15",
      line: "#3C2A22",
      ink: "#FBEDE6",
      muted: "#C7AC9E",
      primary: "#FF7A59",
      primaryDark: "#C24A2E",
      onPrimary: "#2A1A14",
      tint: "#3A2118",
      progress: "#FF7A59",
      progressDark: "#C24A2E",
      onProgress: "#2A1A14",
      accent: "#FF9A7E",
      inverseBg: "#FBEDE6",
      inverseEdge: "#C7AC9E",
      inverseInk: "#1A110D",
      inverseMuted: "#5E4639",
      inverseAccent: "#A83C22",
      ...commonDark,
    },
  },
  lime: {
    id: "lime",
    name: "Noir & Lime",
    scheme: "dark",
    colors: {
      bg: "#0D0D0C",
      surface: "#1A1A18",
      line: "#2E2E2A",
      ink: "#F3F3EE",
      muted: "#A6A69E",
      primary: "#C8F031",
      primaryDark: "#8FAD1A",
      onPrimary: "#111111",
      tint: "#232B0A",
      progress: "#C8F031",
      progressDark: "#8FAD1A",
      onProgress: "#111111",
      accent: "#C8F031",
      inverseBg: "#F3F3EE",
      inverseEdge: "#A6A69E",
      inverseInk: "#0D0D0C",
      inverseMuted: "#4C4C46",
      inverseAccent: "#4E6100",
      ...commonDark,
    },
  },
};

/** Thèmes clairs (aperçus du sélecteur, Puffy). */
export const THEMES: Record<ThemeId, Theme> = LIGHT;
export const DARK_THEMES: Record<ThemeId, Theme> = DARK;

export function getTheme(id: ThemeId, scheme: ColorScheme): Theme {
  const set = scheme === "dark" ? DARK : LIGHT;
  return set[id] ?? set.menthe;
}

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export const isThemeId = (value: unknown): value is ThemeId =>
  typeof value === "string" && (THEME_IDS as string[]).includes(value);

/** Couleurs des paliers de trophées (bronze, argent, or, diamant) : identiques en clair et en sombre. */
export const TIER_COLORS = ["#C98A4B", "#9AA6B2", "#F5B400", "#3FB6E8"] as const;

/**
 * Couleurs des 7 ligues (Bronze → Diamant) : face du badge et bord « 3D » plus sombre.
 * Identiques en clair et en sombre (comme les médailles des trophées).
 */
export const LEAGUE_COLORS = [
  { face: "#C98A4B", edge: "#8E5A27" },
  { face: "#9AA6B2", edge: "#66727E" },
  { face: "#F5B400", edge: "#B98700" },
  { face: "#2F6FE4", edge: "#1C49A3" },
  { face: "#E0245E", edge: "#A0153F" },
  { face: "#14A86B", edge: "#0B7148" },
  { face: "#3FB6E8", edge: "#1C7FAA" },
] as const;

/** Reflet blanc translucide posé sur les remplissages colorés. */
export const SHINE = "rgba(255,255,255,0.3)";
export const SHINE_SOFT = "rgba(255,255,255,0.07)";
/** Couleur des ombres portées (iOS les rend en transparence : valable en clair comme en sombre). */
export const SHADOW = "#000000";
export const GLYPH_SHADOW = "rgba(0,0,0,0.15)";

/**
 * Maquette de page produit du mini-jeu « Repère l'erreur » : c'est une page web dessinée dans l'app,
 * elle garde volontairement ses couleurs claires quel que soit le mode.
 */
export const MOCK_PAGE = {
  bg: "#FFFFFF",
  image: "#ECECF1",
  imageText: "#5B5B66",
  title: "#15151A",
  subtitle: "#3A3A44",
  body: "#2A2A33",
  faint: "#6B6B76",
  badge: "#FFF1CC",
  badgeText: "#7A4B00",
  cta: "#15151A",
  ctaText: "#FFFFFF",
  review: "#F6F6F8",
} as const;

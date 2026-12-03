export type ThemeId = "menthe" | "indigo" | "corail" | "lime";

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
  /** Couleur d'accent lisible sur fond clair (texte, onglet actif). */
  accent: string;
  error: string;
  errorDark: string;
  errorTint: string;
  heart: string;
  streak: string;
  xp: string;
  /** Gemmes 💎. */
  gem: string;
  /** Gel de série 🧊. */
  freeze: string;
}

export interface Theme {
  id: ThemeId;
  name: string;
  colors: Palette;
}

const common = {
  error: "#E5484D",
  errorDark: "#B8363A",
  errorTint: "#FDECEC",
  heart: "#E5484D",
  streak: "#FF9F1C",
  xp: "#F5B400",
  gem: "#1E9BF0",
  freeze: "#5BC8F5",
} as const;

export const THEMES: Record<ThemeId, Theme> = {
  menthe: {
    id: "menthe",
    name: "Menthe",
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
      accent: "#1A8F5B",
      ...common,
    },
  },
  indigo: {
    id: "indigo",
    name: "Indigo",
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
      accent: "#5048E5",
      ...common,
    },
  },
  corail: {
    id: "corail",
    name: "Corail",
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
      accent: "#C24A2E",
      ...common,
    },
  },
  lime: {
    id: "lime",
    name: "Noir & Lime",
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
      accent: "#111111",
      ...common,
    },
  },
};

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export const isThemeId = (value: unknown): value is ThemeId =>
  typeof value === "string" && (THEME_IDS as string[]).includes(value);

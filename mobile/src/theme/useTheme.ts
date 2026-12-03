import { useColorScheme } from "react-native";

import { type Appearance, useSettings } from "../store/settingsStore";
import { type ColorScheme, getTheme, type Theme } from "./themes";

/** Schéma effectif : réglage du profil, ou celui d'iOS en « Automatique ». */
export function resolveScheme(appearance: Appearance, system: string | null | undefined): ColorScheme {
  if (appearance === "light" || appearance === "dark") return appearance;
  return system === "dark" ? "dark" : "light";
}

export function useColorSchemeSetting(): ColorScheme {
  const appearance = useSettings((s) => s.appearance);
  const system = useColorScheme();
  return resolveScheme(appearance, system);
}

export function useTheme(): Theme {
  const themeId = useSettings((s) => s.themeId);
  return getTheme(themeId, useColorSchemeSetting());
}

export function useColors() {
  return useTheme().colors;
}

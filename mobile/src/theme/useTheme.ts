import { useSettings } from "../store/settingsStore";
import { type Theme, THEMES } from "./themes";

export function useTheme(): Theme {
  const themeId = useSettings((s) => s.themeId);
  return THEMES[themeId] ?? THEMES.menthe;
}

export function useColors() {
  return useTheme().colors;
}

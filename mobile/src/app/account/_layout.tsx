import { Stack } from "expo-router";

import { useColors } from "../../theme/useTheme";

/** Feuille « Compte » (présentée en modale par la pile racine). */
export default function AccountLayout() {
  const c = useColors();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />;
}

import { useLocalSearchParams } from "expo-router";

import { LivesSheet } from "../../features/sheets/LivesSheet";

/** Feuille glissante ouverte depuis la barre du haut (voir les options `formSheet` dans _layout). `?section=packs` : packs en tête. */
export default function LivesSheetRoute() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  return <LivesSheet packsFirst={section === "packs"} />;
}

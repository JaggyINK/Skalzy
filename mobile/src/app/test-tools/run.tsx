import { Redirect, type Href, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";

import { showToast } from "../../components/Toast";
import { addGems, previewEvolution, resetSurprises, setTestPro, starvePuffy } from "../../features/testTools/actions";
import type { OutfitId } from "../../lib/motivation/shop";
import { TEST_TOOLS_ENABLED } from "../../lib/testTools";
import { AQUARIUM_ITEMS } from "../../lib/puffy/aquarium";
import { useProgress } from "../../store/progressStore";
import { usePuffy } from "../../store/puffyStore";
import { useSettings } from "../../store/settingsStore";
import { isThemeId } from "../../theme/themes";

/**
 * Outils de test par lien (simulateur, TestFlight) : skalzy://test-tools/run?action=gems&to=/profile.
 * Absent des versions publiées (TEST_TOOLS_ENABLED faux) : redirige vers l'accueil sans rien faire.
 */
export default function RunTestAction() {
  const { action, to } = useLocalSearchParams<{ action?: string; to?: string }>();
  const ran = useRef(false);
  useEffect(() => {
    if (!TEST_TOOLS_ENABLED || ran.current) return;
    ran.current = true;
    const [name, arg] = (action ?? "").split(":");
    const result =
      name === "gems" ? addGems(Number(arg) || 500)
      : name === "pro" ? setTestPro(arg !== "off")
      : name === "starve" ? starvePuffy()
      : name === "surprise" ? resetSurprises()
      : name === "evolve" ? previewEvolution(arg === "real" ? null : Number(arg))
      : name === "aquarium" ? (usePuffy.getState().addAquariumItems(AQUARIUM_ITEMS.map((i) => i.id)), { ok: true, message: "Aquarium rempli (test)" })
      : name === "fed" ? (usePuffy.getState().markFed(), { ok: true, message: "Puffy nourri (test)" })
      : name === "theme" && isThemeId(arg) ? (useSettings.getState().setTheme(arg), { ok: true, message: `Thème ${arg}` })
      : name === "appearance" && (arg === "dark" || arg === "light" || arg === "auto") ? (useSettings.getState().setAppearance(arg), { ok: true, message: `Apparence ${arg}` })
      : name === "outfit" ? (useProgress.getState().equipOutfit(arg && arg !== "none" ? (arg as OutfitId) : null), { ok: true, message: `Tenue : ${arg ?? "aucune"}` })
      : { ok: false, message: `Action inconnue : ${action ?? ""}` };
    showToast(result.message, result.ok ? "success" : "error");
    router.replace((to ?? "/profile") as Href);
  }, [action, to]);
  if (!TEST_TOOLS_ENABLED) return <Redirect href="/" />;
  return null;
}

import type { EvolutionStage } from "../lib/puffy/evolution";
import type { ThemeId } from "../theme/themes";
import type { PuffyImage } from "./getPuffy";

/** Formes évoluées de Puffy (une image de face par thème ; les poses passent par l'animation). */
const EVOLUTION_IMAGES: Record<`${ThemeId}-${Exclude<EvolutionStage, 0>}`, PuffyImage> = {
  "menthe-1": require("../../assets/mascot/evolutions/puffy-menthe-1.png"),
  "menthe-2": require("../../assets/mascot/evolutions/puffy-menthe-2.png"),
  "menthe-3": require("../../assets/mascot/evolutions/puffy-menthe-3.png"),
  "menthe-4": require("../../assets/mascot/evolutions/puffy-menthe-4.png"),
  "indigo-1": require("../../assets/mascot/evolutions/puffy-indigo-1.png"),
  "indigo-2": require("../../assets/mascot/evolutions/puffy-indigo-2.png"),
  "indigo-3": require("../../assets/mascot/evolutions/puffy-indigo-3.png"),
  "indigo-4": require("../../assets/mascot/evolutions/puffy-indigo-4.png"),
  "corail-1": require("../../assets/mascot/evolutions/puffy-corail-1.png"),
  "corail-2": require("../../assets/mascot/evolutions/puffy-corail-2.png"),
  "corail-3": require("../../assets/mascot/evolutions/puffy-corail-3.png"),
  "corail-4": require("../../assets/mascot/evolutions/puffy-corail-4.png"),
  "lime-1": require("../../assets/mascot/evolutions/puffy-lime-1.png"),
  "lime-2": require("../../assets/mascot/evolutions/puffy-lime-2.png"),
  "lime-3": require("../../assets/mascot/evolutions/puffy-lime-3.png"),
  "lime-4": require("../../assets/mascot/evolutions/puffy-lime-4.png"),
};

export function getEvolutionImage(theme: ThemeId, stage: EvolutionStage): PuffyImage | null {
  if (stage === 0) return null;
  return EVOLUTION_IMAGES[`${theme}-${stage}`];
}

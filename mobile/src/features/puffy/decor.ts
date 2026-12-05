import type { ColorScheme, ThemeId } from "../../theme/themes";

/** Image importée par require() (identifiant numérique du bundler). */
type AquariumImage = number;

/** Fonds de l'aquarium de Puffy, un par thème, en clair et en sombre (illustrations sobres). */
const DECORS: Record<`${ThemeId}-${ColorScheme}`, AquariumImage> = {
  "menthe-light": require("../../../assets/aquarium/bg-menthe-light.jpg"),
  "menthe-dark": require("../../../assets/aquarium/bg-menthe-dark.jpg"),
  "indigo-light": require("../../../assets/aquarium/bg-indigo-light.jpg"),
  "indigo-dark": require("../../../assets/aquarium/bg-indigo-dark.jpg"),
  "corail-light": require("../../../assets/aquarium/bg-corail-light.jpg"),
  "corail-dark": require("../../../assets/aquarium/bg-corail-dark.jpg"),
  "lime-light": require("../../../assets/aquarium/bg-lime-light.jpg"),
  "lime-dark": require("../../../assets/aquarium/bg-lime-dark.jpg"),
};

/** Poissons et décors achetables (fond transparent). */
export const AQUARIUM_IMAGES: Record<string, AquariumImage> = {
  pebbles: require("../../../assets/aquarium/pebbles.png"),
  seagrass: require("../../../assets/aquarium/seagrass.png"),
  driftwood: require("../../../assets/aquarium/driftwood.png"),
  shell: require("../../../assets/aquarium/shell.png"),
  coral: require("../../../assets/aquarium/coral.png"),
  arch: require("../../../assets/aquarium/arch.png"),
  neon: require("../../../assets/aquarium/neon.png"),
  guppy: require("../../../assets/aquarium/guppy.png"),
  tetra: require("../../../assets/aquarium/tetra.png"),
  angelfish: require("../../../assets/aquarium/angelfish.png"),
  betta: require("../../../assets/aquarium/betta.png"),
  seahorse: require("../../../assets/aquarium/seahorse.png"),
};

export function decorFor(theme: ThemeId, scheme: ColorScheme): AquariumImage {
  return DECORS[`${theme}-${scheme}`];
}

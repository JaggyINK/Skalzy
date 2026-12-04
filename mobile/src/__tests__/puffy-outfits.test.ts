import { OUTFITS } from "../lib/motivation/shop";
import { getPuffy, getPuffyDressed } from "../mascot/getPuffy";
import { POSE_IMAGES } from "../mascot/poses.generated";
import { THEME_IDS } from "../theme/themes";

describe("Puffy habillé", () => {
  it("chaque thème a une image pour chaque tenue (dessinée portée, pas collée)", () => {
    for (const theme of THEME_IDS) {
      for (const outfit of OUTFITS) {
        expect(POSE_IMAGES[`${theme}-outfit-${outfit.id}`]).toBeDefined();
      }
    }
  });

  it("garde la tenue sur les poses joyeuses, l'enlève sur les autres", () => {
    expect(getPuffyDressed("menthe", "base", "cap")).toBe(POSE_IMAGES["menthe-outfit-cap"]);
    expect(getPuffyDressed("corail", "bravo", "crown")).toBe(POSE_IMAGES["corail-outfit-crown"]);
    expect(getPuffyDressed("indigo", "oups", "glasses")).toBe(getPuffy("indigo", "oups"));
    expect(getPuffyDressed("lime", "degonfle", "scarf")).toBe(getPuffy("lime", "degonfle"));
  });

  it("sans tenue : l'image habituelle", () => {
    expect(getPuffyDressed("menthe", "base", null)).toBe(getPuffy("menthe", "base"));
  });
});

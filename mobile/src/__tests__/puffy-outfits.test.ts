import { buyOutfit, OUTFIT_CATEGORIES, OUTFIT_IDS, OUTFITS, outfitsIn } from "../lib/motivation/shop";
import { getOutfitImage, getPuffy, getPuffyDressed, POSE_MOTION_TARGET, poseMotion, type PuffyPose } from "../mascot/getPuffy";
import { POSE_IMAGES } from "../mascot/poses.generated";
import { spendItemFor } from "../services/gems/shop";
import { THEME_IDS } from "../theme/themes";

const POSES: PuffyPose[] = ["base", "bravo", "oups", "fete", "reflechit", "gonfle", "degonfle"];

describe("skins de Puffy : catalogue", () => {
  it("fige le barème (identique au serveur, game_config price.outfit.<id>)", () => {
    expect(Object.fromEntries(OUTFITS.map((o) => [o.id, o.cost]))).toEqual({
      glasses: 250,
      cap: 300,
      scarf: 350,
      crown: 800,
      courier: 900,
      headset: 1000,
      hardhat: 1100,
      suit: 1200,
      summer: 1000,
      party: 1100,
      witch: 1200,
      santa: 1400,
      hero: 2500,
      astronaut: 3000,
      boss: 3500,
      "diamond-crown": 4000,
    });
  });

  it("16 skins, 4 par catégorie, chacun dans la fourchette de sa catégorie", () => {
    expect(OUTFITS.map((o) => o.id).sort()).toEqual([...OUTFIT_IDS].sort());
    for (const cat of OUTFIT_CATEGORIES) {
      const items = outfitsIn(cat.id);
      expect(items).toHaveLength(4);
      expect(items.map((o) => o.id)).toContain(cat.cover);
      for (const o of items) {
        expect(o.cost).toBeGreaterThanOrEqual(cat.range[0]);
        expect(o.cost).toBeLessThanOrEqual(cat.range[1]);
        expect(o.name.length).toBeGreaterThan(2);
        expect(o.description.length).toBeGreaterThan(10);
      }
    }
    expect(OUTFIT_CATEGORIES.map((c) => [c.name, c.range])).toEqual([
      ["Classiques", [250, 800]],
      ["Métiers", [900, 1200]],
      ["Saisons", [1000, 1400]],
      ["Prestige", [2500, 4000]],
    ]);
  });

  it("article serveur `outfit:<id>` pour chaque skin, achat local au bon prix", () => {
    expect(spendItemFor({ kind: "outfit", id: "diamond-crown" })).toBe("outfit:diamond-crown");
    expect(buyOutfit(4000, [], "diamond-crown")).toEqual({ ok: true, gems: 0, owned: ["diamond-crown"] });
    expect(buyOutfit(3999, [], "diamond-crown")).toEqual({ ok: false, reason: "insufficient" });
  });
});

describe("Puffy habillé", () => {
  it("chaque thème a une image pour chaque skin (vignette et icône de catégorie)", () => {
    for (const theme of THEME_IDS) {
      for (const outfit of OUTFITS) {
        expect(POSE_IMAGES[`${theme}-outfit-${outfit.id}`]).toBeDefined();
        expect(getOutfitImage(theme, outfit.id)).toBe(POSE_IMAGES[`${theme}-outfit-${outfit.id}`]);
      }
    }
  });

  it("garde le skin sur toutes les poses (une seule image, de face)", () => {
    for (const pose of POSES) {
      expect(getPuffyDressed("menthe", pose, "cap")).toBe(POSE_IMAGES["menthe-outfit-cap"]);
      expect(getPuffyDressed("lime", pose, "astronaut")).toBe(POSE_IMAGES["lime-outfit-astronaut"]);
    }
  });

  it("sans skin (ou skin inconnu) : l'image de la pose", () => {
    expect(getPuffyDressed("menthe", "base", null)).toBe(getPuffy("menthe", "base"));
    expect(getPuffyDressed("corail", "oups", undefined)).toBe(getPuffy("corail", "oups"));
    expect(getPuffyDressed("indigo", "fete", "inconnu")).toBe(getPuffy("indigo", "fete"));
  });
});

describe("pose -> animation (Puffy habillé)", () => {
  it("chaque pose a son mouvement", () => {
    expect(Object.fromEntries(POSES.map((p) => [p, poseMotion(p)]))).toEqual({
      base: "none",
      bravo: "jump",
      fete: "jump",
      oups: "shake",
      reflechit: "tilt",
      gonfle: "grow",
      degonfle: "shrink",
    });
  });

  it("gonfle grossit (×1,12), dégonfle rétrécit (×0,85) avec une légère transparence", () => {
    expect(POSE_MOTION_TARGET.grow).toEqual({ scale: 1.12, opacity: 1 });
    expect(POSE_MOTION_TARGET.shrink.scale).toBe(0.85);
    expect(POSE_MOTION_TARGET.shrink.opacity).toBeLessThan(1);
    expect(POSE_MOTION_TARGET.shrink.opacity).toBeGreaterThanOrEqual(0.7);
    for (const m of ["none", "jump", "shake", "tilt"] as const) expect(POSE_MOTION_TARGET[m]).toEqual({ scale: 1, opacity: 1 });
  });
});

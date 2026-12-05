import { AQUARIUM_IMAGES } from "../features/puffy/decor";
import { AQUARIUM_ITEMS } from "../lib/puffy/aquarium";
import { canFeed, emptyCare, feed, hungerOf, pet, PETS_PER_DAY, surpriseDue, surpriseShown, SURPRISE_GAP_MS } from "../lib/puffy/care";
import { pickSurprise, surprisePool } from "../lib/puffy/surprise";
import { getModule } from "../lib/content";

const at = (day: string, hour = 12) => new Date(`${day}T${String(hour).padStart(2, "0")}:00:00`);

describe("Puffy : faim et repas", () => {
  it("pas de faim le jour de la découverte, petit creux le lendemain, affamé ensuite", () => {
    const care = { ...emptyCare(), sinceDay: "2026-12-05" };
    expect(hungerOf(care, at("2026-12-05"))).toBe("full");
    expect(hungerOf(care, at("2026-12-06"))).toBe("hungry");
    expect(hungerOf(care, at("2026-12-07"))).toBe("starving");
  });

  it("un repas par jour ; série de jours nourris d'affilée", () => {
    let care = feed(emptyCare(), at("2026-12-05"));
    expect(canFeed(care, at("2026-12-05"))).toBe(false);
    expect(feed(care, at("2026-12-05"))).toBe(care);
    care = feed(care, at("2026-12-06"));
    expect(care).toMatchObject({ fedDays: 2, fedStreak: 2, bestFedStreak: 2 });
    expect(hungerOf(care, at("2026-12-06"))).toBe("full");
    care = feed(care, at("2026-12-09"));
    expect(care).toMatchObject({ fedDays: 3, fedStreak: 1, bestFedStreak: 2 });
  });

  it("câlins : au plus 30 comptés par jour", () => {
    let care = emptyCare();
    for (let i = 0; i < PETS_PER_DAY + 5; i++) care = pet(care, at("2026-12-05"));
    expect(care.pets).toBe(PETS_PER_DAY);
    expect(pet(care, at("2026-12-06")).pets).toBe(PETS_PER_DAY + 1);
  });
});

describe("Puffy : questions surprises", () => {
  it("2 par jour au plus, espacées de 3 h", () => {
    const t0 = at("2026-12-05", 9).getTime();
    let care = emptyCare();
    expect(surpriseDue(care, t0)).toBe(true);
    const first = surpriseShown(care, t0);
    expect(first.index).toBe(1);
    care = first.care;
    expect(surpriseDue(care, t0 + SURPRISE_GAP_MS - 1)).toBe(false);
    care = surpriseShown(care, t0 + SURPRISE_GAP_MS).care;
    expect(surpriseDue(care, t0 + 2 * SURPRISE_GAP_MS)).toBe(false);
    expect(surpriseDue(care, at("2026-12-06", 9).getTime())).toBe(true);
  });

  it("question tirée du module : QCM ou vrai/faux, bonne réponse retrouvée après mélange", () => {
    const module = getModule("m03-budget")!;
    expect(surprisePool(module).length).toBeGreaterThan(0);
    for (let k = 0; k < 20; k++) {
      const q = pickSurprise(module)!;
      const e = q.exercise;
      if (e.type === "mcq") expect(q.choices[q.answer]).toBe(e.choices[e.answer]);
      else expect(q.choices[q.answer]).toBe(e.answer ? "Vrai" : "Faux");
    }
  });
});

describe("aquarium", () => {
  it("chaque objet a son image, un prix et un identifiant accepté par le serveur", () => {
    for (const item of AQUARIUM_ITEMS) {
      expect(AQUARIUM_IMAGES[item.id]).toBeDefined();
      expect(item.cost).toBeGreaterThan(0);
      expect(item.id).toMatch(/^[a-z0-9-]{1,40}$/);
    }
  });
});

describe("évolutions de Puffy", () => {
  it("formes selon la part du programme : 15 %, 40 %, 70 %, 100 %", () => {
    const { evolutionStage, nextEvolution } = jest.requireActual("../lib/puffy/evolution") as typeof import("../lib/puffy/evolution");
    expect(evolutionStage(0, 231)).toBe(0);
    expect(evolutionStage(35, 231)).toBe(1);
    expect(evolutionStage(100, 231)).toBe(2);
    expect(evolutionStage(162, 231)).toBe(3);
    expect(evolutionStage(230, 231)).toBe(3);
    expect(evolutionStage(231, 231)).toBe(4);
    expect(nextEvolution(0, 231)).toMatchObject({ evolution: { stage: 1 }, lessonsLeft: 35 });
    expect(nextEvolution(231, 231)).toBeNull();
  });
});

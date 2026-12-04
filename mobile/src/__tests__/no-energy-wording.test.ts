// Garde-fou : le mot « énergie » a disparu de l'app (le concept s'appelle « vies illimitées 24 h / 7 jours »).
// Parcourt tout le code de src/ (hors contenu pédagogique synchronisé et tests) : aucune occurrence, ni dans
// les textes visibles (UI, notifications, alertes, VoiceOver, outils de test) ni dans les commentaires.
// Les noms internes en anglais (`energy`, `energyUntil`) restent autorisés : ils ne sont jamais affichés.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { CONSUMABLES } from "../services/purchases/catalog";
import { KIND_META } from "../features/notifications/kinds";

const SRC = join(__dirname, "..");
const SKIPPED = new Set(["content", "__tests__"]);
const WORD = /[ée]nergie/i;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return dir === SRC && SKIPPED.has(name) ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("aucune mention d'« énergie »", () => {
  it("aucune ligne de src/ ne contient le mot", () => {
    const found: string[] = [];
    for (const file of sourceFiles(SRC)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (WORD.test(line)) found.push(`${relative(SRC, file)}:${i + 1}`);
        });
    }
    expect(found).toEqual([]);
  });

  it("les packs et les notifications parlent de vies illimitées", () => {
    for (const p of CONSUMABLES) expect(p.title).not.toMatch(WORD);
    expect(CONSUMABLES.filter((p) => p.grant.kind === "energy").map((p) => p.title)).toEqual(["Vies illimitées 24 h", "Vies illimitées 7 jours"]);
    expect(KIND_META.energyEnding.label).toBe("Fin des vies illimitées");
  });

  it("le filtre détecte bien le mot", () => {
    expect(WORD.test("Pack d'énergie")).toBe(true);
    expect(WORD.test("Energie")).toBe(true);
    expect(WORD.test("energyUntil")).toBe(false);
  });
});

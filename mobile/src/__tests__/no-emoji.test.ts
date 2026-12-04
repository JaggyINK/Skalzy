// Garde-fou : l'interface n'utilise que les icônes 3D maison (src/components/Icon.tsx), jamais d'emoji Apple.
// Parcourt tout le code de src/ (hors contenu généré et tests) et échoue au premier pictogramme trouvé.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(__dirname, "..");
/** Dossiers ignorés : contenu synchronisé depuis ../content, et les tests eux-mêmes. */
const SKIPPED = new Set(["content", "__tests__"]);
/** Symboles autorisés : marques (© ® ™) et symboles typographiques gardés (flèches de texte, étoiles d'avis). */
const ALLOWED = new Set(["©", "®", "™", "→", "←", "★"]);
const PICTO = /\p{Extended_Pictographic}|️/gu;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return dir === SRC && SKIPPED.has(name) ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("aucun emoji dans l'interface", () => {
  const files = sourceFiles(SRC);

  it("trouve bien les sources à vérifier", () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files.some((f) => f.endsWith(join("components", "Icon.tsx")))).toBe(true);
  });

  it("n'a aucun pictogramme dans src/ (utiliser <Icon> ou <IconText>)", () => {
    const found: string[] = [];
    for (const file of files) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          for (const [char] of line.matchAll(PICTO)) {
            if (!ALLOWED.has(char)) found.push(`${relative(SRC, file)}:${i + 1} « ${char} »`);
          }
        });
    }
    expect(found).toEqual([]);
  });

  it("détecte bien un emoji (le filtre n'est pas trop permissif)", () => {
    const hits = (text: string) => [...text.matchAll(PICTO)].map(([c]) => c).filter((c) => !ALLOWED.has(c));
    expect(hits("Bravo 🎉")).toEqual(["🎉"]);
    expect(hits("Attention ⚠️")).toHaveLength(2);
    expect(hits("Skalzy™ → suite ★★★★★ ©")).toEqual([]);
  });
});

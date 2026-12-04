#!/usr/bin/env node
// Synchronise le contenu et la mascotte depuis la racine du dépôt vers l'app mobile.
//
// - content/curriculum.json + content/modules/*.json  ->  mobile/src/content/
//   + génère mobile/src/content/index.ts (imports typés)
// - assets/mascot/puffy-<theme>.png                   ->  mobile/assets/mascot/ (redimensionnées en 512²)
// - assets/mascot/poses/puffy-<theme>-<pose>.png      ->  mobile/assets/mascot/poses/
//   + génère mobile/src/mascot/poses.generated.ts
//
// - assets/modules/<module-id>.png                    ->  mobile/assets/modules/ (512²)
//   + génère mobile/src/content/images.ts
//
// - assets/icons/<nom>.png                            ->  mobile/assets/icons/ (128², 256² pour les tenues et les ligues)
//   + génère mobile/src/icons/icons.generated.ts (map nom -> require + type IconName)
//
// - docs/legal/{cgu-cgv,confidentialite,mentions-legales}.md -> mobile/src/content/legal.ts (lus dans l'app, hors ligne)
//
// Usage : npm run sync-content (lancé automatiquement en postinstall, prestart et preios).
// Les dossiers sources (content/, assets/) sont en lecture seule.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const mobileRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(mobileRoot, "..");

const THEMES = ["menthe", "indigo", "corail", "lime"];
const POSES = ["bravo", "oups", "fete", "reflechit", "gonfle", "degonfle"];
const OUTFITS = [
  "glasses", "cap", "scarf", "crown",
  "courier", "suit", "headset", "hardhat",
  "santa", "summer", "witch", "party",
  "hero", "diamond-crown", "astronaut", "boss",
];

const HEADER = "// Fichier généré par scripts/sync-content.mjs : ne pas modifier à la main.\n";

const MASCOT_SIZE = 512;

/**
 * Copie une image de la mascotte en la ramenant à 512² (les sources font 1024²) :
 * sips sur macOS, sinon simple copie.
 */
function copyImage(src, dest, size = MASCOT_SIZE) {
  if (process.platform === "darwin") {
    try {
      execFileSync("sips", ["-Z", String(size), src, "--out", dest], { stdio: "ignore" });
      return;
    } catch {
      console.warn(`[sync-content] sips indisponible pour ${src} : copie sans redimensionnement.`);
    }
  }
  copyFileSync(src, dest);
}

function resetDir(dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

function syncContent() {
  const srcContent = join(repoRoot, "content");
  const srcModules = join(srcContent, "modules");
  if (!existsSync(join(srcContent, "curriculum.json"))) {
    console.warn("[sync-content] content/curriculum.json introuvable : contenu non synchronisé.");
    return false;
  }

  const outDir = join(mobileRoot, "src/content");
  const outModules = join(outDir, "modules");
  resetDir(outModules);

  copyFileSync(join(srcContent, "curriculum.json"), join(outDir, "curriculum.json"));

  const curriculum = JSON.parse(readFileSync(join(srcContent, "curriculum.json"), "utf8"));
  const expectedIds = new Set(curriculum.modules.map((m) => m.id));

  const files = readdirSync(srcModules)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const entries = [];
  for (const file of files) {
    const id = file.replace(/\.json$/, "");
    // Vérification minimale : le JSON doit être lisible et correspondre au programme.
    const data = JSON.parse(readFileSync(join(srcModules, file), "utf8"));
    if (data.id !== id) throw new Error(`[sync-content] ${file} : id "${data.id}" différent du nom de fichier`);
    if (!expectedIds.has(id)) console.warn(`[sync-content] ${id} absent de curriculum.json (ignoré par l'app)`);
    copyFileSync(join(srcModules, file), join(outModules, file));
    entries.push({ id, order: data.order });
  }
  entries.sort((a, b) => a.order - b.order);

  const lines = [
    HEADER,
    'import type { Curriculum, Module } from "../types/content";',
    "",
    "// require() plutôt qu'import : évite que TypeScript infère le type de 1,5 Mo de JSON.",
    'export const curriculum = require("./curriculum.json") as Curriculum;',
    "",
    "export const modules: readonly Module[] = [",
    ...entries.map(({ id }) => `  require("./modules/${id}.json") as Module,`),
    "];",
    "",
  ];
  writeFileSync(join(outDir, "index.ts"), lines.join("\n"));
  console.log(`[sync-content] ${entries.length} modules synchronisés.`);
  return true;
}

function syncMascot() {
  const srcDir = join(repoRoot, "assets/mascot");
  const outDir = join(mobileRoot, "assets/mascot");
  const outPoses = join(outDir, "poses");
  mkdirSync(outDir, { recursive: true });
  resetDir(outPoses);

  for (const theme of THEMES) {
    const src = join(srcDir, `puffy-${theme}.png`);
    if (existsSync(src)) copyImage(src, join(outDir, `puffy-${theme}.png`));
    else if (!existsSync(join(outDir, `puffy-${theme}.png`))) {
      throw new Error(`[sync-content] mascotte manquante : assets/mascot/puffy-${theme}.png`);
    }
  }

  const found = [];
  const srcPoses = join(srcDir, "poses");
  for (const theme of THEMES) {
    for (const pose of POSES) {
      const name = `puffy-${theme}-${pose}.png`;
      if (existsSync(join(srcPoses, name))) {
        copyImage(join(srcPoses, name), join(outPoses, name));
        found.push({ theme, pose, name });
      }
    }
  }

  // Puffy portant une tenue (assets/mascot/outfits/puffy-<theme>-<tenue>.png), indexé `<theme>-outfit-<tenue>`.
  const srcOutfits = join(srcDir, "outfits");
  for (const theme of THEMES) {
    for (const outfit of OUTFITS) {
      const name = `puffy-${theme}-${outfit}.png`;
      if (existsSync(join(srcOutfits, name))) {
        copyImage(join(srcOutfits, name), join(outPoses, name));
        found.push({ theme, pose: `outfit-${outfit}`, name });
      }
    }
  }

  const lines = [
    HEADER,
    "/** Poses disponibles, indexées par `<theme>-<pose>` (tenues : `<theme>-outfit-<tenue>`). */",
    "export const POSE_IMAGES: Partial<Record<string, number>> = {",
    ...found.map(({ theme, pose, name }) => `  "${theme}-${pose}": require("../../assets/mascot/poses/${name}"),`),
    "};",
    "",
  ];
  mkdirSync(join(mobileRoot, "src/mascot"), { recursive: true });
  writeFileSync(join(mobileRoot, "src/mascot/poses.generated.ts"), lines.join("\n"));
  console.log(`[sync-content] mascotte : 4 thèmes, ${found.length} poses.`);
}

/** Illustrations 3D des modules : assets/modules/<module-id>.png (repli : icône générique). */
function syncModuleImages() {
  const srcDir = join(repoRoot, "assets/modules");
  const outDir = join(mobileRoot, "assets/modules");
  resetDir(outDir);
  const found = existsSync(srcDir)
    ? readdirSync(srcDir)
        .filter((f) => /^m\d{2}-[a-z0-9-]+\.png$/.test(f))
        .sort()
    : [];
  for (const file of found) copyImage(join(srcDir, file), join(outDir, file));

  const lines = [
    HEADER,
    "/** Illustrations disponibles, par id de module. Absent = repli sur une icône. */",
    "export const MODULE_IMAGES: Partial<Record<string, number>> = {",
    ...found.map((f) => `  "${f.replace(/\.png$/, "")}": require("../../assets/modules/${f}"),`),
    "};",
    "",
  ];
  writeFileSync(join(mobileRoot, "src/content/images.ts"), lines.join("\n"));
  console.log(`[sync-content] illustrations de modules : ${found.length}.`);
}

/** Taille des icônes : affichées à 40 pt au plus (@3x ≈ 120 px). */
const ICON_SIZE = 128;
/** Tenues posées sur Puffy et écussons de ligue : affichés jusqu'à ~110 pt, on garde la source 256². */
const isLargeIcon = (name) => ["sunglasses", "cap", "scarf", "crown"].includes(name) || name.startsWith("league-");

/** Icônes 3D maison : assets/icons/<nom>.png (hors sheets/). */
function syncIcons() {
  const srcDir = join(repoRoot, "assets/icons");
  const outDir = join(mobileRoot, "assets/icons");
  resetDir(outDir);
  const found = existsSync(srcDir)
    ? readdirSync(srcDir)
        .filter((f) => /^[a-z0-9-]+\.png$/.test(f))
        .sort()
    : [];
  if (found.length === 0) throw new Error("[sync-content] aucune icône dans assets/icons/");
  for (const file of found) {
    const name = file.replace(/\.png$/, "");
    copyImage(join(srcDir, file), join(outDir, file), isLargeIcon(name) ? 256 : ICON_SIZE);
  }

  const names = found.map((f) => f.replace(/\.png$/, ""));
  const lines = [
    HEADER,
    "/** Icônes 3D de l'app (remplacent les emojis), par nom de fichier. */",
    "export const ICONS = {",
    ...names.map((n) => `  "${n}": require("../../assets/icons/${n}.png") as number,`),
    "} as const;",
    "",
    "export type IconName = keyof typeof ICONS;",
    "",
  ];
  mkdirSync(join(mobileRoot, "src/icons"), { recursive: true });
  writeFileSync(join(mobileRoot, "src/icons/icons.generated.ts"), lines.join("\n"));
  console.log(`[sync-content] icônes : ${names.length}.`);
}

/** Documents légaux affichés dans l'app (Réglages, achat, compte). Absents = build en échec : jamais de page vide. */
const LEGAL_FILES = { terms: "cgu-cgv.md", privacy: "confidentialite.md", legalNotice: "mentions-legales.md" };

function syncLegal() {
  const srcDir = join(repoRoot, "docs/legal");
  const docs = {};
  for (const [page, file] of Object.entries(LEGAL_FILES)) {
    const path = join(srcDir, file);
    if (!existsSync(path)) throw new Error(`[sync-content] document légal manquant : docs/legal/${file}`);
    docs[page] = readFileSync(path, "utf8");
  }
  const lines = [
    HEADER,
    "/** Documents légaux (source : docs/legal/), en markdown. */",
    `export const LEGAL_DOCS = ${JSON.stringify(docs, null, 2)} as const;`,
    "",
  ];
  mkdirSync(join(mobileRoot, "src/content"), { recursive: true });
  writeFileSync(join(mobileRoot, "src/content/legal.ts"), lines.join("\n"));
  console.log(`[sync-content] documents légaux : ${Object.keys(docs).length}.`);
}

syncContent();
syncMascot();
syncModuleImages();
syncIcons();
syncLegal();

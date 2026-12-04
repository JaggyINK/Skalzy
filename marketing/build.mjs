#!/usr/bin/env node
// Visuels App Store de Skalzy, composés en HTML puis « photographiés » au pixel près par Chrome (macOS).
// Sortie : assets/app-store/marketing/ (captures vitrine 1206 × 2622, en-tête 5244 × 2950, résultats de recherche 3840 × 2560).
// Usage : node marketing/build.mjs   (captures brutes lues dans assets/app-store/captures/)
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "assets/app-store/marketing");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const url = (p) => pathToFileURL(join(root, p)).href;

const font = (w, file) =>
  `@font-face{font-family:Nunito;font-weight:${w};src:url("${url(`site/public/fonts/${file}`)}") format("truetype")}`;
const BASE_CSS = `
${font(700, "Nunito_700Bold.ttf")}${font(800, "Nunito_800ExtraBold.ttf")}${font(900, "Nunito_900Black.ttf")}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%;overflow:hidden}
body{font-family:Nunito,sans-serif;color:#10231A;-webkit-font-smoothing:antialiased}
.phone{position:absolute;background:#0c0d0e;box-shadow:0 60px 120px -40px rgba(16,35,26,.45),inset 0 0 0 4px #2a2c2e}
.phone img.screen{display:block;width:100%;height:auto}
.island{position:absolute;left:50%;transform:translateX(-50%);background:#000;border-radius:999px}
.puffy{position:absolute;filter:drop-shadow(0 30px 40px rgba(16,35,26,.25))}
`;

const THEMES = {
  mint: { bg: "linear-gradient(170deg,#E3FAEF 0%,#C9F2DD 55%,#9FE8C3 100%)", accent: "#157A4C" },
  coral: { bg: "linear-gradient(170deg,#FFF1EA 0%,#FFD9C8 55%,#FFB89B 100%)", accent: "#C2452A" },
  sky: { bg: "linear-gradient(170deg,#EAF4FF 0%,#D2E7FF 55%,#AFD3FF 100%)", accent: "#1F5FA8" },
  sun: { bg: "linear-gradient(170deg,#FFF8E1 0%,#FFEDB3 55%,#FFDB73 100%)", accent: "#9A6A00" },
};

/**
 * Capture vitrine : titre en haut, iPhone dont le bas sort du cadre, Puffy en accent.
 * W × H : 1206 × 2622 (iPhone 6,3") ou 2007 × 2853 (iPhone Duo) ; tout est proportionnel à la hauteur.
 */
function slide({ shot, kicker, title, theme, puffy, puffySide = "right" }, W = 1206, H = 2622) {
  const t = THEMES[theme];
  const k = H / 2622;
  const phoneW = Math.round(880 * k);
  const pad = Math.round(22 * k);
  const radius = Math.round(130 * k);
  const phoneLeft = Math.round((W - phoneW) / 2);
  const puffyW = Math.round(330 * k);
  const puffyLeft = puffySide === "right" ? phoneLeft + phoneW - Math.round(180 * k) : phoneLeft - Math.round(150 * k);
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${BASE_CSS}
body{background:${t.bg};width:${W}px;height:${H}px;position:relative}
.text{position:absolute;top:${Math.round(150 * k)}px;left:${Math.round(90 * k)}px;right:${Math.round(90 * k)}px;text-align:center}
.kicker{font-weight:900;font-size:${Math.round(40 * k)}px;letter-spacing:${Math.round(5 * k)}px;text-transform:uppercase;color:${t.accent};margin-bottom:${Math.round(26 * k)}px}
h1{font-weight:900;font-size:${Math.round(104 * k)}px;line-height:1.06;letter-spacing:-1.5px;max-width:${Math.round(1030 * k)}px;margin:0 auto}
.phone{left:${phoneLeft}px;top:${Math.round(720 * k)}px;width:${phoneW}px;padding:${pad}px;border-radius:${radius}px}
.phone img.screen{border-radius:${radius - pad}px;width:${phoneW - pad * 2}px}
.island{top:${pad + Math.round(30 * k)}px;width:${Math.round(230 * k)}px;height:${Math.round(66 * k)}px}
.puffy{width:${puffyW}px;left:${puffyLeft}px;top:${Math.round(560 * k)}px}
</style></head><body>
<div class="text"><p class="kicker">${kicker}</p><h1>${title}</h1></div>
<div class="phone"><img class="screen" src="${url(`assets/app-store/captures/${shot}`)}"><div class="island"></div></div>
<img class="puffy" src="${url(puffy)}">
</body></html>`;
}

/**
 * En-tête de la page produit (5244 × 2950). Sur iPhone, Apple n'affiche qu'environ x 1070 à 4170 et y 0 à 1930
 * (le bas passe sous la fiche) ; en panoramique (3840 × 1646), environ y 350 à 2600. Titre en haut, iPhone groupés
 * au centre juste dessous, Puffy à droite : tout reste dans la zone commune.
 */
function header() {
  const phones = [
    { shot: "02-module.png", left: 1300, top: 1330, rot: -8, w: 720 },
    { shot: "04-ask.png", left: 3220, top: 1330, rot: 8, w: 720 },
    { shot: "01-home.png", left: 2207, top: 1180, rot: 0, w: 830 },
  ];
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${BASE_CSS}
body{width:5244px;height:2950px;position:relative;background:radial-gradient(70% 90% at 50% 35%,#FFFFFF 0%,#E3FAEF 45%,#A8EBC9 100%)}
.text{position:absolute;left:1522px;width:2200px;top:380px;text-align:center}
.kicker{font-weight:900;font-size:76px;letter-spacing:10px;text-transform:uppercase;color:#157A4C;margin-bottom:28px}
h1{font-weight:900;font-size:200px;line-height:1.04;letter-spacing:-4px}
p.lead{font-weight:800;font-size:80px;line-height:1.3;color:#3D5248;margin-top:30px}
.phone{padding:18px;border-radius:110px}
.phone img.screen{border-radius:92px}
.island{top:42px;width:200px;height:56px}
</style></head><body>
<div class="text"><p class="kicker">Skalzy</p><h1>De zéro à ta<br>première vente</h1><p class="lead">L'e-commerce en 5 minutes par jour</p></div>
${phones
  .map(
    (p) =>
      `<div class="phone" style="left:${p.left}px;top:${p.top}px;width:${p.w}px;transform:rotate(${p.rot}deg)"><img class="screen" src="${url(`assets/app-store/captures/${p.shot}`)}"><div class="island"></div></div>`,
  )
  .join("")}
<img class="puffy" style="width:520px;left:3600px;top:1000px" src="${url("assets/mascot/poses/puffy-menthe-fete.png")}">
</body></html>`;
}

/** Résultats de recherche (3840 × 2560, format 3:2) : titre en haut, 3 iPhone centrés, Puffy. */
function searchResult() {
  const phones = [
    { shot: "02-module.png", left: 640, top: 1180, rot: -7, w: 760 },
    { shot: "01-home.png", left: 1490, top: 980, rot: 0, w: 860 },
    { shot: "04-ask.png", left: 2440, top: 1180, rot: 7, w: 760 },
  ];
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${BASE_CSS}
body{width:3840px;height:2560px;position:relative;background:radial-gradient(120% 110% at 50% 0%,#FFFFFF 0%,#E3FAEF 40%,#9FE8C3 100%)}
.text{position:absolute;top:210px;left:0;right:0;text-align:center}
.kicker{font-weight:900;font-size:84px;letter-spacing:10px;text-transform:uppercase;color:#157A4C;margin-bottom:40px}
h1{font-weight:900;font-size:230px;line-height:1.02;letter-spacing:-5px}
.phone{padding:20px;border-radius:120px}
.phone img.screen{border-radius:100px}
.island{top:46px;width:210px;height:60px}
</style></head><body>
<div class="text"><p class="kicker">L'e-commerce en 5 minutes par jour</p><h1>De zéro à ta première vente</h1></div>
${phones
  .map(
    (p) =>
      `<div class="phone" style="left:${p.left}px;top:${p.top}px;width:${p.w}px;transform:rotate(${p.rot}deg)"><img class="screen" src="${url(`assets/app-store/captures/${p.shot}`)}"><div class="island"></div></div>`,
  )
  .join("")}
<img class="puffy" style="width:640px;left:3060px;top:1500px" src="${url("assets/mascot/poses/puffy-menthe-fete.png")}">
</body></html>`;
}

const SLIDES = [
  { file: "01-premiere-vente", shot: "01-home.png", kicker: "Skalzy", title: "De zéro à ta première vente", theme: "mint", puffy: "assets/mascot/poses/puffy-menthe-fete.png" },
  { file: "02-parcours", shot: "02-module.png", kicker: "26 modules", title: "Un parcours clair, étape par étape", theme: "coral", puffy: "assets/mascot/outfits/puffy-menthe-cap.png", puffySide: "left" },
  { file: "03-lecon", shot: "03-lesson.png", kicker: "5 minutes par jour", title: "Une notion par leçon, avec des exemples concrets", theme: "sky", puffy: "assets/mascot/poses/puffy-menthe-reflechit.png" },
  { file: "04-puffy", shot: "04-ask.png", kicker: "Demande à Puffy", title: "Une question ? Puffy répond avec tes cours", theme: "mint", puffy: "assets/mascot/outfits/puffy-menthe-glasses.png", puffySide: "left" },
  { file: "05-garde-robe", shot: "05-shop.png", kicker: "Garde-robe", title: "Gagne des gemmes, habille Puffy", theme: "sun", puffy: "assets/mascot/outfits/puffy-menthe-crown.png" },
  { file: "06-ligues", shot: "06-league.png", kicker: "Ligues", title: "Chaque semaine, grimpe jusqu'au Diamant", theme: "coral", puffy: "assets/mascot/poses/puffy-menthe-bravo.png", puffySide: "left" },
];

function render(html, name, w, h, dest = out) {
  const tmp = mkdtempSync(join(tmpdir(), "skalzy-mkt-"));
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, html);
  execFileSync(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--allow-file-access-from-files",
    "--force-device-scale-factor=1",
    "--virtual-time-budget=3000",
    `--window-size=${w},${h}`,
    `--screenshot=${join(dest, `${name}.png`)}`,
    pathToFileURL(file).href,
  ], { stdio: "ignore" });
  rmSync(tmp, { recursive: true, force: true });
}

mkdirSync(out, { recursive: true });
for (const s of SLIDES) render(slide(s), s.file, 1206, 2622);
// iPhone Duo (écran plus large) : mêmes visuels, cadrés pour 2007 × 2853.
const duo = join(out, "iphone-duo");
mkdirSync(duo, { recursive: true });
for (const s of SLIDES) render(slide(s, 2007, 2853), s.file, 2007, 2853, duo);
render(header(), "en-tete", 5244, 2950);
render(searchResult(), "resultats-recherche", 3840, 2560);
console.log(`[marketing] ${SLIDES.length} captures, en-tête et résultats de recherche -> assets/app-store/marketing/`);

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

/** Capture vitrine : titre en haut, iPhone dont le bas sort du cadre, Puffy en accent. */
function slide({ shot, kicker, title, theme, puffy, puffySide = "right" }) {
  const t = THEMES[theme];
  const W = 1206;
  const phoneW = 880;
  const pad = 22;
  const screenW = phoneW - pad * 2;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${BASE_CSS}
body{background:${t.bg};width:${W}px;height:2622px;position:relative}
.text{position:absolute;top:150px;left:90px;right:90px;text-align:center}
.kicker{font-weight:900;font-size:40px;letter-spacing:5px;text-transform:uppercase;color:${t.accent};margin-bottom:26px}
h1{font-weight:900;font-size:104px;line-height:1.06;letter-spacing:-1.5px}
.phone{left:${(W - phoneW) / 2}px;top:720px;width:${phoneW}px;padding:${pad}px;border-radius:130px}
.phone img.screen{border-radius:${130 - pad}px;width:${screenW}px}
.island{top:${pad + 30}px;width:230px;height:66px}
.puffy{width:330px;${puffySide}:20px;top:560px}
</style></head><body>
<div class="text"><p class="kicker">${kicker}</p><h1>${title}</h1></div>
<div class="phone"><img class="screen" src="${url(`assets/app-store/captures/${shot}`)}"><div class="island"></div></div>
<img class="puffy" src="${url(puffy)}">
</body></html>`;
}

/** En-tête de la page produit (5244 × 2950) : contenu clé centré verticalement (recadrage possible en 3840 × 1646). */
function header() {
  const phones = [
    { shot: "02-module.png", left: 2620, top: 760, rot: -8, w: 760 },
    { shot: "01-home.png", left: 3300, top: 520, rot: 0, w: 860 },
    { shot: "04-ask.png", left: 4080, top: 760, rot: 8, w: 760 },
  ];
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${BASE_CSS}
body{width:5244px;height:2950px;position:relative;background:radial-gradient(120% 120% at 85% 20%,#FFFFFF 0%,#E3FAEF 35%,#B5EDD0 100%)}
.text{position:absolute;left:330px;top:50%;transform:translateY(-50%);width:2150px}
.kicker{font-weight:900;font-size:96px;letter-spacing:10px;text-transform:uppercase;color:#157A4C;margin-bottom:60px}
h1{font-weight:900;font-size:290px;line-height:1.02;letter-spacing:-6px}
p.lead{font-weight:700;font-size:112px;line-height:1.35;color:#3D5248;margin-top:80px}
.phone{padding:20px;border-radius:120px}
.phone img.screen{border-radius:100px}
.island{top:46px;width:210px;height:60px}
</style></head><body>
<div class="text"><p class="kicker">Skalzy</p><h1>De zéro à ta première vente</h1><p class="lead">L'e-commerce en 5 minutes par jour, avec Puffy.</p></div>
${phones
  .map(
    (p) =>
      `<div class="phone" style="left:${p.left}px;top:${p.top}px;width:${p.w}px;transform:rotate(${p.rot}deg)"><img class="screen" src="${url(`assets/app-store/captures/${p.shot}`)}"><div class="island"></div></div>`,
  )
  .join("")}
<img class="puffy" style="width:820px;left:2200px;top:1880px" src="${url("assets/mascot/poses/puffy-menthe-fete.png")}">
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

function render(html, name, w, h) {
  const dir = mkdtempSync(join(tmpdir(), "skalzy-mkt-"));
  const file = join(dir, `${name}.html`);
  writeFileSync(file, html);
  execFileSync(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--allow-file-access-from-files",
    "--force-device-scale-factor=1",
    "--virtual-time-budget=3000",
    `--window-size=${w},${h}`,
    `--screenshot=${join(out, `${name}.png`)}`,
    pathToFileURL(file).href,
  ], { stdio: "ignore" });
  rmSync(dir, { recursive: true, force: true });
}

mkdirSync(out, { recursive: true });
for (const s of SLIDES) render(slide(s), s.file, 1206, 2622);
render(header(), "en-tete", 5244, 2950);
render(searchResult(), "resultats-recherche", 3840, 2560);
console.log(`[marketing] ${SLIDES.length} captures, en-tête et résultats de recherche -> assets/app-store/marketing/`);

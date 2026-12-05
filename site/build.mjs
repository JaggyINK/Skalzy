#!/usr/bin/env node
// Génère le site statique de Skalzy dans site/dist (Cloudflare Pages : commande `node site/build.mjs`, dossier `site/dist`).
// Sources : site/config.json, site/public/ (images, polices, CSS), content/ (programme) et docs/legal/ (pages légales).
// Aucune dépendance : Node 18+ suffit.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = dirname(fileURLToPath(import.meta.url));
const root = join(siteDir, "..");
const dist = join(siteDir, "dist");
const config = JSON.parse(readFileSync(join(siteDir, "config.json"), "utf8"));

// --- Contenu de l'app ---------------------------------------------------------------------------

const curriculum = JSON.parse(readFileSync(join(root, "content/curriculum.json"), "utf8"));
const modules = curriculum.modules
  .map((m) => {
    const data = JSON.parse(readFileSync(join(root, "content/modules", `${m.id}.json`), "utf8"));
    return { ...m, description: data.description, lessonCount: data.lessons.length, gameCount: (data.games ?? []).length };
  })
  .sort((a, b) => a.order - b.order);
const parcours = curriculum.parcours.slice().sort((a, b) => a.order - b.order);
const totals = {
  modules: modules.length,
  lessons: modules.reduce((n, m) => n + m.lessonCount, 0),
  games: modules.reduce((n, m) => n + m.gameCount, 0),
  parcours: parcours.length,
};

// --- Outils -------------------------------------------------------------------------------------

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const PICTO = /\p{Extended_Pictographic}|️/gu;
const noEmoji = (s) => s.replace(PICTO, "").replace(/\s{2,}/g, " ").trim();

const LEGAL = [
  { file: "cgu-cgv.md", slug: "cgu", title: "Conditions générales (CGU / CGV)" },
  { file: "confidentialite.md", slug: "confidentialite", title: "Politique de confidentialité" },
  { file: "mentions-legales.md", slug: "mentions-legales", title: "Mentions légales" },
];
const LEGAL_LINK = Object.fromEntries(LEGAL.map((l) => [l.file, `/${l.slug}/`]));

/** Ligne de markdown -> HTML : **gras**, [liens](cible), adresses https:// et emails nus. */
function inline(text) {
  const TOKEN = /\[([^\]]+)\]\(([^)]+)\)|(https?:\/\/[^\s)<]+[^\s).,;:!?»<])|([\w.+-]+@[\w-]+\.[\w.-]*\w)|\*\*([^*]+)\*\*/g;
  let out = "";
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    out += esc(text.slice(last, m.index));
    if (m[1] !== undefined) {
      const file = m[2].replace(/^\.\//, "");
      const href = LEGAL_LINK[file] ?? m[2];
      out += `<a href="${esc(href)}">${inline(m[1])}</a>`;
    } else if (m[3] !== undefined) out += `<a href="${esc(m[3])}" rel="noopener">${esc(m[3])}</a>`;
    else if (m[4] !== undefined) out += `<a href="mailto:${esc(m[4])}">${esc(m[4])}</a>`;
    else out += `<strong>${inline(m[5])}</strong>`;
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}

const slugify = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Markdown des documents légaux -> HTML (titres, listes, tableaux, paragraphes). Renvoie aussi le sommaire. */
function legalHtml(source) {
  const lines = source.replace(/\r/g, "").split("\n");
  const html = [];
  const toc = [];
  let para = [];
  const flush = () => {
    if (para.length) html.push(`<p>${para.map(inline).join("<br>")}</p>`);
    para = [];
  };
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      flush();
      if (h[1].length === 1) continue; // titre de page déjà dans le gabarit
      const id = slugify(h[2]);
      if (h[1].length === 2) toc.push({ id, text: h[2] });
      html.push(`<h${h[1].length} id="${id}">${inline(h[2])}</h${h[1].length}>`);
    } else if (/^_.+_$/.test(line.trim())) {
      flush();
      html.push(`<p class="meta">${inline(line.trim().slice(1, -1))}</p>`);
    } else if (line.trim().startsWith("|") && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1] ?? "")) {
      flush();
      const head = cells(line);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(cells(lines[i++]));
      i--;
      html.push(
        `<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows
          .map((r) => `<tr>${r.map((c, k) => `<td data-label="${esc(head[k] ?? "")}">${inline(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table></div>`,
      );
    } else if (/^\s*(-|\d+\.)\s+/.test(line)) {
      flush();
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && /^\s*(-|\d+\.)\s+/.test(lines[i])) {
        let item = lines[i].replace(/^\s*(-|\d+\.)\s+/, "");
        while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1]) && !/^\s*(-|\d+\.)\s+/.test(lines[i + 1])) item += ` ${lines[++i].trim()}`;
        items.push(`<li>${inline(item)}</li>`);
        i++;
      }
      i--;
      html.push(`<${ordered ? "ol" : "ul"}>${items.join("")}</${ordered ? "ol" : "ul"}>`);
    } else if (!line.trim()) flush();
    else para.push(line);
  }
  flush();
  return { html: html.join("\n"), toc };
}

// --- Gabarit ------------------------------------------------------------------------------------

const storeButton = (extra = "") =>
  config.appStoreLive
    ? `<a class="store ${extra}" href="${esc(config.appStoreUrl)}"><img src="/img/icons/bolt.png" alt="" width="22" height="22"><span><small>Télécharger dans</small>l'App Store</span></a>`
    : `<span class="store store--soon ${extra}" aria-label="Bientôt sur l'App Store"><img src="/img/icons/sparkles.png" alt="" width="22" height="22"><span><small>Bientôt sur</small>l'App Store</span></span>`;

function page({ path, title, description, body, bodyClass = "" }) {
  const url = `${config.siteUrl}${path}`;
  const fullTitle = path === "/" ? `Skalzy · ${title}` : `${title} · Skalzy`;
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(config.siteUrl)}/img/og.png">
<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#2BD48A">
${config.appStoreId && config.appStoreLive ? `<meta name="apple-itunes-app" content="app-id=${esc(config.appStoreId)}">` : ""}
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/Nunito_900Black.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>
<body class="${bodyClass}">
<a class="skip" href="#contenu">Aller au contenu</a>
<header class="top">
  <nav class="wrap nav" aria-label="Navigation principale">
    <a class="brand" href="/"><img src="/img/puffy/puffy-menthe.png" alt="" width="40" height="40"><span>Skalzy</span></a>
    <div class="nav-links">
      <a href="/#programme">Programme</a>
      <a href="/#fonctionnalites">Fonctionnalités</a>
      <a href="/#tarifs">Tarifs</a>
      <a href="/#faq">FAQ</a>
    </div>
    <a class="btn btn--small" href="/#liste-attente">${config.appStoreLive ? "Télécharger" : "Me prévenir"}</a>
  </nav>
</header>
<main id="contenu">
${body}
</main>
<footer class="foot">
  <div class="wrap foot-grid">
    <div>
      <a class="brand" href="/"><img src="/img/puffy/puffy-menthe.png" alt="" width="36" height="36"><span>Skalzy</span></a>
      <p class="muted">Apprends l'e-commerce en 5 minutes par jour, avec Puffy.</p>
    </div>
    <div>
      <h2 class="foot-title">Suis Skalzy</h2>
      ${[["Instagram", config.social?.instagram], ["Facebook", config.social?.facebook], ["YouTube", config.social?.youtube]]
        .filter(([, href]) => href)
        .map(([label, href]) => `<a href="${esc(href)}" rel="noopener">${label}</a>`)
        .join("\n      ")}
    </div>
    <div>
      <h2 class="foot-title">Aide</h2>
      <a href="/support/">Support</a>
      <a href="mailto:${esc(config.supportEmail)}">${esc(config.supportEmail)}</a>
    </div>
    <div>
      <h2 class="foot-title">Légal</h2>
      ${LEGAL.map((l) => `<a href="/${l.slug}/">${esc(l.title)}</a>`).join("\n      ")}
    </div>
  </div>
  <p class="wrap muted small">© ${new Date().getFullYear()} Skalzy. Apple et App Store sont des marques d'Apple Inc.</p>
</footer>
</body>
</html>
`;
}

// --- Pages --------------------------------------------------------------------------------------

const phone = (shot, alt, cls = "") =>
  `<figure class="phone ${cls}"><img src="/img/shots/${shot}.jpg" alt="${esc(alt)}" width="430" height="932" loading="lazy"></figure>`;

const waitlist = () => {
  const form = config.waitlistAction
    ? `<form class="waitlist" action="${esc(config.waitlistAction)}" method="post" data-waitlist>
      <label class="sr" for="email">Ton adresse email</label>
      <div class="waitlist-row">
        <input id="email" name="EMAIL" type="email" autocomplete="email" placeholder="ton@email.fr" required>
        <button class="btn" type="submit">Me prévenir</button>
      </div>
      <label class="consent"><input type="checkbox" name="OPT_IN" value="1" required> J'accepte de recevoir un email de Skalzy au lancement de l'app (et c'est tout). Désinscription en un clic. <a href="/confidentialite/#4-qui-a-acces-a-tes-donnees">En savoir plus</a></label>
      <input type="text" name="email_address_check" value="" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <input type="hidden" name="locale" value="fr">
      <p class="waitlist-done" role="status" hidden>C'est noté ! Confirme ton adresse grâce à l'email que tu vas recevoir.</p>
      <p class="waitlist-error" role="alert" hidden>Oups, ça n'a pas marché. Réessaie dans un instant.</p>
    </form>`
    : `<p class="muted">La liste d'attente ouvre très bientôt.</p>`;
  return form;
};

function home() {
  const programme = parcours
    .map((p) => {
      const list = modules.filter((m) => m.parcours === p.id);
      return `<section class="parcours">
      <h3>${esc(noEmoji(p.title))} <span class="muted">· ${list.length} modules</span></h3>
      <div class="modules">
        ${list
          .map(
            (m) => `<article class="module">
          ${moduleImage(m.id) ? `<img src="/img/modules/${moduleImage(m.id)}" alt="" width="96" height="96" loading="lazy">` : ""}
          <div><h4>${esc(m.title)}</h4><p>${m.lessonCount} leçons${m.gameCount ? ` · ${m.gameCount} mini-jeu${m.gameCount > 1 ? "x" : ""}` : ""}</p></div>
        </article>`,
          )
          .join("\n        ")}
      </div>
    </section>`;
    })
    .join("\n");

  const faq = [
    ["Skalzy est-il gratuit ?", `Oui. Tu peux commencer gratuitement, choisir jusqu'à 3 modules et apprendre avec 5 vies qui se rechargent. Skalzy Pro débloque tous les modules et les vies illimitées.`],
    ["Je n'y connais rien en e-commerce, c'est pour moi ?", `Oui, c'est fait pour ça. Au premier lancement, tu indiques ton niveau et Skalzy te propose un parcours adapté, des toutes premières bases jusqu'à la publicité et à l'IA.`],
    ["Combien de temps par jour ?", `Une leçon dure 3 à 5 minutes. Tu choisis ton objectif quotidien, et Puffy te rappelle de garder ta série si tu le souhaites.`],
    ["Le contenu est-il à jour ?", `Les leçons sont relues régulièrement, notamment sur la publicité en ligne et l'IA, qui changent vite. Les règles fiscales et juridiques sont présentées à titre pédagogique : vérifie toujours ta situation auprès des sources officielles.`],
    ["Sur quels appareils ?", `Skalzy est une app iPhone. Les leçons déjà téléchargées fonctionnent même hors connexion.`],
    ["Comment résilier Skalzy Pro ?", `À tout moment, depuis les réglages de ton iPhone : Réglages, ton nom, Abonnements, Skalzy. Tu gardes Pro jusqu'à la fin de la période payée.`],
    ["Que faites-vous de mes données ?", `Le strict nécessaire pour faire marcher l'app, sans publicité ni revente. Les questions posées à Puffy restent sur ton iPhone. Tout est détaillé dans la <a href="/confidentialite/">politique de confidentialité</a>.`],
  ];

  const body = `
<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-text">
      <p class="eyebrow">${config.appStoreLive ? "Disponible sur iPhone" : "Bientôt sur iPhone"}</p>
      <h1>De zéro à ta première vente</h1>
      <p class="lead">Apprends l'e-commerce en 5 minutes par jour : des leçons courtes, des exercices et des mini-jeux, avec Puffy pour t'accompagner à chaque étape.</p>
      <div class="hero-cta">
        ${storeButton()}
        ${config.appStoreLive ? "" : `<a class="btn btn--ghost" href="#liste-attente">Être prévenu·e du lancement</a>`}
      </div>
      <ul class="stats" aria-label="Skalzy en chiffres">
        <li><strong>${totals.modules}</strong> modules</li>
        <li><strong>${totals.lessons}</strong> leçons</li>
        <li><strong>${totals.games}</strong> mini-jeux</li>
      </ul>
    </div>
    <div class="hero-visual" aria-hidden="true">
      ${phone("home", "")}
      <img class="float puffy-hero" src="/img/puffy/puffy-menthe-fete.png" alt="" width="200" height="200">
    </div>
  </div>
</section>

<section class="section" id="comment">
  <div class="wrap">
    <h2 class="center">Comment ça marche</h2>
    <div class="steps">
      <article class="step"><span class="num">1</span><h3>Choisis ton parcours</h3><p>Indique ton niveau : Skalzy te propose les modules dans le bon ordre, de la niche à la publicité.</p>${phone("module", "Parcours d'un module, étape par étape")}</article>
      <article class="step"><span class="num">2</span><h3>Apprends en 5 minutes</h3><p>Une notion par leçon, des exemples concrets, puis des exercices variés pour ancrer ce que tu viens de voir.</p>${phone("lesson", "Une carte de leçon sur la définition d'une niche")}</article>
      <article class="step"><span class="num">3</span><h3>Progresse en jouant</h3><p>XP, série de jours, quêtes, trophées et ligues hebdomadaires : de quoi revenir chaque jour avec plaisir.</p>${phone("league", "Les ligues hebdomadaires")}</article>
    </div>
  </div>
</section>

<section class="section section--tint" id="programme">
  <div class="wrap">
    <h2 class="center">Le programme</h2>
    <p class="center lead">${totals.parcours} parcours pour passer de l'idée aux premières ventes, puis à l'automatisation.</p>
    ${programme}
  </div>
</section>

<section class="section" id="fonctionnalites">
  <div class="wrap">
    <h2 class="center">Pensé pour te faire avancer</h2>
    <div class="feature">
      <div><img src="/img/icons/sparkles.png" alt="" width="56" height="56"><h3>Demande à Puffy</h3><p>Une question en route ? Puffy cherche la réponse dans tes cours et te dit quelle leçon relire. Tout se passe sur ton iPhone.</p></div>
      ${phone("ask", "Puffy répond à une question sur les fournisseurs")}
    </div>
    <div class="feature feature--reverse">
      <div><img src="/img/icons/gem.png" alt="" width="56" height="56"><h3>Habille Puffy</h3><p>Gagne des gemmes en apprenant et offre à Puffy l'une de ses 16 tenues : métiers, saisons, et quelques pièces de prestige.</p>
        <div class="outfits">${["glasses", "crown", "astronaut", "boss"].map((o) => `<img src="/img/puffy/outfit-${o}.png" alt="" width="72" height="72" loading="lazy">`).join("")}</div>
      </div>
      ${phone("shop", "La garde-robe de Puffy")}
    </div>
    <div class="cards">
      <article class="card"><img src="/img/icons/flame.png" alt="" width="48" height="48"><h3>Ta série</h3><p>Un rappel à l'heure de ton choix pour garder le rythme.</p></article>
      <article class="card"><img src="/img/icons/trophy.png" alt="" width="48" height="48"><h3>Ligues et amis</h3><p>Chaque semaine, monte de Bronze à Diamant et suis tes amis.</p></article>
      <article class="card"><img src="/img/icons/controller.png" alt="" width="48" height="48"><h3>Mini-jeux</h3><p>Simulateurs de marge, chasse aux erreurs, rounds de vitesse…</p></article>
      <article class="card"><div class="themes">${["menthe", "corail", "indigo", "lime"].map((t) => `<img src="/img/puffy/puffy-${t}.png" alt="" width="40" height="40" loading="lazy">`).join("")}</div><h3>4 couleurs</h3><p>Choisis le Puffy qui te ressemble, en clair ou en sombre.</p></article>
    </div>
  </div>
</section>

<section class="section section--tint" id="tarifs">
  <div class="wrap">
    <h2 class="center">Gratuit pour commencer</h2>
    <div class="plans">
      <article class="plan">
        <h3>Gratuit</h3>
        <p class="price">0 €</p>
        <ul class="ticks"><li>3 modules au choix</li><li>5 vies qui se rechargent</li><li>Ligues, quêtes, trophées</li><li>Demande à Puffy</li></ul>
      </article>
      <article class="plan plan--pro">
        <p class="badge">7 jours offerts sur l'annuel</p>
        <h3>Skalzy Pro</h3>
        <p class="price">${esc(config.prices.yearly)} <span>/ an</span></p>
        <p class="muted">ou ${esc(config.prices.monthly)} / mois</p>
        <ul class="ticks"><li>Les ${totals.modules} modules</li><li>Tous les mini-jeux</li><li>Vies illimitées</li><li>Sans engagement, résiliable à tout moment</li></ul>
      </article>
    </div>
    <p class="center small muted">Prix TTC en France. Paiement et résiliation via ton compte Apple.</p>
  </div>
</section>

<section class="section" id="liste-attente">
  <div class="wrap narrow center">
    <img class="float" src="/img/puffy/puffy-menthe-bravo.png" alt="" width="140" height="140">
    <h2>${config.appStoreLive ? "Skalzy est disponible" : "Sois là dès le lancement"}</h2>
    <p class="lead">${config.appStoreLive ? "Télécharge l'app et commence ta première leçon aujourd'hui." : "Laisse ton email : on te prévient le jour où Skalzy arrive sur l'App Store. Un seul email, promis."}</p>
    ${config.appStoreLive ? storeButton("store--center") : waitlist()}
  </div>
</section>

<section class="section section--tint" id="faq">
  <div class="wrap narrow">
    <h2 class="center">Questions fréquentes</h2>
    ${faq.map(([q, a]) => `<details class="qa"><summary>${esc(q)}</summary><p>${a}</p></details>`).join("\n    ")}
  </div>
</section>
<script src="/site.js" defer></script>`;
  return page({
    path: "/",
    title: "De zéro à ta première vente",
    description: `Apprends l'e-commerce en 5 minutes par jour sur iPhone : ${totals.modules} modules, ${totals.lessons} leçons et des mini-jeux, avec Puffy.`,
    body,
    bodyClass: "home",
  });
}

/** Illustration d'un module : les fichiers s'appellent mNN-<nom>.png, on les retrouve par le préfixe mNN. */
const moduleImages = new Map(
  readdirSync(join(siteDir, "public/img/modules"))
    .filter((f) => /^m\d{2}-.*\.png$/.test(f))
    .map((f) => [f.slice(0, 3), f]),
);
const moduleImage = (id) => moduleImages.get(id.slice(0, 3)) ?? null;

function legalPage({ file, slug, title }) {
  const { html, toc } = legalHtml(readFileSync(join(root, "docs/legal", file), "utf8"));
  const body = `
<article class="wrap legal">
  <h1>${esc(title)}</h1>
  <nav class="toc" aria-label="Sommaire"><details><summary>Sommaire</summary><ol>${toc.map((t) => `<li><a href="#${t.id}">${inline(t.text)}</a></li>`).join("")}</ol></details></nav>
  ${html}
</article>`;
  return page({ path: `/${slug}/`, title, description: `${title} de l'application Skalzy.`, body, bodyClass: "doc" });
}

function support() {
  const body = `
<article class="wrap legal">
  <h1>Support</h1>
  <p class="lead">Une question, un souci avec un achat, une idée ? On te répond avec plaisir.</p>
  <div class="cards cards--2">
    <article class="card"><img src="/img/icons/gift.png" alt="" width="48" height="48"><h2>Nous écrire</h2><p><a href="mailto:${esc(config.supportEmail)}?subject=Skalzy%20%3A%20une%20question">${esc(config.supportEmail)}</a></p><p class="muted small">Dans l'app : Profil, Réglages, Nous contacter (ta version de l'app est ajoutée automatiquement).</p></article>
    <article class="card"><img src="/img/icons/books.png" alt="" width="48" height="48"><h2>Questions fréquentes</h2><p><a href="/#faq">Voir la FAQ</a></p></article>
  </div>
  <h2 id="abonnement">Gérer ou résilier Skalzy Pro</h2>
  <p>Sur ton iPhone : <strong>Réglages, ton nom, Abonnements, Skalzy</strong>. Ou dans l'app : <strong>Profil, Réglages, Gérer mon abonnement</strong>. Tu gardes Pro jusqu'à la fin de la période déjà payée.</p>
  <h2 id="remboursement">Demander un remboursement</h2>
  <p>Les paiements passent par Apple : les remboursements se demandent sur <a href="https://reportaproblem.apple.com" rel="noopener">reportaproblem.apple.com</a>. Si un achat n'apparaît pas dans l'app, écris-nous : on vérifie et on corrige.</p>
  <h2 id="restaurer">Restaurer mes achats</h2>
  <p>Après un changement d'iPhone ou une réinstallation : <strong>Profil, Réglages, Restaurer mes achats</strong>, avec le même identifiant Apple.</p>
  <h2 id="supprimer-compte">Supprimer mon compte</h2>
  <p>Dans l'app : <strong>Profil, Réglages, Supprimer mon compte</strong>. La suppression est immédiate et efface toutes tes données. Si tu ne peux plus ouvrir l'app, écris-nous depuis l'adresse liée à ton compte. Pense à résilier ton abonnement dans les réglages Apple : supprimer le compte ne l'arrête pas.</p>
  <h2 id="parrainage">Parrainage</h2>
  <p>Ton code se trouve dans <strong>Profil, Parrainer mes amis</strong>. Ton ami reçoit 3 jours de Pro, et toi 1 jour par ami inscrit.</p>
</article>`;
  return page({ path: "/support/", title: "Support", description: "Aide et contact Skalzy : abonnement, achats, suppression de compte.", body, bodyClass: "doc" });
}

function referral() {
  const body = `
<section class="section">
  <div class="wrap narrow center referral" data-referral>
    <img class="float" src="/img/puffy/puffy-menthe-bravo.png" alt="" width="160" height="160">
    <p class="eyebrow">Invitation</p>
    <h1>Un ami t'invite sur Skalzy</h1>
    <p class="lead">Utilise son code dans l'app : tu reçois <strong>3 jours de Skalzy Pro offerts</strong>.</p>
    <div class="code-box" hidden>
      <span class="code" data-code></span>
      <button class="btn btn--ghost" type="button" data-copy>Copier le code</button>
    </div>
    <p class="muted small" data-howto>Dans l'app : Profil, puis « J'ai un code de parrainage », dans les 7 jours qui suivent la création de ton compte.</p>
    <div class="hero-cta hero-cta--center">
      <a class="btn" data-open-app href="skalzy://">Ouvrir dans l'app</a>
      ${storeButton()}
    </div>
  </div>
</section>
<script src="/site.js" defer></script>`;
  return page({ path: "/r/", title: "Invitation", description: "Un ami t'invite sur Skalzy : 3 jours de Pro offerts.", body });
}

function notFound() {
  const body = `
<section class="section">
  <div class="wrap narrow center">
    <img src="/img/puffy/puffy-menthe-reflechit.png" alt="" width="180" height="180">
    <h1>Page introuvable</h1>
    <p class="lead">Puffy a cherché partout, mais cette page n'existe pas.</p>
    <a class="btn" href="/">Retour à l'accueil</a>
  </div>
</section>`;
  return page({ path: "/404", title: "Page introuvable", description: "Cette page n'existe pas.", body });
}

// --- Écriture -----------------------------------------------------------------------------------

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(siteDir, "public"), dist, { recursive: true });

const write = (path, html) => {
  const file = join(dist, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
};
write("index.html", home());
for (const l of LEGAL) write(`${l.slug}/index.html`, legalPage(l));
write("support/index.html", support());
write("r/index.html", referral());
write("404.html", notFound());
write(
  "_redirects",
  [
    "/cgv /cgu/ 301",
    "/privacy /confidentialite/ 301",
    "# Liens de parrainage skalzy.app/r/CODE : même page, le code est lu dans l'adresse.",
    "/r/* /r/ 200",
    "",
  ].join("\n"),
);
write(
  "_headers",
  [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()",
    "  X-Frame-Options: DENY",
    "  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload",
    // Tout est servi par le site (aucun script, style ou police externe) ; seul le formulaire de liste d'attente part chez Brevo.
    "  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://*.sibforms.com; form-action 'self' https://*.sibforms.com; frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
    "/fonts/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "/img/*",
    "  Cache-Control: public, max-age=604800",
    "",
  ].join("\n"),
);
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", "/support/", ...LEGAL.map((l) => `/${l.slug}/`)]
    .map((p) => `  <url><loc>${config.siteUrl}${p}</loc></url>`)
    .join("\n")}\n</urlset>\n`,
);
console.log(`[site] ${totals.modules} modules, ${totals.lessons} leçons, ${totals.games} mini-jeux -> site/dist`);

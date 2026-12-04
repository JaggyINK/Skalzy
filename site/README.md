# Site skalzy.app

Site statique généré par `node site/build.mjs` dans `site/dist/` (aucune dépendance), hébergé sur **Cloudflare Pages**.

- Pages : accueil (programme lu dans `content/`), `/cgu/`, `/confidentialite/`, `/mentions-legales/` (générées depuis `docs/legal/`), `/support/`, `/r/CODE` (parrainage), 404.
- Réglages : `site/config.json` (`appStoreLive` à `true` au lancement, `waitlistAction` = adresse du formulaire Brevo).
- Images, captures et polices : `site/public/` (préparées par `sh site/prepare-assets.sh [dossier de captures]`, sur macOS).
- Aucun cookie, aucun traceur, police hébergée sur le site.

## Mise en ligne (une fois)

Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → dépôt `JaggyINK/Skalzy`, branche `main` :

| Réglage | Valeur |
|---|---|
| Framework preset | None |
| Build command | `node site/build.mjs` |
| Build output directory | `site/dist` |

Puis **Custom domains** → `skalzy.app` (et `www.skalzy.app`). Chaque `git push` met le site à jour.

## Redirections skalzy.com et skalzy.fr

Pour chaque domaine dans Cloudflare : **DNS** → enregistrement `AAAA`, nom `@`, contenu `100::`, proxy activé (nuage orange), idem pour `www` ;
puis **Rules** → **Redirect Rules** → **Create rule** → *All incoming requests* → type **Dynamic**,
expression `concat("https://skalzy.app", http.request.uri.path)`, code **301**, conserver la query string.

## Liste d'attente (Brevo)

Brevo → **Contacts** → **Formulaires** → créer un formulaire d'inscription avec **double opt-in**, liste « Liste d'attente Skalzy »,
champ EMAIL seulement. Dans « Partager », récupérer l'adresse `https://…sibforms.com/serve/…` du formulaire et la mettre dans
`waitlistAction` de `site/config.json`.

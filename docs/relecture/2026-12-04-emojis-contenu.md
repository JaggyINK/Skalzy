# Retrait des emojis du texte pédagogique (2026-12-04)

Objectif : un rendu plus professionnel. Les emojis du texte (cartes, exercices, mini-jeux, badges) sont retirés. Les champs `emoji` des modules ne sont pas modifiés (57 emojis conservés, remplacés plus tard par des images dans l'app). Aucun `id`, `answer` ni élément de structure n'a changé.

Symboles typographiques conservés : `→`, `★`, `☆`, `←`, `•`, `–`, `€`, `%`, `×`.

## Bilan

114 emojis retirés dans 18 modules. `content/curriculum.json` ne contenait d'emojis que dans ses champs `emoji` : il n'a pas été modifié.

| Module | Emojis retirés |
|---|---|
| m01-bienvenue | 15 |
| m02-prerequis | 10 |
| m03-budget | 7 |
| m04-outils-indispensables | 3 |
| m07-analyse-de-marche | 10 |
| m08-persona | 12 |
| m09-sourcing | 12 |
| m10-site-no-code | 2 |
| m12-app-no-code | 2 |
| m15-bases-marketing | 1 |
| m16-marketing-digital | 2 |
| m17-marketing-organique | 4 |
| m18-marketing-ads | 2 |
| m19-tiktok | 13 |
| m20-meta-ads | 5 |
| m21-youtube | 6 |
| m22-personal-branding | 6 |
| m26-automatisation | 2 |
| **Total** | **114** |

Les 8 autres modules n'avaient pas d'emojis dans leur texte. Ce décompte se fait par emoji individuel : « 😱😱😱 » en compte trois, « ✈️🚢 » deux.

## Réécritures notables

- **Listes comparatives « ❌ / ✅ »**. Elles deviennent « À éviter : » / « Mieux : » dans m02 (l03, bougie), m04 (l06, prompt), m10 (l05, gourde), m17 (l04, hook sauce), m19 (l03, hook gourde) et m20 (l11, sérum).
- **m12 l01**. « ❌ Léa… » / « ✅ Rayan… » deviennent « Pas besoin d'app : Léa… » / « App utile : Rayan… ».
- **m01 l06 (SMART)**. Les « ❌ » et « ✅ » de fin de ligne sont supprimés. Chaque ligne se termine maintenant par un point, car la phrase porte déjà le jugement (« est trop flou », « est un vrai objectif »).
- **m19 l02 (bio TikTok)**. « Passionnée 🌸 Vis tes rêves ✨ » devient « Passionnée. Vis tes rêves. ». « 👇 Ta bougie ici » devient « Ta bougie ci-dessous », dans la carte et dans l'explication de l'exercice m19-l02-e03, qui la cite.
- **m21 l05 (miniature)**. « un gros ✅ sur l'un d'eux » devient « une grosse coche verte sur l'un d'eux ». L'emoji décrivait un objet visuel.
- **m22 g01 (bio Instagram)**. « 👇 Mon guide gratuit : … » devient « Mon guide gratuit ci-dessous : … ». C'est la bonne réponse : le sens est conservé.
- **m22 g02 (accroche du post)**. « Voici ce qui a tout changé 👇 » devient « Voici ce qui a tout changé : ».
- **m20 l08**. « dans les exercices qui suivent 👇 » devient « dans les exercices ci-dessous. ».
- **m09 l03**. « trois drapeaux rouges d'un coup 🚩 Samir… » devient « …d'un coup. Samir… ».
- **m02 l03**. « Ta pause cocooning du soir 🕯️ 40 h… » devient « Ta pause cocooning du soir. 40 h… ».
- **Fins de phrase**. Quand l'emoji terminait une phrase sans ponctuation, un point final a été ajouté (ex. « Bien joué, Léa. »). Dans les citations « … », l'emoji est simplement retiré avant le guillemet fermant.
- **Libellés de swipe**. Les emojis sont retirés : m01 « Un colis part » / « Zéro colis », m03 « Charge fixe » / « Charge variable », m17 « Hook mou » / « Hook qui accroche », m18 « Je coupe » / « Je garde ».

## Exercices et mini-jeux vérifiés

- **m19-l02-e04**. Le distracteur « Tom 🚲✨ » devient « Tom ». Il reste un mauvais choix plausible, car il n'a pas de mot-clé, et il est distinct de la bonne réponse « Tom | Accessoires vélo urbain ». L'explication ne mentionnait pas les emojis.
- **m08-l08-e02, m22-l06-e01, m22-l07-e01**. Les emojis sont retirés des distracteurs (« fonce ! », « Bonne journée à tous », « merci pour tout »). Les choix restent distincts et les bonnes réponses n'ont pas changé.
- **Maquettes `spot_error`** (m02 g01, m04 g01, m15 g02, m16 g03, m22 g02, m26 g03). Dans aucune de ces maquettes, l'emoji n'était l'élément fautif. L'erreur portait toujours sur le texte (mentions légales « bientôt », fausse rareté « Plus que 2 en stock », etc.). Les emojis ont donc été retirés sans remplacement, et les explications `why` restent cohérentes.
- **m21 g01 (swipe)**. « CETTE ASTUCE VA CHANGER TA VIE (INCROYABLE) 😱😱😱 » devient « … (INCROYABLE) ». Le `why` porte sur les majuscules et l'absence de sujet, donc il reste valable.

## Exceptions conservées

Aucune. Aucun emoji ne faisait partie de la mécanique d'un jeu : la description entre crochets (« [émoji …] ») n'a pas été nécessaire.

## Vérifications

- Script de comptage (segmentation par graphème, champs `emoji` exclus) : **0 emoji** restant dans le texte. Les 57 emojis des champs `emoji` sont conservés.
- `node scripts/validate-content.mjs` : `26/26 modules valides · 231 leçons · 2341 exercices · 78 mini-jeux`.
- `mobile/` : `node scripts/sync-content.mjs` (26 modules synchronisés), puis `npx jest` : 24 suites et 293 tests réussis.
- JSON modifié par remplacement ciblé des chaînes (UTF-8, sans échappement ASCII, indentation intacte). `git diff --stat` : 18 fichiers, 96 lignes modifiées.

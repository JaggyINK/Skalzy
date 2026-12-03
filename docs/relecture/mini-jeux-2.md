# Relecture qualité — mini-jeux m14 à m26

Relecture faite le 3 décembre 2026. Seule la clé `games` a été relue, pas les leçons : 13 modules, soit 39 mini-jeux. Pour chaque jeu, j'ai vérifié :

- **Simulateurs** : chaque formule refaite à la main (unités, % ÷ 100, CPM pour 1 000 impressions), cible non atteinte avec les valeurs par défaut, cible atteignable sans tout pousser au maximum, `successText` vrai pour toutes les combinaisons gagnantes, utilité du `hint`.
- **Swipe, speed_round, spot_error et builder** : chaque carte, affirmation, bloc ou option doit avoir une seule réponse défendable.
- **Tous les jeux** : le placement `afterLesson` par rapport aux leçons, les faits (formulés sans certitude datée) et l'orthographe.

**Bilan :** 13 corrections dans 8 jeux. Les 10 simulateurs sont justes : formules exactes, cibles atteignables par un raisonnement, valeurs par défaut hors cible. Une seule erreur de fond : le `successText` de m20-g02 donnait une formule du ROAS fausse. Les autres corrections portent sur des cartes ou des blocs ambigus et sur une faute de français.

`node scripts/validate-content.mjs <id>` → ✅ avec 3 mini-jeux pour chacun des 13 modules après correction.

## Corrections

| Jeu | Problème | Correction |
|---|---|---|
| m14-g02 (builder, case 4) | `why` : « c'est jamais » (négation incomplète) | « ce n'est jamais une bonne idée » |
| m15-g01 (builder, case Action) | La bonne réponse propose « livraison offerte dès 40 € » pour une bougie à 32 € : le seuil ajoute un frein, alors que le `why` dit « on lève le dernier frein » | « Une offre claire : livraison offerte + bouton « Ajouter au panier » » |
| m15-g02 (spot_error, b5) | Un bloc de caractéristiques techniques est normal sur une fiche produit, et le `why` disait lui-même que « la fiche technique sert de preuve » : l'erreur n'était pas claire | Le bloc s'ouvre maintenant sur « Pourquoi tu vas l'adorer : » suivi des seules caractéristiques. L'erreur (bénéfices promis, caractéristiques livrées) devient nette ; `why` ajusté |
| m19-g03 (swipe) | « Un client répond face caméra au commentaire… » : sur TikTok, c'est le compte qui répond en vidéo à un commentaire, la carte était confuse | « Tu réponds en vidéo, face caméra, au commentaire « ça tient vraiment ? » » |
| m20-g02 (simulator) | `successText` faux : « Le ROAS, c'est CPM × CTR × conversion ». Le ROAS **baisse** quand le CPM monte (il est inversement proportionnel au CPM) | « Le ROAS grimpe quand le CPM baisse et que le CTR et la conversion montent. Les étages se multiplient… » |
| m20-g03 (swipe) | « ROAS de 4… → scaler » : seule la marge (25 €) est donnée, pas le prix, donc on ne peut pas savoir si un ROAS de 4 est rentable (prix de 100 € → ROAS de seuil = 4, bénéfice nul) | « ROAS de 4 (ton seuil de rentabilité : 2) sur 2 semaines… » |
| m20-g03 (swipe) | `why` « ta règle de coupe est atteinte » : la règle n'apparaît nulle part dans le jeu | La règle de la leçon 9 est rappelée : « 2 à 3 fois ton CPA cible sans achat » |
| m23-g02 (spot_error) | Le titre « Gourde isotherme **Nomade** » n'apparaît pas dans les infos fournisseur. Pour un jeu de chasse aux inventions de l'IA, l'apprenant pouvait le toucher à raison | Nom « Nomade » ajouté aux infos fournisseur du `context` |
| m24-g01 (simulator) | L'intro dit « Mixe vidéos de créateurs et vidéos IA », mais aucun vrai mélange n'atteint la cible : il faut au moins 90 % d'IA (à 50 %, le coût par gagnante reste ≥ 460 €). L'intro mettait sur une fausse piste | « Choisis ta part de vidéos IA face aux vidéos de créateurs… » |
| m25-g01 (swipe) | La carte « Rédiger 20 brouillons… » est rangée côté « L'agent gère seul », mais son `why` dit « tant que tu relis avant publication » : c'est un humain dans la boucle | Remplacée par « Proposer chaque lundi 10 idées de posts pour tes réseaux » + `why` (rien n'est publié ni engagé) |

## Calculs vérifiés (simulateurs)

| Jeu | Défaut → résultat | Exemple de solution raisonnée |
|---|---|---|
| m14-g01 | 70 − 8×10 = −10 | seuil 100, délai 10 → 20 tasses |
| m15-g03 | 300×4×0,20 − 300 = −60 € (cohérent avec le `successText`) | ROAS 4 + marge 30 % → +60 € |
| m16-g02 | 14 % × 300 × 4 € = 168 € | 3 emails + 8 à 17 % de remise → ≥ 350 € (2 emails plafonnent à 300 €) |
| m18-g02 | 12 ÷ (1000 × 1 % × 2 %) = 60 € | CTR 2 %, conv 3 % → 20 € |
| m19-g02 | 30 % × 55 % × 10 000 = 1 650 | hook 50 %, 20 s → 4 000 (un hook < 50 % ne suffit jamais, comme le dit le `hint`) |
| m20-g02 | ROAS 0,67 | CPM 8, CTR 2 %, conv 3 % → ROAS 3 (aucun levier seul n'y arrive) |
| m21-g02 | 40 € | 50 k vues, RPM 2, 2 % de clics → 1 000 € (la pub seule plafonne à 500 €) |
| m22-g03 | 120 € | 10 % d'inscrits, 5 % d'achat, 30 € → 1 500 € |
| m23-g03 | −53 € | 30 fiches, 10 min de relecture, 1 abonnement → 170 € |
| m24-g01 | 2 222 € par gagnante | 100 % IA + 20 % de gagnantes → 150 € |
| m25-g02 | −50 € | 70 % confiés + 2 h/semaine → 350 € (le gain plafonne vers 2,5 à 3 h, puis redescend) |
| m26-g02 | −7,1 h | 10 fois/semaine × 12 min, 1 h de mise en place → 21,8 h |

## Relus sans correction (à noter)

- **m16-g03** : l'erreur « pas de mention de collaboration » est rattachée au bloc des hashtags. C'est défendable, car c'est là qu'on ajoute la mention, mais un apprenant pourrait aussi toucher le texte. À surveiller si les retours utilisateurs le signalent.
- **m18-g03, carte Pub I** : elle juge au ROAS de seuil alors que la règle de l'intro est exprimée en CPA. Gardée, car c'est cohérent avec la leçon 7 (ROAS de seuil) et le `why` est clair.
- **m24-g01** : il apparaît après la leçon 2, alors que le script UGC est vu en leçon 3. Gardé, car le curseur « script » n'est qu'un taux de vidéos gagnantes et ne demande aucune notion de la leçon 3.

# Relecture qualité — mini-jeux m01 → m13

Relecture de décembre 2026, limitée aux mini-jeux (`games`) des modules m01 à m13 (39 jeux). Pour chaque jeu, on a vérifié : les calculs des simulateurs (tous refaits, y compris la valeur par défaut, les combinaisons qui atteignent la cible, le `successText` et le `hint`), le côté des cartes `swipe`, les blocs fautifs ou corrects des `spot_error`, les affirmations des `speed_round`, l'option unique des `builder`, les faits, l'orthographe, le ton et la place du jeu (`afterLesson`) par rapport aux leçons.

**9 corrections** sur 9 jeux. Les ids n'ont pas changé. Le validateur (`node scripts/validate-content.mjs <id>`) est ✅ avec 3 mini-jeux pour les 13 modules.

## Corrections

| Jeu | Problème | Correction |
|---|---|---|
| m02-g02 (simulator) | Le `hint` « Doubler la pub à 25 € ne suffit pas » est ambigu : on peut le lire comme « monter la pub à 25 € ». | « À 25 € le sac, même 1 200 € de pub ne suffisent pas… » (vérifié : 650 € < 800 €) |
| m03-g02 (simulator) | Avec prix = 20 € et coût variable = 20 €, la formule `fixes / (prix − cout_var)` divise par zéro (affichage « Infinity »). | `prix.min` passe de 20 à 21 (défaut 28 inchangé) |
| m04-g01 (spot_error) | « 29 € au lieu de 35 € pour le lancement » : un prix barré sans prix pratiqué avant est une fausse réduction. Le bloc devenait une 4ᵉ erreur possible, non listée et non vue dans le module. | « Prix de lancement : 29 € la première semaine (35 € ensuite) » |
| m05-g02 (swipe) | L'intro parle de « signal d'achat », mais plusieurs cartes « Vrai signal » (Trends en hausse, créateurs dédiés) montrent un intérêt, pas un achat (la leçon dit « signe d'intérêt »). | « vrai signal de demande » |
| m06-g03 (simulator) | Avec une cible de 30 pré-commandes, il fallait pousser les 3 curseurs presque au maximum (150 € + 10–12 % + 25–30 %). Avec 100 €, la cible était impossible, ce qui contredit la leçon (« travaille ta page, pas ton budget »). | Cible, titre et intro passent à **20** pré-commandes. Elle est atteignable avec 100 € (10 % × 25 %). Hint et successText restent justes. |
| m07-g02 (swipe) | « Le vieux tapis de yoga de maman » : c'est le même type de produit, donc on peut défendre le côté « direct », alors que la carte attend « indirect ». | « Une serviette de plage pliée en deux, déjà à la maison » (même `why`) |
| m08-g02 (builder) | Le déclencheur « Elle passe en horaires de nuit le mois prochain » contredit le portrait attendu (« Camille, infirmière de nuit »). | « Elle enchaîne un mois entier de gardes de nuit dès lundi » |
| m11-g02 (builder) | La case « Pour envoyer depuis contact@lumea.fr » attend « MX + SPF, DKIM, DMARC », mais le MX sert à recevoir, pas à envoyer. | Libellé : « Emails pro en contact@lumea.fr » |
| m13-g02 (spot_error) | « Fais opposition auprès de ta banque » est inexact : l'opposition bloque la carte. Elle ne déclenche pas un chargeback, contrairement à ce que dit le `why`. | « Conteste directement le paiement auprès de ta banque… » |

## Jeux relus sans correction (points notés)

- **Simulateurs vérifiés** : m01-g02 (cible accessible à partir de 30 € avec 800 € de pub ; à 20 €, impossible quelle que soit la pub), m05-g01 (un panier de 20 € plafonne à 1 500 €, le successText est donc vrai), m07-g01, m09-g03 (en avion, la cible est impossible ; en bateau, il faut au moins 200 lampes), m12-g02 et m13-g01 (cible = commande ≥ 25 €, le hint est exact).
- **m10-g03** : la cible de 5 000 € demande au moins 2,5 % de conversion (haut de la fourchette 1–3 % citée). Plusieurs combinaisons non maximales y arrivent (3 % × 42 €, 2,7 % × 47 €), donc on n'a rien changé. À rediscuter si on veut un objectif plus réaliste.
- **m09-g01** reprend presque mot pour mot l'exemple de Samir (m09-l03). C'est volontaire pour un entraînement, mais l'effet de surprise est faible.
- Tous les `afterLesson` tombent après la leçon qui donne les clés (MX, TXT et CNAME sont vus en m11-l05 ; les frais de litige même gagnés en m13-l06 ; les logos de paiement en m13-l04).

# Format du contenu Skalzy

Chaque module est un fichier `content/modules/<id-du-module>.json`.
La liste des modules, leurs thèmes et le nombre de leçons visé sont dans `content/curriculum.json`.
Vérifier un fichier : `node scripts/validate-content.mjs` (vérifie tous les modules).

## Règles éditoriales

- **Français, tutoiement, ton Duolingo** : bienveillant, drôle par touches, phrases courtes, jamais condescendant.
- Une leçon = **une seule notion**, 3 à 5 minutes.
- Chaque leçon : **2 à 4 cartes** d'explication puis **8 exercices** minimum, de types variés (au moins 4 types différents par leçon).
- Toujours des **exemples concrets** (produits, chiffres, situations réelles de débutant).
- Chaque exercice a une **explication** courte, qui dit *pourquoi* la bonne réponse est bonne.
- Les mauvaises réponses des QCM doivent être **plausibles**, pas absurdes.
- **Pas d'infos datées présentées comme certaines** : prix exacts, noms de fonctionnalités récentes, règles de plateforme qui changent. Formuler de façon durable (« environ », « en général », « vérifie sur la plateforme ») et lister ces points dans `toVerify`.
- Markdown léger autorisé dans `body` et `explanation` : `**gras**`, listes `- `. Rien d'autre.
- Longueurs : `body` ≤ 450 caractères, `prompt` ≤ 200, `explanation` ≤ 280, choix ≤ 90.

## Structure

```json
{
  "id": "m05-choisir-sa-niche",
  "order": 5,
  "parcours": "trouver",
  "title": "Choisir sa niche",
  "emoji": "🎯",
  "description": "Une phrase qui donne envie (≤ 160 caractères).",
  "objectives": ["Ce que l'apprenant saura faire à la fin", "..."],
  "lessons": [
    {
      "id": "m05-l01",
      "title": "C'est quoi une niche ?",
      "summary": "Une phrase.",
      "xp": 10,
      "cards": [
        { "type": "concept", "title": "Titre", "body": "Texte" },
        { "type": "example", "title": "Titre", "body": "Texte" },
        { "type": "tip", "body": "Astuce" },
        { "type": "warning", "body": "Piège à éviter" }
      ],
      "exercises": [ "... voir types ci-dessous ..." ]
    }
  ],
  "finalQuiz": { "exercises": [ "10 exercices couvrant tout le module" ] },
  "badge": { "name": "Chasseur de niche", "description": "Une phrase." },
  "toVerify": ["Point daté à revérifier avant publication"],
  "lastReviewed": "2026-12"
}
```

## Types d'exercices

Tous ont `"id"` (ex. `m05-l01-e01`, quiz : `m05-q01`), `"type"` et `"explanation"`.

| type | Champs | Réponse |
|---|---|---|
| `mcq` | `prompt`, `choices` (3–4 ; l'app les mélange à l'affichage) | `answer` : index (0-based) |
| `true_false` | `statement` | `answer` : `true`/`false` |
| `fill_blank` | `prompt` contenant exactement un `___`, `choices` (3–4) | `answer` : index |
| `order` | `prompt`, `items` (3–6, **dans le bon ordre** ; l'app mélange) | — |
| `match` | `prompt`, `pairs` (3–5 paires `[gauche, droite]` ; une même valeur de droite peut servir plusieurs fois : l'app compare les paires par leur texte, pas par leur position) | — |
| `scenario` | `context` (mise en situation ≤ 350 car.), `prompt`, `choices` (3–4) | `answer` : index |
| `calc` | `context`, `prompt`, `unit` (ex. `"€"`, `"%"`, `""`) | `answer` : nombre, `tolerance` : nombre |

## Mini-jeux (`games`)

Chaque module a un tableau `games` de **3 mini-jeux** de types différents, placés entre les leçons. Ils doivent être **ludiques et concrets** : de vraies situations de business, pas un QCM déguisé.

Champs communs : `id` (`m05-g01`), `type`, `title` (≤ 40 car., accrocheur), `intro` (≤ 200 car., la consigne en une phrase), `afterLesson` (numéro de la leçon après laquelle le jeu apparaît, de 1 au nombre de leçons), `xp` (15 à 30).

| type | Jeu | Champs |
|---|---|---|
| `swipe` | **Tri express** : glisser chaque carte à gauche ou à droite | `leftLabel`, `rightLabel` (≤ 24 car.), `cards` : 6–10 × `{ text (≤ 90), side: "left"\|"right", why (≤ 160) }` (au moins 2 de chaque côté) |
| `simulator` | **Simulateur** : bouger des curseurs pour atteindre un objectif | `context` (≤ 350), `variables` : 2–4 × `{ id (a-z, _), label, min, max, step, default, unit }`, `formula` (uniquement les ids, nombres, `+ - * / ( )`), `resultLabel`, `resultUnit`, `target: { min, max }` (atteignable, et **non** atteint avec les valeurs `default`), `successText` (≤ 200), `hint` (≤ 160) |
| `spot_error` | **Trouve l'erreur** : toucher les éléments fautifs d'une maquette | `context`, `mock` : `"product_page"\|"ad"\|"email"\|"post"\|"landing"`, `blocks` : 4–8 × `{ id, role: "title"\|"subtitle"\|"image"\|"price"\|"badge"\|"text"\|"button"\|"review"\|"meta", text (≤ 140 ; pour `image`, une description de l'image) }`, `errors` : 1–3 × `{ blockId, why (≤ 200) }` |
| `speed_round` | **Chrono** : vrai ou faux le plus vite possible | `durationSec` (45–90), `statements` : 10–15 × `{ text (≤ 120), answer: true\|false }` (au moins 3 de chaque) |
| `builder` | **Assemble** : choisir la bonne pièce pour chaque case (une pub, une fiche produit, un tunnel…) | `context`, `slots` : 3–5 × `{ label (≤ 40), options: 3 × texte (≤ 90), answer (index), why (≤ 200) }` |

Exemple `simulator` :

```json
{
  "id": "m18-g02",
  "type": "simulator",
  "title": "Atteins la rentabilité",
  "intro": "Ajuste ton budget et ton taux de conversion pour obtenir un ROAS d'au moins 3.",
  "afterLesson": 6,
  "xp": 20,
  "context": "Tu vends une lampe à **90 €**. Ta pub t'apporte environ **1 clic pour 1 €** dépensé.",
  "variables": [
    { "id": "budget", "label": "Budget pub", "min": 50, "max": 500, "step": 10, "default": 100, "unit": "€" },
    { "id": "conv", "label": "Taux de conversion", "min": 0.5, "max": 5, "step": 0.1, "default": 1, "unit": "%" }
  ],
  "formula": "(budget * conv / 100 * 90) / budget",
  "resultLabel": "ROAS",
  "resultUnit": "",
  "target": { "min": 3, "max": 100 },
  "successText": "Bien vu : le budget ne change pas le ROAS, c'est le **taux de conversion** qui fait tout. Améliore ta page avant d'augmenter ta pub !",
  "hint": "Le budget multiplie les ventes ET la dépense : regarde plutôt la conversion."
}
```

Exemple d'exercice `calc` :

```json
{
  "id": "m18-l06-e03",
  "type": "calc",
  "context": "Tu as dépensé **200 €** en pub Meta. Résultat : **800 €** de ventes.",
  "prompt": "Quel est ton ROAS ?",
  "answer": 4,
  "tolerance": 0.05,
  "unit": "",
  "explanation": "ROAS = ventes ÷ dépense pub = 800 ÷ 200 = **4**. Chaque euro investi a rapporté 4 € de chiffre d'affaires."
}
```

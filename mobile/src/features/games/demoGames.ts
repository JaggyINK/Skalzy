// Jeux d'exemple au format de SCHEMA.md : utilisés par les tests et par la route
// de démonstration /game/demo/<id> (développement uniquement), en attendant le contenu.
import type { BuilderGame, Game, SimulatorGame, SpeedRoundGame, SpotErrorGame, SwipeGame } from "../../types/content";

export const DEMO_SWIPE: SwipeGame = {
  id: "demo-g01",
  type: "swipe",
  title: "Coût fixe ou variable ?",
  intro: "Glisse chaque dépense du bon côté.",
  afterLesson: 1,
  xp: 20,
  leftLabel: "Coût fixe",
  rightLabel: "Coût variable",
  cards: [
    { text: "Abonnement Shopify mensuel", side: "left", why: "Tu le paies chaque mois, que tu vendes 0 ou 100 produits." },
    { text: "Frais de livraison d'une commande", side: "right", why: "Plus tu vends, plus tu expédies : le coût suit les ventes." },
    { text: "Commission du prestataire de paiement", side: "right", why: "Elle est prélevée sur chaque vente, en pourcentage." },
    { text: "Logiciel d'emailing (forfait)", side: "left", why: "Un forfait mensuel ne bouge pas avec le nombre de commandes." },
    { text: "Achat du produit au fournisseur", side: "right", why: "Chaque vente demande d'acheter une unité : c'est variable." },
    { text: "Nom de domaine annuel", side: "left", why: "Un prix fixe par an, quel que soit ton chiffre d'affaires." },
  ],
};

export const DEMO_SIMULATOR: SimulatorGame = {
  id: "demo-g02",
  type: "simulator",
  title: "Atteins la rentabilité",
  intro: "Ajuste ton budget et ton taux de conversion pour obtenir un ROAS d'au moins 3.",
  afterLesson: 2,
  xp: 20,
  context: "Tu vends une lampe à **90 €**. Ta pub t'apporte environ **1 clic pour 1 €** dépensé.",
  variables: [
    { id: "budget", label: "Budget pub", min: 50, max: 500, step: 10, default: 100, unit: "€" },
    { id: "conv", label: "Taux de conversion", min: 0.5, max: 5, step: 0.1, default: 1, unit: "%" },
  ],
  formula: "(budget * conv / 100 * 90) / budget",
  resultLabel: "ROAS",
  resultUnit: "",
  target: { min: 3, max: 100 },
  successText:
    "Bien vu : le budget ne change pas le ROAS, c'est le **taux de conversion** qui fait tout. Améliore ta page avant d'augmenter ta pub !",
  hint: "Le budget multiplie les ventes ET la dépense : regarde plutôt la conversion.",
};

export const DEMO_SPOT_ERROR: SpotErrorGame = {
  id: "demo-g03",
  type: "spot_error",
  title: "La fiche produit bancale",
  intro: "Touche les 2 éléments qui font fuir les clients, puis valide.",
  afterLesson: 3,
  xp: 25,
  context: "Léa lance sa bougie parfumée. Sa fiche produit est en ligne, mais personne n'achète.",
  mock: "product_page",
  blocks: [
    { id: "b1", role: "image", text: "Photo floue de la bougie, prise de nuit sur un coin de table" },
    { id: "b2", role: "title", text: "Bougie Figue & Bois de cèdre — 200 g" },
    { id: "b3", role: "price", text: "24 €" },
    { id: "b4", role: "badge", text: "Livraison offerte dès 40 €" },
    { id: "b5", role: "text", text: "Produit de qualité. Contactez-nous pour plus d'infos." },
    { id: "b6", role: "review", text: "★★★★★ « Elle sent divinement bon ! » — Camille" },
    { id: "b7", role: "button", text: "Ajouter au panier" },
  ],
  errors: [
    { blockId: "b1", why: "Une photo floue tue la confiance : en ligne, l'image remplace le toucher." },
    { blockId: "b5", why: "Une description vague ne répond à aucune question : durée de combustion, cire, parfum…" },
  ],
};

export const DEMO_SPEED: SpeedRoundGame = {
  id: "demo-g04",
  type: "speed_round",
  title: "Chrono des marges",
  intro: "Vrai ou faux ? Réponds le plus vite possible.",
  afterLesson: 4,
  xp: 15,
  durationSec: 45,
  statements: [
    { text: "Le chiffre d'affaires, c'est ce qu'il te reste après les dépenses.", answer: false },
    { text: "Un ROAS de 2 signifie 2 € de ventes pour 1 € de pub.", answer: true },
    { text: "La marge brute inclut le coût d'achat du produit.", answer: true },
    { text: "Plus de ventes garantit toujours plus de bénéfice.", answer: false },
    { text: "Les frais de paiement réduisent ta marge.", answer: true },
    { text: "Un coût fixe augmente avec chaque commande.", answer: false },
    { text: "Le panier moyen = chiffre d'affaires ÷ nombre de commandes.", answer: true },
    { text: "Le CAC, c'est le coût pour acquérir un client.", answer: true },
    { text: "La TVA collectée fait partie de ton bénéfice.", answer: false },
    { text: "Baisser ses prix augmente forcément la marge.", answer: false },
  ],
};

export const DEMO_BUILDER: BuilderGame = {
  id: "demo-g05",
  type: "builder",
  title: "Assemble ta pub TikTok",
  intro: "Choisis la meilleure pièce pour chaque partie de la vidéo.",
  afterLesson: 5,
  xp: 25,
  context: "Tu vends une gourde isotherme à **29 €** à des étudiants sportifs.",
  slots: [
    {
      label: "Accroche (0–3 s)",
      options: [
        "« Ta gourde est tiède à 10 h ? Regarde ça. »",
        "« Bonjour, je vais vous présenter notre entreprise. »",
        "« Nouvelle collection disponible. »",
      ],
      answer: 0,
      why: "Une accroche pose un problème vécu dès la première seconde : on s'arrête de scroller.",
    },
    {
      label: "Preuve",
      options: [
        "Le logo en grand pendant 5 secondes",
        "Des glaçons encore entiers après 12 h, filmés en vrai",
        "Une liste de caractéristiques techniques",
      ],
      answer: 1,
      why: "Montrer le résultat, en conditions réelles, convainc bien plus qu'une liste.",
    },
    {
      label: "Appel à l'action",
      options: ["« Merci d'avoir regardé. »", "« Abonne-toi ! »", "« -15 % avec le code SPORT, lien en bio. »"],
      answer: 2,
      why: "Un appel à l'action clair, avec une raison d'agir maintenant, transforme la vue en vente.",
    },
  ],
};

export const DEMO_GAMES: readonly Game[] = [DEMO_SWIPE, DEMO_SIMULATOR, DEMO_SPOT_ERROR, DEMO_SPEED, DEMO_BUILDER];

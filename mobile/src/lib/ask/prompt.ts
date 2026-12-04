// Consignes et message envoyés au modèle d'Apple : Puffy ne répond qu'à partir des passages des cours.
import type { ScoredPassage } from "./retrieve";

/** Longueur maximale d'une question (le reste est coupé). */
export const MAX_QUESTION_LENGTH = 300;
/** Budget de texte des passages : la fenêtre du modèle d'Apple est d'environ 4 000 jetons, consignes et réponse comprises. */
export const MAX_CONTEXT_CHARS = 3200;

/** Questions proposées à l'ouverture (chacune trouve ses leçons, vérifié par les tests). */
export const ASK_SUGGESTIONS = [
  "Comment trouver un bon fournisseur ?",
  "C'est quoi le ROAS ?",
  "Shopify ou WooCommerce ?",
  "Comment écrire un script UGC ?",
];

export const ASK_INSTRUCTIONS = [
  "Tu es Puffy, le poisson-globe mascotte de Skalzy, une application pour apprendre l'e-commerce.",
  "Tu réponds en français, en tutoyant, avec un ton chaleureux et simple, en 3 à 6 phrases courtes.",
  "Tu réponds uniquement à partir des extraits de cours fournis avec la question.",
  "Si les extraits ne permettent pas de répondre, dis-le en une phrase et invite à ouvrir les leçons proposées.",
  "N'invente jamais de chiffre, de prix, de règle de plateforme ni de nom d'outil qui ne figure pas dans les extraits.",
  "Pas de conseil juridique, fiscal ou médical personnalisé : renvoie vers un professionnel.",
  "Pas d'emoji, pas de titre, pas de markdown sauf **gras** pour un mot clé.",
].join("\n");

export function cleanQuestion(question: string): string {
  return question.replace(/\s+/g, " ").trim().slice(0, MAX_QUESTION_LENGTH);
}

/** Message de l'utilisateur : extraits numérotés (dans la limite du budget) puis la question. */
export function buildAskPrompt(question: string, passages: readonly ScoredPassage[]): string {
  const blocks: string[] = [];
  let used = 0;
  for (const { passage: p } of passages) {
    const head = `[${blocks.length + 1}] ${p.moduleTitle} › ${p.lessonTitle}${p.title ? ` › ${p.title}` : ""}`;
    const block = `${head}\n${p.text}`;
    if (used + block.length > MAX_CONTEXT_CHARS && blocks.length > 0) break;
    blocks.push(block.slice(0, MAX_CONTEXT_CHARS));
    used += block.length;
  }
  return `Extraits des cours Skalzy :\n\n${blocks.join("\n\n")}\n\nQuestion de l'apprenant : ${cleanQuestion(question)}\n\nRéponds à partir de ces extraits.`;
}

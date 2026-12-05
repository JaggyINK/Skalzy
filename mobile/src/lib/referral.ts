// Parrainage : 1 filleul inscrit = 1 jour de Pro offert au parrain, cumulable ;
// le filleul reçoit 3 jours de Pro, une seule fois par compte, jamais avec son propre code.

export const REFERRER_DAYS_PER_SIGNUP = 1;
export const REFEREE_BONUS_DAYS = 3;
export const REFERRAL_CODE_LENGTH = 6;

const DAY_MS = 24 * 60 * 60 * 1000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I

export function generateReferralCode(rng: () => number = Math.random, length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) code += ALPHABET[Math.floor(rng() * ALPHABET.length)];
  return code;
}

export function referralLink(code: string): string {
  return `https://skalzy.app/r/${code}`;
}

export function shareMessage(code: string): string {
  return `J'apprends à lancer mon business en ligne avec Skalzy, 5 minutes par jour. Rejoins-moi sur Skalzy avec mon code ${code} : tu gagnes ${REFEREE_BONUS_DAYS} jours de Pro offerts ! ${referralLink(code)}`;
}

/** Met un code saisi au propre : majuscules, sans espaces ni tirets. */
export function normalizeReferralCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Extrait le code d'un lien skalzy.app/r/<code> (ou d'un code brut). */
export function codeFromLink(link: string): string | null {
  const match = /\/r\/([A-Za-z0-9-]+)/.exec(link);
  const code = normalizeReferralCode(match ? match[1] : link);
  return isWellFormedCode(code) ? code : null;
}

export function isWellFormedCode(code: string): boolean {
  return new RegExp(`^[${ALPHABET}]{${REFERRAL_CODE_LENGTH}}$`).test(code);
}

export type RedeemError =
  | "malformed"
  | "own_code"
  | "already_redeemed"
  | "unknown_code"
  /** Code saisi plus de 7 jours après l'inscription (serveur : trop_tard). */
  | "too_late"
  /** Parrainage croisé A -> B puis B -> A (serveur : croise). */
  | "crossed"
  /** Email pas encore confirmé (serveur : email_non_confirme, migration 0008). */
  | "unconfirmed"
  | "network"
  | "server";

/** Délai pour saisir un code après l'inscription (règle serveur). */
export const REFERRAL_WINDOW_DAYS = 7;

export const REDEEM_ERROR_TEXT: Record<RedeemError, string> = {
  malformed: "Ce code n'a pas le bon format (6 caractères).",
  own_code: "C'est ton propre code. Partage-le plutôt à tes amis !",
  already_redeemed: "Tu as déjà utilisé un code de parrainage.",
  unknown_code: "Ce code n'existe pas. Vérifie l'orthographe.",
  too_late: `Trop tard pour ce compte. Un code se saisit dans les ${REFERRAL_WINDOW_DAYS} jours après l'inscription. Tu peux toujours inviter tes amis avec le tien !`,
  crossed: "Vous ne pouvez pas vous parrainer l'un l'autre. Cette personne a déjà utilisé ton code.",
  unconfirmed: "Confirme d'abord ton adresse email (lien reçu à l'inscription), puis réessaie.",
  network: "Pas de connexion. Vérifie ton réseau et réessaie.",
  server: "Oups, Puffy n'a pas pu vérifier ce code. Réessaie dans un instant.",
};

/** Règles côté client, avant l'appel serveur. */
export function checkRedeem(input: string, ownCode: string, alreadyRedeemed: boolean): RedeemError | null {
  const code = normalizeReferralCode(input);
  if (alreadyRedeemed) return "already_redeemed";
  if (!isWellFormedCode(code)) return "malformed";
  if (code === normalizeReferralCode(ownCode)) return "own_code";
  return null;
}

/**
 * Prolonge la période Pro offerte de `days` jours. Si elle est expirée (ou inexistante),
 * on repart de maintenant ; sinon on ajoute à la date de fin actuelle.
 */
export function extendProUntil(proUntil: number | null, days: number, now: number): number | null {
  if (days <= 0) return proUntil;
  const base = proUntil !== null && proUntil > now ? proUntil : now;
  return base + days * DAY_MS;
}

/** Jours à créditer depuis le dernier crédit. */
export function newlyCreditedDays(referrals: number, alreadyCredited: number): number {
  return Math.max(0, referrals - alreadyCredited);
}

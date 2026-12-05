// Validation des champs des écrans de compte. Messages en français, au ton de l'app.

export const PASSWORD_MIN_LENGTH = 8;
export const PSEUDO_MIN_LENGTH = 3;
export const PSEUDO_MAX_LENGTH = 20;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function validateEmail(email: string): string | null {
  const value = normalizeEmail(email);
  if (!value) return "Indique ton email.";
  if (!EMAIL_RE.test(value)) return "Cet email a l'air incomplet. Vérifie-le.";
  return null;
}

/** En connexion, on ne juge pas le mot de passe (il peut dater d'avant les règles actuelles). */
export function validatePassword(password: string, mode: "signup" | "signin"): string | null {
  if (!password) return "Indique ton mot de passe.";
  if (mode === "signin") return null;
  if (password.length < PASSWORD_MIN_LENGTH) return `${PASSWORD_MIN_LENGTH} caractères minimum, s'il te plaît.`;
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) return "Mélange au moins une lettre et un chiffre.";
  return null;
}

export function validatePasswordConfirmation(password: string, confirmation: string): string | null {
  return password === confirmation ? null : "Les deux mots de passe ne sont pas identiques.";
}

export const normalizePseudo = (pseudo: string) => pseudo.normalize("NFC").trim().replace(/\s+/g, " ");

/**
 * Pseudo : unique, visible dans les ligues et la recherche d'amis. Mêmes règles que le serveur
 * (pseudo_is_valid, migration 0006). Facultatif à l'inscription par email (null = OK), obligatoire ailleurs (`required`).
 */
export function validatePseudo(pseudo: string, required = false): string | null {
  const value = normalizePseudo(pseudo);
  if (!value) return required ? "Choisis un pseudo." : null;
  if (value.length < PSEUDO_MIN_LENGTH) return `${PSEUDO_MIN_LENGTH} caractères minimum.`;
  if (value.length > PSEUDO_MAX_LENGTH) return `${PSEUDO_MAX_LENGTH} caractères maximum.`;
  // Lettres latines (accents compris) : pas de sosies cyrilliques ou grecs (« Аnna »). Même règle que le serveur.
  if (!/^[A-Za-z0-9À-ÖØ-öø-ÿŒœ _.'-]+$/.test(value)) return "Lettres, chiffres, espaces, - _ . ' seulement.";
  return null;
}

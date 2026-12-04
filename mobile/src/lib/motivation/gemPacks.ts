// Packs de gemmes achetés (achats intégrés Apple) : crédit unique par transaction. Règles pures.
import { earnGems } from "./gems";

/** Transactions déjà créditées gardées sur l'appareil (les plus récentes). */
export const MAX_CREDITED_TRANSACTIONS = 200;

export interface GemPackWallet {
  gems: number;
  /** Identifiants des transactions déjà créditées (anti double crédit). */
  creditedTransactions: readonly string[];
}

/**
 * Crédite un pack une seule fois par transaction. Renvoie null si la transaction a déjà été créditée
 * (ou si l'identifiant / le montant est invalide) : le solde ne bouge pas.
 */
export function creditGemPackOnce(wallet: GemPackWallet, transactionId: string, amount: number): { gems: number; creditedTransactions: string[] } | null {
  const key = transactionId.trim();
  if (!key || !Number.isFinite(amount) || amount <= 0) return null;
  if (wallet.creditedTransactions.includes(key)) return null;
  return {
    gems: earnGems(wallet.gems, Math.floor(amount)),
    creditedTransactions: [...wallet.creditedTransactions, key].slice(-MAX_CREDITED_TRANSACTIONS),
  };
}

// Donne au compte le pseudo choisi pendant l'accueil (ou à l'inscription), dès que le profil serveur est lu
// et qu'il n'en a pas encore. Pris entre-temps par quelqu'un d'autre : message, et l'app en redemande un.
import { useAccount } from "../../store/accountStore";
import { useSettings } from "../../store/settingsStore";
import { claimPseudo, type PseudoClaim } from "./pseudo";

interface PseudoSessionDeps {
  claim: (pseudo: string) => Promise<PseudoClaim>;
}

/** Pseudo à donner au compte, ou null (pas connecté, profil pas encore lu, déjà un pseudo, rien choisi). */
export function pseudoToClaim(account: { userId: string | null; profile: { pseudo: string | null } | null }, chosen: string | null) {
  if (!account.userId || !account.profile || account.profile.pseudo || !chosen) return null;
  return chosen;
}

export function startPseudoSession(deps: PseudoSessionDeps = { claim: claimPseudo }): () => void {
  let inFlight = false;
  // Essais définitifs (pris, refusé, trop tôt) : pas de nouvel essai pour ce compte et ce pseudo.
  const settled = new Set<string>();
  // Hors ligne ou erreur : un seul nouvel essai par synchro réussie (pas un appel à chaque changement du store).
  // undefined = pas d'attente ; null = attendre la 1re synchro réussie.
  let retryAfterSync: number | null | undefined = undefined;

  const tryClaim = () => {
    const account = useAccount.getState();
    const pseudo = pseudoToClaim(account, useSettings.getState().pseudo);
    const key = `${account.userId}:${pseudo}`;
    if (!pseudo || inFlight || settled.has(key)) return;
    if (retryAfterSync !== undefined && account.lastSyncAt === retryAfterSync) return;
    inFlight = true;
    void deps
      .claim(pseudo)
      .then((result) => {
        if (useAccount.getState().userId !== account.userId) return;
        if (result === "ok") {
          retryAfterSync = undefined;
          useAccount.getState().setPseudoLocally(pseudo);
        } else if (result === "too_soon") {
          settled.add(key);
        } else if (result === "taken" || result === "invalid") {
          settled.add(key);
          useAccount
            .getState()
            .setNotice(
              result === "taken"
                ? `Le pseudo « ${pseudo} » vient d'être pris. Choisis-en un autre dans ton Profil.`
                : `Le pseudo « ${pseudo} » n'est pas autorisé. Choisis-en un autre dans ton Profil.`,
            );
        } else {
          retryAfterSync = useAccount.getState().lastSyncAt;
        }
      })
      .finally(() => {
        inFlight = false;
      });
  };

  const unsubAccount = useAccount.subscribe(tryClaim);
  const unsubSettings = useSettings.subscribe(tryClaim);
  tryClaim();
  return () => {
    unsubAccount();
    unsubSettings();
  };
}

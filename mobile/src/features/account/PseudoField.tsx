import { type Ref, useEffect, useState } from "react";

import { checkPseudo, PSEUDO_REFUSED_TEXT, PSEUDO_RULE_TEXT, PSEUDO_TAKEN_TEXT, type PseudoCheck } from "../../services/auth/pseudo";
import { normalizePseudo, PSEUDO_MAX_LENGTH, validatePseudo } from "../../services/auth/validation";
import { TextField, type TextFieldHandle } from "./TextField";

export type PseudoStatus = "idle" | "checking" | PseudoCheck;

const CHECK_DELAY_MS = 400;

/** Disponibilité du pseudo tapé, vérifiée sur le serveur après une courte pause de frappe. */
export function usePseudoCheck(value: string): PseudoStatus {
  const pseudo = normalizePseudo(value);
  const invalid = pseudo !== "" && validatePseudo(pseudo, true) !== null;
  const [checked, setChecked] = useState<{ pseudo: string; result: PseudoCheck } | null>(null);
  useEffect(() => {
    if (!pseudo || invalid) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void checkPseudo(pseudo).then((result) => {
        if (!cancelled) setChecked({ pseudo, result });
      });
    }, CHECK_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pseudo, invalid]);
  if (!pseudo) return "idle";
  if (invalid) return "invalid";
  return checked?.pseudo === pseudo ? checked.result : "checking";
}

/** Hors ligne, on laisse passer : l'unicité sera vérifiée à la création du compte. */
export const pseudoAccepted = (status: PseudoStatus) => status === "available" || status === "offline";

const HINT: Partial<Record<PseudoStatus, string>> = {
  // La règle des 90 jours est rappelée au moment de choisir (accueil, inscription, Profil).
  idle: `3 à 20 caractères, visible dans les ligues et par tes amis. ${PSEUDO_RULE_TEXT}`,
  checking: "Vérification…",
  available: `Disponible ! ${PSEUDO_RULE_TEXT}`,
  offline: "Pas de connexion : on vérifiera qu'il est libre à la création de ton compte.",
};

interface PseudoFieldProps {
  ref?: Ref<TextFieldHandle>;
  value: string;
  onChangeText: (text: string) => void;
  status: PseudoStatus;
  /** Erreur affichée après un essai (pseudo pris au moment d'enregistrer, par exemple). */
  error?: string | null;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
}

/** Champ pseudo : règles de forme et disponibilité annoncées pendant la frappe. */
export function PseudoField({ ref, value, onChangeText, status, error, onSubmitEditing, autoFocus }: PseudoFieldProps) {
  const shownError =
    error ??
    (status === "taken"
      ? PSEUDO_TAKEN_TEXT
      : status === "invalid" && normalizePseudo(value)
        ? (validatePseudo(value, true) ?? PSEUDO_REFUSED_TEXT)
        : null);
  return (
    <TextField
      ref={ref}
      label="Ton pseudo"
      value={value}
      onChangeText={onChangeText}
      error={shownError}
      hint={shownError ? undefined : HINT[status]}
      maxLength={PSEUDO_MAX_LENGTH + 5}
      autoCapitalize="none"
      textContentType="nickname"
      returnKeyType="done"
      onSubmitEditing={onSubmitEditing}
      autoFocus={autoFocus}
      placeholder="ex. lea.shop"
    />
  );
}

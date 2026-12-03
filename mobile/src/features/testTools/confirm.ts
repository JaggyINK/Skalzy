// Confirmation avant une action des Outils de test (ou de la remise à zéro), puis toast du résultat.
import { router } from "expo-router";
import { Alert } from "react-native";

import { showToast } from "../../components/Toast";
import type { ToolResult } from "./actions";

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  run: () => ToolResult | Promise<ToolResult>;
  /** Après un succès (ex. retour à l'écran de bienvenue). */
  onSuccess?: () => void;
}

export function confirmAndRun({ title, message, confirmLabel = "Confirmer", destructive = false, run, onSuccess }: ConfirmOptions): void {
  Alert.alert(title, message, [
    { text: "Annuler", style: "cancel" },
    {
      text: confirmLabel,
      style: destructive ? "destructive" : "default",
      onPress: () => {
        void Promise.resolve()
          .then(run)
          .then(
            (result) => {
              if (result.ok) onSuccess?.();
              showToast(result.message, result.ok ? "success" : "error");
            },
            () => showToast("Oups, l'action n'a pas abouti.", "error"),
          );
      },
    },
  ]);
}

/** Retour à l'écran de bienvenue, comme au tout premier lancement (pile de navigation vidée). */
export function restartAtWelcome(): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace("/");
}

import { router } from "expo-router";
// Menu d'un autre joueur (classement, amis) : signaler et bloquer. Exigé par l'App Store (règle 1.2)
// pour tout contenu publié par les utilisateurs : ici, les pseudos.
import { ActionSheetIOS } from "react-native";

import { showToast } from "../../components/Toast";
import { socialApi, SOCIAL_ERROR_TEXT } from "../../services/social";
import type { ReportReason } from "../../services/social/api";

const REASONS: readonly { id: ReportReason; label: string }[] = [
  { id: "pseudo", label: "Pseudo choquant ou usurpé" },
  { id: "harcelement", label: "Harcèlement ou spam" },
  { id: "autre", label: "Autre raison" },
];

/** Choix du motif, puis envoi. Le signalement est traité sous 24 h (CGU). */
export function reportPlayer(player: { userId: string; pseudo: string }) {
  const options = [...REASONS.map((r) => r.label), "Annuler"];
  ActionSheetIOS.showActionSheetWithOptions(
    { title: `Signaler ${player.pseudo}`, message: "On regarde chaque signalement sous 24 h.", options, cancelButtonIndex: options.length - 1 },
    (index) => {
      const reason = REASONS[index];
      if (!reason) return;
      void socialApi.reportUser(player.userId, reason.id).then((result) => {
        if (!result.ok) return showToast(SOCIAL_ERROR_TEXT[result.error], "error");
        if (result.data === "plafond") return showToast("Tu as déjà beaucoup signalé aujourd'hui. Réessaie demain.", "error");
        showToast("Merci, c'est signalé. On s'en occupe.");
      });
    },
  );
}

interface PlayerMenuActions {
  onRemove?: () => void;
  onBlock: () => void;
}

/** Profil public d'un joueur (Puffy, aquarium, stats, vitrine). */
export const openPlayerProfile = (userId: string) => router.push({ pathname: "/player/[id]", params: { id: userId } });

/** Feuille d'actions : voir le profil, retirer (amis), signaler, bloquer (destructif). */
export function openPlayerMenu(player: { userId: string; pseudo: string }, actions: PlayerMenuActions) {
  const items: { label: string; run: () => void }[] = [
    { label: "Voir le profil", run: () => openPlayerProfile(player.userId) },
    ...(actions.onRemove ? [{ label: "Retirer des amis", run: actions.onRemove }] : []),
    { label: "Signaler", run: () => reportPlayer(player) },
    { label: "Bloquer", run: actions.onBlock },
  ];
  const options = [...items.map((i) => i.label), "Annuler"];
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: player.pseudo,
      message: "Bloquer retire l'amitié et vous rend invisibles l'un pour l'autre.",
      options,
      destructiveButtonIndex: items.length - 1,
      cancelButtonIndex: options.length - 1,
    },
    (index) => items[index]?.run(),
  );
}

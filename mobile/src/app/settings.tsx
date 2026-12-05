import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useState } from "react";
import { ActionSheetIOS, Alert, Linking, ScrollView, StyleSheet, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../components/IconButton";
import { SegmentedControl } from "../components/SegmentedControl";
import { ThemePicker } from "../components/ThemePicker";
import { Txt } from "../components/Txt";
import { openLegalPage } from "../features/legal/LegalLinks";
import { useNotificationPermission } from "../features/notifications/useNotificationPermission";
import { SettingsBlock, SettingsRow, SettingsSection } from "../features/settings/SettingsList";
import { appVersionLabel, freshStart } from "../features/testTools/actions";
import { confirmAndRun, restartAtWelcome } from "../features/testTools/confirm";
import { AppVersion } from "../features/testTools/ProfileTestTools";
import { LEGAL_TITLES, type LegalPage, SUPPORT_EMAIL } from "../lib/legal";
import { levelLabel, LEVELS } from "../lib/levelPath";
import { formatMinutes, NOTIFICATION_KINDS } from "../lib/notifications/types";
import { TEST_TOOLS_ENABLED } from "../lib/testTools";
import { hasUnsyncedChanges, signOut } from "../services/auth/session";
import { playSound } from "../services/sounds";
import { isSupabaseConfigured } from "../services/supabase/config";
import { useAccount } from "../store/accountStore";
import { useEntitlements, useIsPro } from "../store/entitlementsStore";
import { useNotifications } from "../store/notificationsStore";
import { APPEARANCES, useSettings } from "../store/settingsStore";
import { space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { openManageSubscriptions } from "../services/purchases";
import { goBack } from "../features/navigation/goBack";
import { canFeed } from "../lib/puffy/care";
import { usePuffy } from "../store/puffyStore";

const LEGAL_ORDER: LegalPage[] = ["terms", "privacy", "legalNotice"];

/** Réglages : compte, abonnement, apprentissage, apparence, notifications, aide, légal, puis les actions sensibles. */
export default function Settings() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const signedIn = useAccount((s) => s.userId !== null);
  const email = useAccount((s) => s.email);

  let section = 0;
  const next = () => section++;

  return (
    <View style={[styles.root, { backgroundColor: c.surface, paddingTop: insets.top }]}>
      <View style={styles.nav}>
        <IconButton symbol="chevron.left" onPress={() => goBack()} accessibilityLabel="Retour" />
        <Txt variant="heading" accessibilityRole="header">
          Réglages
        </Txt>
        <View style={styles.navSpacer} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <AccountSection index={next()} signedIn={signedIn} email={email} />
        <PurchasesSection index={next()} />
        <LearningSection index={next()} />
        <AppearanceSection index={next()} />
        <NotificationsSection index={next()} />

        <SettingsSection title="Aide" index={next()}>
          <SettingsRow
            icon="mail"
            title="Nous contacter"
            detail={`Une question, un bug, une idée : ${SUPPORT_EMAIL}`}
            external
            onPress={() => void openSupportMail()}
          />
        </SettingsSection>

        <SettingsSection title="Informations légales" index={next()}>
          {LEGAL_ORDER.map((page) => (
            <SettingsRow key={page} title={LEGAL_TITLES[page]} onPress={() => openLegalPage(page)} />
          ))}
        </SettingsSection>

        {TEST_TOOLS_ENABLED && (
          <SettingsSection title="Outils de test" index={next()} footer="Absents de la version publiée sur l'App Store.">
            <SettingsRow icon="tools" title="Outils de test" detail="Pro simulé, vies, série, mini-jeux…" onPress={() => router.push("/test-tools")} />
          </SettingsSection>
        )}

        <ResetSection index={next()} signedIn={signedIn} />
        <AppVersion />
      </ScrollView>
    </View>
  );
}

function AccountSection({ index, signedIn, email }: { index: number; signedIn: boolean; email: string | null }) {
  const [busy, setBusy] = useState(false);
  if (!signedIn) {
    if (!isSupabaseConfigured) return null;
    return (
      <SettingsSection title="Compte" index={index} footer="Un compte sauvegarde ta progression et la retrouve sur tous tes appareils.">
        <SettingsRow icon="cloud" title="Créer un compte" detail="Avec Apple ou un email" onPress={() => router.push("/account")} />
        <SettingsRow
          icon="unlock"
          title="J'ai déjà un compte"
          onPress={() => router.push({ pathname: "/account/email", params: { mode: "signin" } })}
        />
      </SettingsSection>
    );
  }

  const confirmSignOut = () =>
    Alert.alert(
      "Se déconnecter ?",
      hasUnsyncedChanges()
        ? "Certains progrès ne sont pas encore sauvegardés (pas de réseau). Si tu te déconnectes maintenant, ils seront perdus."
        : "Ta progression est sauvegardée sur ton compte. Tu la retrouveras en te reconnectant.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Me déconnecter",
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            await signOut();
            setBusy(false);
            router.dismissTo("/learn");
          },
        },
      ],
    );

  return (
    <SettingsSection title="Compte" index={index} footer="Supprimer ton compte efface aussi ta progression sur ce téléphone. Ton abonnement Apple, lui, se résilie dans les réglages de l'iPhone.">
      <SettingsRow icon="cloud" title="Connecté" detail={email ?? "Progression sauvegardée"} />
      <SettingsRow icon="refresh" title={busy ? "Déconnexion…" : "Se déconnecter"} onPress={confirmSignOut} disabled={busy} />
      <SettingsRow
        icon="cross"
        title="Supprimer mon compte"
        destructive
        onPress={() => router.push("/account/delete")}
        accessibilityHint="Supprime définitivement ton compte et toutes tes données"
      />
    </SettingsSection>
  );
}

function PurchasesSection({ index }: { index: number }) {
  const isPro = useIsPro();
  const proPurchased = useEntitlements((s) => s.proPurchased);
  const restore = useEntitlements((s) => s.restore);
  const [busy, setBusy] = useState(false);

  const onRestore = async () => {
    if (busy) return;
    setBusy(true);
    const { active, message } = await restore();
    setBusy(false);
    if (message) Alert.alert("Restauration impossible", message);
    else {
      void Haptics.notificationAsync(active ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
      Alert.alert(active ? "Achats restaurés" : "Aucun achat trouvé", active ? "Skalzy Pro est actif !" : "Aucun abonnement actif sur ce compte Apple.");
    }
  };

  return (
    <SettingsSection title="Abonnement et achats" index={index}>
      <SettingsRow
        icon={isPro ? "star" : "rocket"}
        title={isPro ? "Skalzy Pro actif" : "Passer à Skalzy Pro"}
        detail={isPro ? "Tous les modules, vies illimitées" : "Tous les modules, mini-jeux et vies illimitées"}
        onPress={() => router.push("/paywall")}
      />
      {proPurchased && (
        <SettingsRow
          icon="gear"
          title="Gérer mon abonnement"
          detail="Changer de formule ou résilier, dans l'App Store"
          external
          onPress={() => void openManageSubscriptions()}
        />
      )}
      <SettingsRow
        icon="refresh"
        title={busy ? "Restauration…" : "Restaurer mes achats"}
        detail="Après un changement d'iPhone ou une réinstallation"
        onPress={() => void onRestore()}
        disabled={busy}
      />
    </SettingsSection>
  );
}

function LearningSection({ index }: { index: number }) {
  const level = useSettings((s) => s.level);
  const setLevel = useSettings((s) => s.setLevel);
  const pickLevel = () => {
    const current = level === null ? -1 : LEVELS.findIndex((l) => l.id === level);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Ton niveau",
        message: "Il oriente le parcours recommandé dans l'onglet Modules.",
        options: [...LEVELS.map((l) => l.label), "Annuler"],
        cancelButtonIndex: LEVELS.length,
        disabledButtonIndices: current >= 0 ? [current] : undefined,
      },
      (i) => {
        const picked = LEVELS[i];
        if (picked) setLevel(picked.id);
      },
    );
  };
  return (
    <SettingsSection title="Apprentissage" index={index}>
      <SettingsRow
        icon="target"
        title="Ton niveau"
        detail={level ? levelLabel(level) : "Pas encore choisi"}
        onPress={pickLevel}
        accessibilityHint="Change le parcours recommandé dans l'onglet Modules"
      />
    </SettingsSection>
  );
}

function AppearanceSection({ index }: { index: number }) {
  const c = useColors();
  const appearance = useSettings((s) => s.appearance);
  const setAppearance = useSettings((s) => s.setAppearance);
  const soundsEnabled = useSettings((s) => s.soundsEnabled);
  const setSoundsEnabled = useSettings((s) => s.setSoundsEnabled);
  return (
    <SettingsSection title="Apparence et sons" index={index}>
      <SettingsBlock>
        <Txt variant="bodyBold">Couleur de Puffy</Txt>
        <ThemePicker puffySize={64} />
      </SettingsBlock>
      <SettingsBlock>
        <Txt variant="bodyBold">Mode</Txt>
        <SegmentedControl options={APPEARANCES} value={appearance} onChange={setAppearance} accessibilityLabel="Apparence" />
        <Txt variant="caption" muted>
          {appearance === "auto" ? "Suit le réglage de ton iPhone" : appearance === "dark" ? "Toujours sombre" : "Toujours clair"}
        </Txt>
      </SettingsBlock>
      <SettingsRow
        icon={soundsEnabled ? "sound-on" : "sound-off"}
        title="Sons"
        detail="Muets en mode silencieux, sans couper ta musique"
        accessory={
          <Switch
            value={soundsEnabled}
            onValueChange={(value) => {
              setSoundsEnabled(value);
              if (value) playSound("tap");
            }}
            trackColor={{ true: c.primary, false: c.line }}
            ios_backgroundColor={c.line}
            accessibilityLabel="Sons"
          />
        }
      />
      <PuffyAutoFeedRow />
    </SettingsSection>
  );
}

/** Avantage Pro : le repas du jour de Puffy est offert (à activer). Sans Pro, la ligne invite à s'abonner. */
function PuffyAutoFeedRow() {
  const c = useColors();
  const isPro = useIsPro();
  const autoFeed = usePuffy((s) => s.autoFeedPro);
  const setAutoFeed = usePuffy((s) => s.setAutoFeedPro);
  if (!isPro) {
    return <SettingsRow icon="heart" title="Repas de Puffy offert" detail="Avec Skalzy Pro, Puffy mange chaque jour sans dépenser de gemmes" onPress={() => router.push("/paywall")} />;
  }
  return (
    <SettingsRow
      icon="heart"
      title="Nourrir Puffy automatiquement"
      detail="Avantage Pro : son repas du jour est offert, sans gemmes"
      accessory={
        <Switch
          value={autoFeed}
          onValueChange={(value) => {
            setAutoFeed(value);
            const puffy = usePuffy.getState();
            if (value && canFeed(puffy.care, new Date())) puffy.markFed();
          }}
          trackColor={{ true: c.primary, false: c.line }}
          ios_backgroundColor={c.line}
          accessibilityLabel="Nourrir Puffy automatiquement"
        />
      }
    />
  );
}

function NotificationsSection({ index }: { index: number }) {
  const prefs = useNotifications((s) => s.prefs);
  const { status, openSettings } = useNotificationPermission();
  const active = NOTIFICATION_KINDS.filter((k) => prefs.enabled[k]).length;
  const types = `${active} type${active > 1 ? "s" : ""} activé${active > 1 ? "s" : ""}`;
  const detail =
    status === "granted"
      ? prefs.enabled.dailyReminder
        ? `Rappel à ${formatMinutes(prefs.reminderMinutes)} · ${types}`
        : types
      : status === "denied"
        ? "Coupées dans les Réglages de l'iPhone"
        : "Pas encore activées";
  return (
    <SettingsSection title="Notifications" index={index}>
      <SettingsRow icon="bell" title="Rappels et alertes" detail={detail} onPress={() => router.push("/notifications-settings")} />
      {status === "denied" && <SettingsRow icon="gear" title="Ouvrir les Réglages de l'iPhone" external onPress={openSettings} />}
    </SettingsSection>
  );
}

function ResetSection({ index, signedIn }: { index: number; signedIn: boolean }) {
  // Même code que « Nouveau départ » (Outils de test) : tout est effacé, retour à l'écran de bienvenue.
  // Sur un compte, la progression serveur est effacée d'abord (sinon une reconnexion la ramènerait).
  const confirmReset = () =>
    confirmAndRun({
      title: "Réinitialiser la progression ?",
      message: signedIn
        ? "Tout sera effacé : progression, réglages, thème, gemmes, quêtes, trophées, alertes et notifications, ici et sur ton compte. Ta session sera fermée et tu repartiras de l'écran de bienvenue."
        : "Tout sera effacé : progression, réglages, thème, gemmes, quêtes, trophées, alertes et notifications. Tu repartiras de l'écran de bienvenue.",
      confirmLabel: "Réinitialiser",
      destructive: true,
      run: () => freshStart({ resetRemote: signedIn }),
      onSuccess: restartAtWelcome,
    });
  return (
    <SettingsSection title="Zone sensible" index={index} footer="Ton abonnement et tes achats Apple ne sont pas touchés.">
      <SettingsRow icon="warning" title="Réinitialiser la progression" destructive onPress={confirmReset} />
    </SettingsSection>
  );
}

async function openSupportMail() {
  const subject = encodeURIComponent("Skalzy : une question");
  const body = encodeURIComponent(`\n\n---\nSkalzy ${appVersionLabel()}`);
  const url = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert("Aucune app de messagerie", `Écris-nous à ${SUPPORT_EMAIL}.`);
  }
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.sm },
  navSpacer: { width: 44 },
  scroll: { padding: space.lg, gap: space.xl },
});

import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts,
} from "@expo-google-fonts/nunito";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { type ComponentProps, useEffect } from "react";
import { Appearance, useWindowDimensions } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ToastHost } from "../components/Toast";
import { TrophyCelebration } from "../features/motivation/TrophyCelebration";
import { useNotificationTaps } from "../features/notifications/useNotificationTaps";
import { startAuthSession } from "../services/auth/session";
import { startPseudoSession } from "../services/auth/pseudoSession";
import { startMotivationSession } from "../services/motivation/session";
import { startNotificationsSession } from "../services/notifications/session";
import { startPurchasesSession } from "../services/purchases/session";
import { startSocialSession } from "../services/social";
import { startSounds } from "../services/sounds";
import { useSettings, useStoresHydrated } from "../store/settingsStore";
import { useColors, useColorSchemeSetting } from "../theme/useTheme";
import { OfflineGate } from "../features/offline/OfflineGate";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  const hydrated = useStoresHydrated();
  const c = useColors();
  const scheme = useColorSchemeSetting();
  const appearance = useSettings((s) => s.appearance);
  // Polices introuvables : police système plutôt qu'un écran de lancement qui ne se ferme jamais.
  const ready = (fontsLoaded || fontsError !== null) && hydrated;
  const { fontScale } = useWindowDimensions();
  // Feuilles de la barre du haut (série, XP, vies) : moitié d'écran puis plein écran.
  // Avec de grands textes, elles s'ouvrent directement en grand.
  const sheetOptions: ComponentProps<typeof Stack.Screen>["options"] = {
    presentation: "formSheet",
    sheetAllowedDetents: [0.62, 1],
    sheetInitialDetentIndex: fontScale > 1.3 ? "last" : 0,
    sheetGrabberVisible: true,
    sheetCornerRadius: 28,
    contentStyle: { backgroundColor: c.bg },
  };

  // Composants natifs (alertes, clavier, interrupteurs) alignés sur le réglage du profil.
  useEffect(() => {
    Appearance.setColorScheme(appearance === "auto" ? "unspecified" : appearance);
  }, [appearance]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.bg);
  }, [c.bg]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // Session Supabase, liens magiques et synchro : une fois les stores relus (la fusion en a besoin).
  useEffect(() => (hydrated ? startAuthSession() : undefined), [hydrated]);
  // Pseudo unique choisi à l'accueil : donné au compte dès sa création ou sa connexion.
  useEffect(() => (hydrated ? startPseudoSession() : undefined), [hydrated]);
  // RevenueCat : identité (id Supabase ou anonyme) et droits Pro, une fois le compte relu.
  useEffect(() => (hydrated ? startPurchasesSession() : undefined), [hydrated]);
  // Notifications locales (planification) et centre d'alertes.
  useEffect(() => (hydrated ? startNotificationsSession() : undefined), [hydrated]);
  // Gels de série (jours manqués) et trophées.
  useEffect(() => (hydrated ? startMotivationSession() : undefined), [hydrated]);
  // Ligues et amis : demandes reçues et fin de semaine -> centre d'alertes.
  useEffect(() => (hydrated ? startSocialSession() : undefined), [hydrated]);
  // Sons : session audio « ambiante » (mode silencieux respecté, musique non coupée) et lecteurs préchargés.
  useEffect(() => (hydrated ? startSounds() : undefined), [hydrated]);
  useNotificationTaps(ready);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
        <Stack.Screen name="module/[id]" />
        <Stack.Screen name="goal/[id]" />
        <Stack.Screen
          name="lesson/[moduleId]/[lessonId]"
          options={{ presentation: "fullScreenModal", gestureEnabled: false }}
        />
        <Stack.Screen
          name="game/[moduleId]/[gameId]"
          options={{ presentation: "fullScreenModal", gestureEnabled: false }}
        />
        <Stack.Screen name="review" options={{ presentation: "fullScreenModal", gestureEnabled: false }} />
        <Stack.Screen name="out-of-hearts" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="paywall" options={{ presentation: "modal" }} />
        <Stack.Screen name="referral" />
        <Stack.Screen
          name="notifications-prompt"
          options={{ presentation: "fullScreenModal", gestureEnabled: false, animation: "fade" }}
        />
        <Stack.Screen name="notifications-settings" />
        <Stack.Screen name="shop" options={{ presentation: "modal" }} />
        <Stack.Screen name="aquarium" options={{ presentation: "fullScreenModal", animation: "fade" }} />
        <Stack.Screen name="sheets/streak" options={sheetOptions} />
        <Stack.Screen name="sheets/xp" options={sheetOptions} />
        <Stack.Screen name="sheets/lives" options={sheetOptions} />
        <Stack.Screen name="sheets/lessons" options={sheetOptions} />
        <Stack.Screen name="sheets/badges" options={sheetOptions} />
        <Stack.Screen name="trophies" />
        <Stack.Screen name="stats" />
        <Stack.Screen name="alerts" options={{ presentation: "modal" }} />
        <Stack.Screen name="ask" options={{ presentation: "modal" }} />
        <Stack.Screen name="legal/[page]" options={{ presentation: "modal" }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="friends" />
        <Stack.Screen name="account" options={{ presentation: "modal" }} />
        <Stack.Screen name="auth/callback" options={{ animation: "fade", gestureEnabled: false }} />
        <Stack.Screen name="r/[code]" options={{ animation: "none" }} />
        {/* Outils de test : l'écran lui-même redirige vers l'accueil quand ils ne sont pas disponibles. */}
        <Stack.Screen name="test-tools/index" />
        <Stack.Screen name="test-tools/games" />
        <Stack.Screen
          name="lesson-complete"
          options={{ presentation: "fullScreenModal", gestureEnabled: false, animation: "fade" }}
        />
      </Stack>
      <TrophyCelebration />
      <ToastHost />
      {/* En dernier : passe au-dessus de tout, y compris les feuilles et modales natives. */}
      <OfflineGate />
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

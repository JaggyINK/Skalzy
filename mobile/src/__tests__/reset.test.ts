/// <reference types="node" />
// « Nouveau départ » (Outils de test) et « Réinitialiser la progression » (Profil) : un seul code (services/reset),
// qui efface TOUT ce que l'app garde sur l'appareil, comme une première installation.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

import { freshStart } from "../features/testTools/actions";
import { DEFAULT_PREFS } from "../lib/notifications/types";
import { type FreshStartDeps, STORAGE_PREFIX, startFresh } from "../services/reset";
import { OFFLINE_MESSAGE } from "../services/supabase/errors";
import { useAccount } from "../store/accountStore";
import { useAlerts } from "../store/alertsStore";
import { useCelebrations } from "../store/celebrationsStore";
import { useConsent } from "../store/consentStore";
import { useEntitlements } from "../store/entitlementsStore";
import { useNotifications } from "../store/notificationsStore";
import { useProgress } from "../store/progressStore";
import { PERSISTED_STORES, useSettings } from "../store/settingsStore";
import { useSocial } from "../store/socialStore";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
}));
jest.mock("expo-notifications", () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => "id"),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  IosAuthorizationStatus: {},
  SchedulableTriggerInputTypes: { DATE: "date" },
}));

const SRC = join(__dirname, "..");
const USER = "user-123";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" || name === "content" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** Une vraie partie bien entamée : chaque store persisté a des données, plus des clés en vrac dans AsyncStorage. */
async function seedEverything() {
  useSettings.setState({ onboarded: true, themeId: "corail", goal: "side", dailyMinutes: 20, appearance: "dark", soundsEnabled: false });
  useProgress.setState({
    completedLessons: { l1: { completedAt: "2026-01-01", bestMistakes: 0 } },
    completedGames: { g1: { completedAt: "2026-01-01", bestScore: 1 } },
    startedModules: ["m01", "m02"],
    lastModuleId: "m02",
    passedQuizzes: { m01: { passedAt: "2026-01-01", score: 1 } },
    xp: 999,
    streak: { count: 30, lastDay: "2026-01-01" },
    hearts: { count: 0, updatedAt: 1 },
    energyUntil: Date.now() + 1_000_000,
    gems: 1234,
    gemsMode: "server",
    streakFreezes: 2,
    quests: { day: "2026-01-01", progress: { q: 3 }, rewarded: ["q"], chestOpened: true, combo: 2 },
    trophies: { streak: { tier: 2, at: 1 } },
    outfits: ["cap"],
    equippedOutfit: "cap",
  });
  useEntitlements.setState({ proPurchased: true, plan: "annual", proUntil: Date.now() + 1e9, testPro: true, testModulesUnlocked: true, redeemedCode: "ABC123" });
  useAccount.setState({
    userId: USER,
    email: "a@b.c",
    provider: "email",
    queue: [{ type: "sync" }],
    lastSyncAt: 1,
    invitePromptSeen: true,
    bannerDismissedAt: 1,
    notice: "x",
  });
  useNotifications.setState({ permission: "granted", declinedAt: 1, sent: [{ kind: "dailyReminder", date: 1, messageIndex: 0 }] });
  useNotifications.getState().setKindEnabled("dailyReminder", false);
  useAlerts.setState({ alerts: [{ id: "a1", kind: "badge", title: "t", body: "b", at: 1, read: false }] as never, knownIds: ["a1"] });
  useSocial.setState({ league: {} as never, leagueAt: 1, seenResultWeek: "2026-01-05" });
  useConsent.getState().recordWaiver({ productId: "p", acceptedAt: 1, version: 1 } as never);
  useCelebrations.setState({ batches: [[{ id: "streak", tierIndex: 0, gems: 5 }] as never] });
  await AsyncStorage.setItem("skalzy.secure.skalzy.auth", "session-chiffrée");
  await AsyncStorage.setItem("skalzy.ancienne-cle", "1");
  await AsyncStorage.setItem("autre-lib.cle", "garde-moi");
}

function fakeDeps(overrides: Partial<FreshStartDeps> = {}) {
  const calls: string[] = [];
  const deps: FreshStartDeps = {
    resetRemote: jest.fn(async (userId: string) => void calls.push(`resetRemote:${userId}`)),
    signOut: jest.fn(async () => void calls.push("signOut")),
    storage: AsyncStorage,
    forgetSessionKey: jest.fn(async () => void calls.push("forgetSessionKey")),
    clearNotifications: jest.fn(async () => void calls.push("clearNotifications")),
    ...overrides,
  };
  return { deps, calls };
}

function expectFirstInstall() {
  const settings = useSettings.getState();
  expect([settings.onboarded, settings.themeId, settings.goal, settings.dailyMinutes, settings.appearance, settings.soundsEnabled]).toEqual([
    false,
    "menthe",
    null,
    10,
    "auto",
    true,
  ]);

  const p = useProgress.getState();
  expect(p.completedLessons).toEqual({});
  expect(p.completedGames).toEqual({});
  expect(p.startedModules).toEqual([]);
  expect(p.passedQuizzes).toEqual({});
  expect(p.xp).toBe(0);
  expect(p.streak).toEqual({ count: 0, lastDay: null });
  expect(p.hearts.count).toBe(5);
  expect(p.energyUntil).toBeNull();
  expect([p.gems, p.gemsMode, p.streakFreezes, p.outfits, p.equippedOutfit]).toEqual([0, "local", 0, [], null]);
  expect(p.trophies).toEqual({});
  expect(p.quests.rewarded).toEqual([]);

  const e = useEntitlements.getState();
  expect([e.proPurchased, e.plan, e.proUntil, e.testPro, e.testModulesUnlocked, e.redeemedCode]).toEqual([false, null, null, false, false, null]);

  const a = useAccount.getState();
  expect([a.userId, a.email, a.queue, a.lastSyncAt, a.base, a.invitePromptSeen, a.bannerDismissedAt, a.notice]).toEqual([
    null,
    null,
    [],
    null,
    null,
    false,
    null,
    null,
  ]);
  expect(a.sessionChecked).toBe(true);

  const n = useNotifications.getState();
  expect([n.prefs, n.permission, n.declinedAt, n.sent, n.lastPlan]).toEqual([DEFAULT_PREFS, "undetermined", null, [], []]);
  expect(useAlerts.getState().alerts).toEqual([]);
  expect(useAlerts.getState().knownIds).toEqual([]);
  expect([useSocial.getState().league, useSocial.getState().seenResultWeek]).toEqual([null, null]);
  expect(useConsent.getState().waivers).toEqual([]);
  expect(useCelebrations.getState().batches).toEqual([]);
}

describe("inventaire des données persistées", () => {
  it("chaque store persisté de src/store est dans PERSISTED_STORES (donc effacé)", () => {
    const declared = readdirSync(join(SRC, "store"))
      .filter((f) => f.endsWith(".ts"))
      .flatMap((f) => [...readFileSync(join(SRC, "store", f), "utf8").matchAll(/name:\s*"(skalzy\.[\w.-]+)"/g)].map((m) => m[1]))
      .sort();
    const inventory = PERSISTED_STORES.map((store) => store.persist.getOptions().name).sort();
    expect(declared.length).toBeGreaterThanOrEqual(8);
    expect(inventory).toEqual(declared);
    expect(inventory.every((name) => name?.startsWith(STORAGE_PREFIX))).toBe(true);
  });

  it("aucun autre accès direct au stockage que la session chiffrée (clés « skalzy. » + trousseau)", () => {
    const direct = sourceFiles(SRC)
      .filter((path) => /AsyncStorage\.setItem|SecureStore\.setItemAsync|AsyncStorage\.multiSet|AsyncStorage\.mergeItem/.test(readFileSync(path, "utf8")))
      .map((path) => path.slice(SRC.length + 1));
    // safeStorage : relais des stores persistés (mêmes noms « skalzy.* », données illisibles effacées).
    expect(direct.sort()).toEqual([join("services", "supabase", "secureStorage.ts"), join("store", "safeStorage.ts")].sort());
    const secure = readFileSync(join(SRC, "services", "supabase", "secureStorage.ts"), "utf8");
    expect(secure).toMatch(/const PREFIX = "skalzy\./);
  });
});

describe("Nouveau départ", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await seedEverything();
  });

  it("efface tout comme une première installation (stores, AsyncStorage, session, trousseau, notifications)", async () => {
    const referralBefore = useEntitlements.getState().referralCode;
    const { deps, calls } = fakeDeps();

    expect(await startFresh({}, deps)).toEqual({ ok: true, signedOut: true });

    expectFirstInstall();
    expect(useEntitlements.getState().referralCode).not.toBe(referralBefore);
    const keys = await AsyncStorage.getAllKeys();
    expect(keys.filter((k) => k.startsWith(STORAGE_PREFIX))).toEqual([]);
    expect(keys).toContain("autre-lib.cle"); // on ne touche pas aux clés d'autres bibliothèques
    // « Nouveau départ » ne touche pas au compte serveur : seulement la session de l'appareil.
    expect(calls).toEqual(["signOut", "forgetSessionKey", "clearNotifications"]);
  });

  it("une étape qui échoue n'empêche pas les autres", async () => {
    const { deps, calls } = fakeDeps({ signOut: jest.fn(async () => Promise.reject(new Error("natif indisponible"))) });
    expect(await startFresh({}, deps)).toMatchObject({ ok: true });
    expectFirstInstall();
    expect(calls).toEqual(["forgetSessionKey", "clearNotifications"]);
  });

  it("vrais modules par défaut (comme dans l'app) : tout est effacé", async () => {
    const SecureStore = jest.requireMock("expo-secure-store") as { deleteItemAsync: jest.Mock };
    const Notifications = jest.requireMock("expo-notifications") as { cancelAllScheduledNotificationsAsync: jest.Mock };
    SecureStore.deleteItemAsync.mockClear();
    Notifications.cancelAllScheduledNotificationsAsync.mockClear();

    expect(await freshStart({ resetRemote: false })).toMatchObject({ ok: true });

    expectFirstInstall();
    expect((await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(STORAGE_PREFIX))).toEqual([]);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith("skalzy.session-key.v1");
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });
});

describe("Réinitialiser la progression (Réglages)", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await seedEverything();
  });

  it("les Réglages appellent le même code que « Nouveau départ »", () => {
    const profile = readFileSync(join(SRC, "app", "settings.tsx"), "utf8");
    expect(profile).toMatch(/run: \(\) => freshStart\(\{ resetRemote: signedIn \}\)/);
    expect(profile).toMatch(/onSuccess: restartAtWelcome/);
    // L'ancienne remise à zéro partielle (progression seulement) n'est plus utilisée.
    expect(profile).not.toMatch(/useProgress\(\(s\) => s\.reset\)/);
    const tools = readFileSync(join(SRC, "app", "test-tools", "index.tsx"), "utf8");
    expect(tools).toMatch(/run: \(\) => freshStart\(\{ resetRemote: false \}\)/);
  });

  it("compte connecté : efface d'abord la progression du serveur, puis tout l'appareil", async () => {
    const { deps, calls } = fakeDeps();
    expect(await startFresh({ resetRemote: true }, deps)).toEqual({ ok: true, signedOut: true });
    expect(calls).toEqual([`resetRemote:${USER}`, "signOut", "forgetSessionKey", "clearNotifications"]);
    expectFirstInstall();
  });

  it("serveur injoignable : rien n'est effacé et un message clair est renvoyé", async () => {
    const { deps, calls } = fakeDeps({ resetRemote: jest.fn(async () => Promise.reject(new TypeError("Network request failed"))) });
    expect(await startFresh({ resetRemote: true }, deps)).toEqual({ ok: false, message: OFFLINE_MESSAGE });
    expect(calls).toEqual([]);
    expect(useProgress.getState().xp).toBe(999);
    expect(useAccount.getState().userId).toBe(USER);
  });

  it("invité : pas d'appel serveur, tout est effacé", async () => {
    useAccount.setState({ userId: null });
    const { deps, calls } = fakeDeps();
    expect(await startFresh({ resetRemote: true }, deps)).toEqual({ ok: true, signedOut: false });
    expect(calls).toEqual(["signOut", "forgetSessionKey", "clearNotifications"]);
    expectFirstInstall();
  });
});

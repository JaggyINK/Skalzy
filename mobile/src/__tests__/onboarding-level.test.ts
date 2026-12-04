// Onboarding (étapes niveau, compte, Pro) et niveau persistant dans les réglages (migration v1 -> v2).
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  nextStep,
  type OnboardingContext,
  onboardingSteps,
  previousStep,
  resolveStep,
  stepProgress,
} from "../features/onboarding/steps";
import { migrateSettings, SETTINGS_VERSION, useSettings } from "../store/settingsStore";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const GUEST: OnboardingContext = { signedIn: false, accountsAvailable: true, hasPseudo: false, proAtStart: false };

describe("étapes de l'onboarding", () => {
  it("invité : welcome → goal → level → pace → theme → pseudo → account → pro", () => {
    expect(onboardingSteps(GUEST)).toEqual(["welcome", "goal", "level", "pace", "theme", "pseudo", "account", "pro"]);
  });

  it("déjà connecté : l'étape compte est sautée", () => {
    const ctx = { ...GUEST, signedIn: true, hasPseudo: true };
    expect(onboardingSteps(ctx)).toEqual(["welcome", "goal", "level", "pace", "theme", "pro"]);
    expect(nextStep("theme", ctx)).toBe("pro");
    expect(previousStep("pro", ctx)).toBe("theme");
  });

  it("connexion réussie pendant l'étape compte : on passe directement à l'offre Pro", () => {
    const after = { ...GUEST, signedIn: true };
    expect(resolveStep("account", GUEST)).toBe("account");
    expect(resolveStep("account", after)).toBe("pro");
    expect(nextStep("account", after)).toBeNull();
  });

  it("sans Supabase configuré, pas d'étape compte ; déjà Pro, pas d'offre", () => {
    expect(onboardingSteps({ ...GUEST, accountsAvailable: false })).not.toContain("account");
    expect(onboardingSteps({ ...GUEST, accountsAvailable: false })).not.toContain("pseudo");
    const pro = { ...GUEST, proAtStart: true };
    expect(onboardingSteps(pro)).toEqual(["welcome", "goal", "level", "pace", "theme", "pseudo", "account"]);
    expect(nextStep("account", pro)).toBeNull();
    // Connecté et Pro : la dernière étape est le thème, comme avant.
    expect(nextStep("theme", { ...pro, signedIn: true, hasPseudo: true })).toBeNull();
    expect(resolveStep("account", { ...pro, signedIn: true, hasPseudo: true })).toBe("theme");
  });

  it("navigation et barre de progression", () => {
    expect(nextStep("welcome", GUEST)).toBe("goal");
    expect(nextStep("goal", GUEST)).toBe("level");
    expect(nextStep("level", GUEST)).toBe("pace");
    expect(previousStep("welcome", GUEST)).toBeNull();
    expect(nextStep("pro", GUEST)).toBeNull();
    expect(stepProgress("welcome", GUEST)).toBe(0);
    expect(stepProgress("pro", GUEST)).toBe(1);
    expect(stepProgress("level", GUEST)).toBeCloseTo(2 / 7);
  });
});

describe("réglages : niveau persistant", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useSettings.setState(useSettings.getInitialState(), true);
  });

  it("migration : `level` absent (réglages v1) devient null, le reste est gardé", () => {
    const v1 = { onboarded: true, themeId: "corail", goal: "scaler", dailyMinutes: 15, appearance: "dark", soundsEnabled: false };
    expect(migrateSettings(v1)).toEqual({ ...v1, level: null });
    expect(migrateSettings({ ...v1, level: "boutique" }).level).toBe("boutique");
    expect(migrateSettings({ ...v1, level: "expert" }).level).toBeNull();
    expect(migrateSettings(undefined)).toEqual({ level: null });
  });

  it("relit des réglages v1 sans niveau : level = null, préférences conservées", async () => {
    await AsyncStorage.setItem(
      "skalzy.settings.v1",
      JSON.stringify({ state: { onboarded: true, themeId: "indigo", goal: "lancer", dailyMinutes: 20, appearance: "auto", soundsEnabled: true }, version: 1 }),
    );
    await useSettings.persist.rehydrate();
    const s = useSettings.getState();
    expect(s.level).toBeNull();
    expect(s.onboarded).toBe(true);
    expect(s.themeId).toBe("indigo");
    expect(s.dailyMinutes).toBe(20);
  });

  it("setLevel est enregistré avec la version courante", async () => {
    useSettings.getState().setLevel("avance");
    await new Promise((r) => setTimeout(r, 0));
    const saved = JSON.parse((await AsyncStorage.getItem("skalzy.settings.v1")) ?? "{}");
    expect(saved.version).toBe(SETTINGS_VERSION);
    expect(saved.state.level).toBe("avance");
  });
});

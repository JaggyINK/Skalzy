import {
  addAlerts,
  badgeAlerts,
  badgeLabel,
  formatRelative,
  markAllRead,
  referralAlerts,
  timeAlerts,
  unreadCount,
} from "../lib/alerts";
import { MODULES } from "../lib/content";
import { toCustomerInfo } from "../services/purchases";
import { dayKey, HEART_REGEN_MS, heartsFullAt, loseHeart, MAX_HEARTS } from "../lib/gamification";
import { continuePath } from "../lib/notifications/continuePath";
import { deepLinkToPath, toDeepLink } from "../lib/notifications/links";
import { MESSAGES, pickMessageIndex } from "../lib/notifications/messages";
import { REASK_DELAY_MS, shouldOfferPermission } from "../lib/notifications/permission";
import {
  isQuietTime,
  planNotifications,
  type PlannerState,
  sentTodayCount,
  settleHistory,
  shiftOutOfQuietHours,
  weekXp,
} from "../lib/notifications/planner";
import {
  clampReminderMinutes,
  DEFAULT_PREFS,
  formatMinutes,
  MAX_PER_DAY,
  NOTIFICATION_KINDS,
  type NotificationKind,
  type PlannedNotification,
} from "../lib/notifications/types";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Décembre 2026, heure locale. Le 3 est un jeudi, le 6 un dimanche. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const NOW = at(3, 10);
const LESSON = "/lesson/m01-bienvenue/m01-l02";

function state(over: Partial<PlannerState> = {}): PlannerState {
  return {
    now: NOW,
    permissionGranted: true,
    prefs: DEFAULT_PREFS,
    streak: { count: 0, lastDay: null },
    xpByDay: {},
    dailyGoalXp: 20,
    hearts: { count: MAX_HEARTS, updatedAt: NOW },
    energyUntil: null,
    isPro: false,
    trialEndsAt: null,
    continuePath: LESSON,
    sentToday: 0,
    lastMessage: {},
    random: () => 0,
    ...over,
  };
}

const onlyPrefs = (...kinds: NotificationKind[]) => ({
  ...DEFAULT_PREFS,
  enabled: Object.fromEntries(NOTIFICATION_KINDS.map((k) => [k, kinds.includes(k)])) as Record<NotificationKind, boolean>,
});
const ofKind = (plan: PlannedNotification[], kind: NotificationKind) => plan.filter((n) => n.kind === kind);
const YESTERDAY = dayKey(new Date(at(2, 12)));
const TODAY = dayKey(new Date(NOW));

describe("planification : règles générales", () => {
  it("rien sans autorisation iOS", () => {
    expect(planNotifications(state({ permissionGranted: false, streak: { count: 4, lastDay: YESTERDAY } }))).toEqual([]);
  });

  it("rien si tous les types sont désactivés", () => {
    const plan = planNotifications(
      state({
        prefs: onlyPrefs(),
        streak: { count: 4, lastDay: YESTERDAY },
        hearts: { count: 1, updatedAt: NOW },
        energyUntil: NOW + 5 * HOUR,
        trialEndsAt: NOW + 4 * DAY,
      }),
    );
    expect(plan).toEqual([]);
  });

  it("un type désactivé n'est jamais programmé, les autres oui", () => {
    const plan = planNotifications(state({ prefs: onlyPrefs("streakDanger"), streak: { count: 4, lastDay: YESTERDAY } }));
    expect(plan.map((n) => n.kind)).toEqual(["streakDanger"]);
    const noReminder = planNotifications(state({ prefs: { ...DEFAULT_PREFS, enabled: { ...DEFAULT_PREFS.enabled, dailyReminder: false } } }));
    expect(ofKind(noReminder, "dailyReminder")).toHaveLength(0);
  });

  it("jamais plus de 2 notifications par jour", () => {
    // Aujourd'hui : vies pleines à 14:00, rappel 19:00, série en danger 21:00, vies illimitées qui finissent à 20:00 -> 2 gardées.
    const plan = planNotifications(
      state({
        streak: { count: 4, lastDay: YESTERDAY },
        hearts: { count: 4, updatedAt: at(3, 10) },
        trialEndsAt: at(7, 15), // alerte le 5 à 15:00
      }),
    );
    const perDay = new Map<string, number>();
    for (const n of plan) perDay.set(dayKey(new Date(n.date)), (perDay.get(dayKey(new Date(n.date))) ?? 0) + 1);
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(MAX_PER_DAY);
    const today = plan.filter((n) => dayKey(new Date(n.date)) === TODAY).map((n) => n.kind);
    expect(today).toEqual(["dailyReminder", "streakDanger"]);
    // L'essai qui se termine passe avant tout le reste ce jour-là.
    const fifth = plan.filter((n) => dayKey(new Date(n.date)) === dayKey(new Date(at(5, 15)))).map((n) => n.kind);
    expect(fifth).toEqual(["trialEnding", "dailyReminder"]);
    expect(ofKind(plan, "heartsRefilled")).toHaveLength(0);
  });

  it("les notifications déjà parties aujourd'hui comptent dans le plafond", () => {
    const s = state({ streak: { count: 4, lastDay: YESTERDAY } });
    expect(planNotifications({ ...s, sentToday: 1 }).filter((n) => dayKey(new Date(n.date)) === TODAY).map((n) => n.kind)).toEqual([
      "streakDanger",
    ]);
    expect(planNotifications({ ...s, sentToday: 2 }).filter((n) => dayKey(new Date(n.date)) === TODAY)).toHaveLength(0);
  });

  it("aucune notification entre 22:00 et 8:00", () => {
    const plan = planNotifications(
      state({
        streak: { count: 2, lastDay: YESTERDAY },
        hearts: { count: 1, updatedAt: at(3, 7) }, // pleines à 23:00
        energyUntil: at(5, 1, 30), // alerte à 0:30
        trialEndsAt: at(9, 6),
      }),
    );
    expect(plan.length).toBeGreaterThan(0);
    for (const n of plan) expect(isQuietTime(n.date)).toBe(false);
  });

  it("heures calmes : après -> 8:00, avant échéance -> la veille à 21:30", () => {
    expect(shiftOutOfQuietHours(at(3, 23), "later")).toBe(at(4, 8));
    expect(shiftOutOfQuietHours(at(4, 3), "later")).toBe(at(4, 8));
    expect(shiftOutOfQuietHours(at(4, 0, 30), "earlier")).toBe(at(3, 21, 30));
    expect(shiftOutOfQuietHours(at(3, 22), "earlier")).toBe(at(3, 21, 30));
    expect(shiftOutOfQuietHours(at(3, 21, 59), "later")).toBe(at(3, 21, 59));
    expect(isQuietTime(at(3, 8))).toBe(false);
    expect(isQuietTime(at(3, 7, 59))).toBe(true);
  });

  it("identifiants uniques, dates futures, dans l'ordre, deep links skalzy://", () => {
    const plan = planNotifications(state({ streak: { count: 4, lastDay: YESTERDAY } }));
    expect(new Set(plan.map((n) => n.id)).size).toBe(plan.length);
    expect(plan.every((n) => n.date > NOW)).toBe(true);
    expect(plan.map((n) => n.date)).toEqual([...plan.map((n) => n.date)].sort((a, b) => a - b));
    expect(plan.every((n) => n.url.startsWith("skalzy://"))).toBe(true);
  });
});

describe("planification : rappel quotidien", () => {
  it("à l'heure choisie (19:00 par défaut), vers la leçon en cours", () => {
    const plan = ofKind(planNotifications(state()), "dailyReminder");
    expect(plan[0].date).toBe(at(3, 19));
    expect(plan[0].url).toBe("skalzy://lesson/m01-bienvenue/m01-l02");
    const custom = ofKind(planNotifications(state({ prefs: { ...DEFAULT_PREFS, reminderMinutes: 12 * 60 + 30 } })), "dailyReminder");
    expect(custom[0].date).toBe(at(3, 12, 30));
  });

  it("annulé aujourd'hui si l'objectif du jour est atteint, mais pas demain", () => {
    const plan = ofKind(planNotifications(state({ xpByDay: { [TODAY]: 25 } })), "dailyReminder");
    expect(plan.some((n) => dayKey(new Date(n.date)) === TODAY)).toBe(false);
    expect(plan[0].date).toBe(at(4, 19));
  });

  it("pas aujourd'hui si l'heure est passée", () => {
    const plan = ofKind(planNotifications(state({ now: at(3, 20) })), "dailyReminder");
    expect(plan[0].date).toBe(at(4, 19));
  });

  it("heure réglée : plage 8:00 – 21:30, pas de 30 min", () => {
    expect(clampReminderMinutes(19 * 60 + 10)).toBe(19 * 60);
    expect(clampReminderMinutes(23 * 60)).toBe(21 * 60 + 30);
    expect(clampReminderMinutes(6 * 60)).toBe(8 * 60);
    expect(formatMinutes(19 * 60)).toBe("19:00");
    expect(formatMinutes(8 * 60 + 30)).toBe("08:30");
  });
});

describe("planification : série en danger", () => {
  const streakPlan = (over: Partial<PlannerState>) => ofKind(planNotifications(state({ prefs: onlyPrefs("streakDanger"), ...over })), "streakDanger");

  it("à 21:00 si la série >= 1 et pas de leçon aujourd'hui", () => {
    const plan = streakPlan({ streak: { count: 5, lastDay: YESTERDAY } });
    expect(plan.map((n) => n.date)).toEqual([at(3, 21)]);
    expect(plan[0].title + plan[0].body).toContain("5 jours");
  });

  it("pas aujourd'hui si une leçon est déjà faite (seulement demain soir)", () => {
    expect(streakPlan({ streak: { count: 5, lastDay: TODAY } }).map((n) => n.date)).toEqual([at(4, 21)]);
  });

  it("rien sans série (0 ou déjà perdue)", () => {
    expect(streakPlan({ streak: { count: 0, lastDay: null } })).toHaveLength(0);
    expect(streakPlan({ streak: { count: 3, lastDay: dayKey(new Date(at(1, 12))) } })).toHaveLength(0);
  });

  it("rien après 21:00 le jour même", () => {
    expect(streakPlan({ now: at(3, 21, 30), streak: { count: 5, lastDay: YESTERDAY } })).toHaveLength(0);
  });
});

describe("planification : vies rechargées (recharge 4 h)", () => {
  const heartsPlan = (over: Partial<PlannerState>) => ofKind(planNotifications(state({ prefs: onlyPrefs("heartsRefilled"), ...over })), "heartsRefilled");

  it("quand les vies repassent à 5 : 2 vies -> 3 x 4 h plus tard", () => {
    expect(HEART_REGEN_MS).toBe(4 * HOUR);
    const plan = heartsPlan({ hearts: { count: 2, updatedAt: at(3, 9) } });
    expect(plan.map((n) => n.date)).toEqual([at(3, 21)]);
    expect(plan[0].url).toBe("skalzy://learn");
  });

  it("tient compte de la recharge déjà commencée", () => {
    // 0 vie à 6:00 : à 10:00 il y en a 1 (et la suivante à 14:00) -> 5 à 2:00 le lendemain -> 8:00 (heures calmes).
    const plan = heartsPlan({ hearts: { count: 0, updatedAt: at(3, 6) } });
    expect(heartsFullAt({ count: 0, updatedAt: at(3, 6) })).toBe(at(4, 2));
    expect(plan.map((n) => n.date)).toEqual([at(4, 8)]);
  });

  it("après la perte d'une vie à 5, pleine 4 h plus tard", () => {
    const hearts = loseHeart({ count: 5, updatedAt: at(3, 8) }, NOW);
    expect(heartsPlan({ hearts }).map((n) => n.date)).toEqual([NOW + 4 * HOUR]);
  });

  it("rien en Pro, pendant les vies illimitées, à 5 vies ou au-dessus (packs)", () => {
    const low = { count: 2, updatedAt: at(3, 9) };
    expect(heartsPlan({ hearts: low, isPro: true })).toHaveLength(0);
    expect(heartsPlan({ hearts: low, energyUntil: at(4, 12) })).toHaveLength(0);
    expect(heartsPlan({ hearts: { count: 5, updatedAt: NOW } })).toHaveLength(0);
    expect(heartsPlan({ hearts: { count: 17, updatedAt: NOW } })).toHaveLength(0);
  });

  it("les vies illimitées qui finissent avant la recharge n'empêche pas la notif", () => {
    expect(heartsPlan({ hearts: { count: 2, updatedAt: at(3, 9) }, energyUntil: at(3, 11) }).map((n) => n.date)).toEqual([at(3, 21)]);
  });
});

describe("planification : vies illimitées, récap, essai", () => {
  it("fin des vies illimitées 1 h avant, vers le paywall ; rien en Pro", () => {
    const plan = ofKind(planNotifications(state({ prefs: onlyPrefs("energyEnding"), energyUntil: at(4, 15) })), "energyEnding");
    expect(plan.map((n) => n.date)).toEqual([at(4, 14)]);
    expect(plan[0].url).toBe("skalzy://paywall");
    expect(planNotifications(state({ prefs: onlyPrefs("energyEnding"), energyUntil: at(4, 15), isPro: true }))).toHaveLength(0);
    // Moins d'une heure restante : trop tard.
    expect(planNotifications(state({ prefs: onlyPrefs("energyEnding"), energyUntil: NOW + 30 * 60_000 }))).toHaveLength(0);
  });

  it("récap le dimanche à 18:00 avec les XP de la semaine", () => {
    const xpByDay = { [dayKey(new Date(at(1, 12)))]: 15, [TODAY]: 20, "2026-11-29": 99 };
    expect(weekXp(xpByDay, new Date(at(6, 0)))).toBe(35);
    const plan = ofKind(planNotifications(state({ prefs: onlyPrefs("weeklyRecap"), xpByDay })), "weeklyRecap");
    expect(plan.map((n) => n.date)).toEqual([at(6, 18)]);
    expect(plan[0].body).toContain("35 XP");
    expect(plan[0].url).toBe("skalzy://profile");
  });

  it("récap sans XP : message d'encouragement, sans chiffre", () => {
    const [recap] = ofKind(planNotifications(state({ prefs: onlyPrefs("weeklyRecap") })), "weeklyRecap");
    expect(recap.body).not.toMatch(/\d+ XP/);
  });

  it("le dimanche, série en danger et récap passent avant le rappel", () => {
    const plan = planNotifications(state({ now: at(6, 9), streak: { count: 3, lastDay: dayKey(new Date(at(5, 12))) } }));
    const sunday = plan.filter((n) => dayKey(new Date(n.date)) === dayKey(new Date(at(6, 9)))).map((n) => n.kind);
    expect(sunday).toEqual(["weeklyRecap", "streakDanger"]);
  });

  it("fin d'essai 2 jours avant (si connue)", () => {
    const plan = ofKind(planNotifications(state({ prefs: onlyPrefs("trialEnding"), trialEndsAt: at(7, 15) })), "trialEnding");
    expect(plan.map((n) => n.date)).toEqual([at(5, 15)]);
    expect(planNotifications(state({ prefs: onlyPrefs("trialEnding"), trialEndsAt: null }))).toHaveLength(0);
    // Essai qui finit dans moins de 2 jours : trop tard.
    expect(planNotifications(state({ prefs: onlyPrefs("trialEnding"), trialEndsAt: NOW + DAY }))).toHaveLength(0);
  });
});

describe("messages : rotation", () => {
  it("plusieurs formulations par type", () => {
    for (const kind of NOTIFICATION_KINDS) expect(MESSAGES[kind].length).toBeGreaterThanOrEqual(2);
  });

  it("jamais deux fois de suite la même formulation", () => {
    for (let previous = 0; previous < 5; previous++) {
      for (let r = 0; r < 1; r += 0.05) {
        const index = pickMessageIndex(5, previous, () => r);
        expect(index).not.toBe(previous);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(5);
      }
    }
    expect(pickMessageIndex(1, 0, () => 0.5)).toBe(0);
    expect(pickMessageIndex(3, undefined, () => 0.99)).toBe(2);
  });

  it("dans un plan, deux rappels consécutifs diffèrent, en tenant compte du dernier montré", () => {
    let seed = 7;
    const random = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const reminders = ofKind(planNotifications(state({ random, lastMessage: { dailyReminder: 0 } })), "dailyReminder");
    expect(reminders.length).toBeGreaterThanOrEqual(6);
    expect(reminders[0].messageIndex).not.toBe(0);
    for (let i = 1; i < reminders.length; i++) expect(reminders[i].messageIndex).not.toBe(reminders[i - 1].messageIndex);
  });
});

describe("historique : plafond et rotation", () => {
  it("les notifications passées du dernier plan sont comptées comme parties", () => {
    const history = settleHistory(
      {
        lastPlan: [
          { kind: "heartsRefilled", date: at(3, 9), messageIndex: 2 },
          { kind: "dailyReminder", date: at(3, 19), messageIndex: 1 },
        ],
        sent: [{ kind: "dailyReminder", date: at(1, 9), messageIndex: 3 }],
        lastMessage: { dailyReminder: 3 },
      },
      NOW,
    );
    expect(history.sent.map((p) => p.kind)).toEqual(["heartsRefilled"]); // l'ancienne (> 2 jours) est oubliée
    expect(history.lastPlan).toHaveLength(1);
    expect(history.lastMessage).toEqual({ dailyReminder: 3, heartsRefilled: 2 });
    expect(sentTodayCount(history.sent, NOW)).toBe(1);
  });
});

describe("autorisation au bon moment", () => {
  const undetermined = { status: "undetermined" as const, declinedAt: null };

  it("jamais avant la 1re leçon terminée", () => {
    expect(shouldOfferPermission(undetermined, 0, NOW)).toBe(false);
    expect(shouldOfferPermission(undetermined, 1, NOW)).toBe(true);
  });

  it("après un refus, pas avant 7 jours", () => {
    expect(shouldOfferPermission({ status: "denied", declinedAt: NOW - 3 * DAY }, 4, NOW)).toBe(false);
    expect(shouldOfferPermission({ status: "undetermined", declinedAt: NOW - REASK_DELAY_MS + 1 }, 4, NOW)).toBe(false);
    expect(shouldOfferPermission({ status: "denied", declinedAt: NOW - REASK_DELAY_MS }, 4, NOW)).toBe(true);
  });

  it("jamais si c'est déjà accordé", () => {
    expect(shouldOfferPermission({ status: "granted", declinedAt: null }, 4, NOW)).toBe(false);
  });
});

describe("deep links", () => {
  it("aller-retour skalzy:// <-> chemin", () => {
    expect(toDeepLink("/lesson/m01-bienvenue/m01-l02")).toBe("skalzy://lesson/m01-bienvenue/m01-l02");
    expect(deepLinkToPath("skalzy://lesson/m01-bienvenue/m01-l02")).toBe("/lesson/m01-bienvenue/m01-l02");
    expect(deepLinkToPath("skalzy:///profile")).toBe("/profile");
    expect(deepLinkToPath("skalzy://paywall?from=notif")).toBe("/paywall");
    expect(deepLinkToPath("/module/m03-budget")).toBe("/module/m03-budget");
  });

  it("chemin inconnu ou invalide -> accueil", () => {
    expect(deepLinkToPath("skalzy://account/delete")).toBe("/learn");
    expect(deepLinkToPath(undefined)).toBe("/learn");
    expect(deepLinkToPath(42)).toBe("/learn");
    expect(deepLinkToPath("https://evil.example/learn")).toBe("/learn");
  });

  it("leçon en cours si le module est ouvert, sinon l'écran module", () => {
    const first = MODULES[0];
    const progress = { completedLessons: { [first.lessons[0].id]: {} }, passedQuizzes: {}, startedModules: [first.id], lastModuleId: first.id };
    expect(continuePath(MODULES, progress, false)).toBe(`/lesson/${first.id}/${first.lessons[1].id}`);
    expect(continuePath(MODULES, { completedLessons: {}, passedQuizzes: {}, startedModules: [] }, false)).toBe(`/module/${first.id}`);
    expect(continuePath(MODULES, { completedLessons: {}, passedQuizzes: {}, startedModules: [] }, true)).toBe(
      `/lesson/${first.id}/${first.lessons[0].id}`,
    );
  });
});

describe("centre d'alertes", () => {
  const alert = (id: string, at: number) => ({ id, kind: "badge" as const, title: id, body: "", at });

  it("ajoute sans doublon, plus récentes d'abord, compte les non lues", () => {
    let log = addAlerts({ alerts: [], knownIds: [] }, [alert("a", 1), alert("b", 3)]);
    log = addAlerts(log, [alert("a", 1), alert("c", 2)]);
    expect(log.alerts.map((a) => a.id)).toEqual(["b", "c", "a"]);
    expect(unreadCount(log.alerts)).toBe(3);
    const read = markAllRead(log.alerts);
    expect(unreadCount(read)).toBe(0);
    // Une alerte déjà vue ne revient pas, même retirée du journal.
    expect(addAlerts({ alerts: [], knownIds: log.knownIds }, [alert("b", 3)]).alerts).toHaveLength(0);
    expect(badgeLabel(4)).toBe("4");
    expect(badgeLabel(12)).toBe("9+");
  });

  it("vies rechargées au bon moment (version gratuite seulement)", () => {
    const hearts = { count: 3, updatedAt: at(3, 2) }; // pleines à 10:00
    expect(timeAlerts({ hearts, energyUntil: null, isPro: false }, at(3, 9, 59))).toHaveLength(0);
    const [refill] = timeAlerts({ hearts, energyUntil: null, isPro: false }, at(3, 11));
    expect(refill.kind).toBe("heartsRefilled");
    expect(refill.at).toBe(at(3, 10));
    expect(timeAlerts({ hearts, energyUntil: null, isPro: true }, at(3, 11))).toHaveLength(0);
    expect(timeAlerts({ hearts, energyUntil: at(3, 12), isPro: false }, at(3, 11))).toHaveLength(0);
  });

  it("vies illimitées terminées", () => {
    const [ended] = timeAlerts({ hearts: { count: 5, updatedAt: NOW }, energyUntil: at(3, 9), isPro: false }, NOW);
    expect(ended).toMatchObject({ kind: "energyEnded", at: at(3, 9), id: `energy-${at(3, 9)}` });
    expect(timeAlerts({ hearts: { count: 5, updatedAt: NOW }, energyUntil: at(3, 11), isPro: false }, NOW)).toHaveLength(0);
  });

  it("badge gagné (récent seulement) et parrainage", () => {
    const badgeOf = () => ({ name: "Budget malin", moduleTitle: "Budget" });
    const recent = { passedAt: new Date(NOW - HOUR).toISOString() };
    const old = { passedAt: new Date(NOW - 3 * DAY).toISOString() };
    const badges = badgeAlerts({}, { m03: recent, m04: old }, badgeOf, NOW);
    expect(badges.map((b) => b.id)).toEqual(["badge-m03"]);
    expect(badges[0].title).toContain("Budget malin");

    const referral = referralAlerts({ creditedReferrals: 1, redeemedCode: null }, { creditedReferrals: 3, redeemedCode: "PUFFY1" }, NOW);
    expect(referral.map((a) => a.kind)).toEqual(["referral", "proDays"]);
    expect(referral[0].body).toContain("+2 jours");
    expect(referralAlerts({ creditedReferrals: 3, redeemedCode: null }, { creditedReferrals: 0, redeemedCode: null }, NOW)).toEqual([]);
  });

  it("dates relatives", () => {
    expect(formatRelative(NOW - 10_000, NOW)).toBe("à l'instant");
    expect(formatRelative(NOW - 5 * 60_000, NOW)).toBe("il y a 5 min");
    expect(formatRelative(NOW - 3 * HOUR, NOW)).toBe("il y a 3 h");
    expect(formatRelative(NOW - DAY - HOUR, NOW)).toBe("hier");
    expect(formatRelative(NOW - 4 * DAY, NOW)).toBe("il y a 4 j");
  });
});

describe("fin d'essai (RevenueCat)", () => {
  const info = (periodType: string) =>
    ({
      entitlements: {
        active: {
          skalzy_pro: { isActive: true, productIdentifier: "app.skalzy.ios.pro.yearly", expirationDateMillis: NOW + 7 * DAY, periodType },
        },
      },
    }) as unknown as Parameters<typeof toCustomerInfo>[0];

  it("connue pendant la période d'essai, absente sinon", () => {
    expect(toCustomerInfo(info("TRIAL")).trialEndsAt).toBe(NOW + 7 * DAY);
    expect(toCustomerInfo(info("NORMAL")).trialEndsAt).toBeUndefined();
  });
});

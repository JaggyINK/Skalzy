import { MODULES } from "../lib/content";
import { FREE_MODULE_LIMIT, moduleAccess } from "../lib/freemium";
import { modulePath } from "../lib/progression";
import {
  checkRedeem,
  codeFromLink,
  extendProUntil,
  generateReferralCode,
  isWellFormedCode,
  newlyCreditedDays,
  REFEREE_BONUS_DAYS,
  shareMessage,
} from "../lib/referral";
import { normalizeText, searchModules } from "../lib/search";
import { SEARCH_INDEX } from "../lib/searchIndex";
import { createMockReferralService } from "../services/referrals";

const DAY = 24 * 60 * 60 * 1000;

describe("freemium : 3 modules au choix", () => {
  it("ouvre 3 modules puis affiche le paywall, sauf pour les modules déjà démarrés ou en Pro", () => {
    expect(FREE_MODULE_LIMIT).toBe(3);
    const started = ["m05", "m19", "m01"];
    expect(moduleAccess("m19", started, false)).toBe("open");
    expect(moduleAccess("m02", started.slice(0, 2), false)).toBe("free_slot");
    expect(moduleAccess("m02", started, false)).toBe("paywall");
    expect(moduleAccess("m02", started, true)).toBe("open");
  });
});

describe("recherche", () => {
  it("ignore accents et casse", () => {
    expect(normalizeText("Créer une BOUTIQUE")).toBe("creer une boutique");
    const a = searchModules(SEARCH_INDEX, "creer site").map((r) => r.module.id);
    const b = searchModules(SEARCH_INDEX, "CRÉER SITE").map((r) => r.module.id);
    expect(a).toEqual(b);
    expect(a[0]).toBe("m10-site-no-code");
  });
  it("trouve par thème et par titre de leçon", () => {
    expect(searchModules(SEARCH_INDEX, "tiktok").some((r) => r.module.id === "m19-tiktok")).toBe(true);
    expect(searchModules(SEARCH_INDEX, "micro-entreprise").length).toBeGreaterThan(0);
    expect(searchModules(SEARCH_INDEX, "zzzzqx")).toEqual([]);
  });
});

describe("parrainage", () => {
  it("1 filleul = 1 jour Pro, cumulable, à partir de maintenant ou de la fin actuelle", () => {
    const now = 1_000_000;
    expect(newlyCreditedDays(3, 1)).toBe(2);
    expect(extendProUntil(null, 2, now)).toBe(now + 2 * DAY);
    expect(extendProUntil(now + DAY, 1, now)).toBe(now + 2 * DAY);
    expect(extendProUntil(now - DAY, 1, now)).toBe(now + DAY);
  });
  it("codes : format, lien, message", () => {
    const code = generateReferralCode();
    expect(isWellFormedCode(code)).toBe(true);
    expect(codeFromLink(`https://skalzy.app/r/${code.toLowerCase()}`)).toBe(code);
    expect(codeFromLink("https://skalzy.app/r/??")).toBeNull();
    expect(shareMessage(code)).toContain(`skalzy.app/r/${code}`);
    expect(shareMessage(code)).toContain(`${REFEREE_BONUS_DAYS} jours de Pro`);
  });
  it("le filleul : jamais son propre code, une seule fois par compte", async () => {
    expect(checkRedeem("abc", "K7PQ2M", false)).toBe("malformed");
    expect(checkRedeem("k7pq2m", "K7PQ2M", false)).toBe("own_code");
    expect(checkRedeem("ZZZZ22", "K7PQ2M", true)).toBe("already_redeemed");

    const service = createMockReferralService({ knownCodes: (c) => c !== "NXPE22" });
    expect(await service.redeem({ code: "K7PQ2M", ownCode: "K7PQ2M", alreadyRedeemed: false })).toEqual({
      ok: false,
      error: "own_code",
    });
    expect(await service.redeem({ code: "NXPE22", ownCode: "MYCODE", alreadyRedeemed: false })).toEqual({
      ok: false,
      error: "unknown_code",
    });
    expect(await service.redeem({ code: "abcd23", ownCode: "MYCODE", alreadyRedeemed: false })).toEqual({
      ok: true,
      code: "ABCD23",
      bonusDays: 3,
    });
    // Même compte, même si le client « oublie » qu'il a déjà utilisé un code.
    expect(await service.redeem({ code: "WXYZ23", ownCode: "MYCODE", alreadyRedeemed: false })).toEqual({
      ok: false,
      error: "already_redeemed",
    });
  });
});

describe("chemin d'un module", () => {
  it("place chaque jeu après sa leçon et finit par le quiz", () => {
    for (const m of MODULES) {
      const path = modulePath(m);
      expect(path.at(-1)?.kind).toBe("quiz");
      expect(path.filter((n) => n.kind === "lesson")).toHaveLength(m.lessons.length);
      for (const node of path) {
        if (node.kind !== "game") continue;
        const before = path.slice(0, path.indexOf(node)).filter((n) => n.kind === "lesson").length;
        expect(before).toBe(node.game.afterLesson);
      }
    }
  });
  it("tolère un module sans jeux", () => {
    const m = { ...MODULES[0], games: undefined };
    expect(modulePath(m).filter((n) => n.kind === "game")).toHaveLength(0);
  });
});

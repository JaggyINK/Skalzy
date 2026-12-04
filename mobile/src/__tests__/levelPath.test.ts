// Parcours recommandé selon le niveau (src/lib/levelPath.ts) : ordre, facultatifs, ids réels du programme.
import curriculum from "../content/curriculum.json";
import {
  estimatedMinutes,
  formatDuration,
  groupByParcours,
  isLevel,
  type Level,
  LEVEL_RULE_IDS,
  levelPath,
  LEVELS,
  moduleCardState,
  type PathModule,
  recommendedNext,
} from "../lib/levelPath";
import type { ParcoursId } from "../types/content";

const MODULES = curriculum.modules as PathModule[];
const PROGRAM = MODULES.slice()
  .sort((a, b) => a.order - b.order)
  .map((m) => m.id);
const PARCOURS_ORDER = curriculum.parcours
  .slice()
  .sort((a, b) => a.order - b.order)
  .map((p) => p.id as ParcoursId);
const parcoursOf = (id: string) => MODULES.find((m) => m.id === id)?.parcours;

const ids = (level: Level) => levelPath(level, MODULES).map((e) => e.moduleId);
const recommended = (level: Level) => levelPath(level, MODULES).filter((e) => !e.optional).map((e) => e.moduleId);
const optional = (level: Level) => levelPath(level, MODULES).filter((e) => e.optional).map((e) => e.moduleId);

describe("levelPath : règles par niveau", () => {
  it("les règles ne citent que des ids qui existent dans curriculum.json", () => {
    const known = new Set(PROGRAM);
    expect(LEVEL_RULE_IDS.filter((id) => !known.has(id))).toEqual([]);
    expect(PROGRAM).toHaveLength(26);
  });

  it.each(LEVELS.map((l) => l.id))("%s : chaque module apparaît exactement une fois", (level) => {
    expect(ids(level).slice().sort()).toEqual(PROGRAM.slice().sort());
  });

  it("debutant : tout le programme dans l'ordre, rien de facultatif", () => {
    const path = levelPath("debutant", MODULES);
    expect(path.map((e) => e.moduleId)).toEqual(PROGRAM);
    expect(path.every((e) => !e.optional)).toBe(true);
    expect(path.map((e) => e.rank)).toEqual(PROGRAM.map((_, i) => i + 1));
  });

  it("bases : ordre du programme, les tout premiers fondamentaux sont facultatifs", () => {
    expect(ids("bases")).toEqual(PROGRAM);
    expect(optional("bases")).toEqual(["m01-bienvenue", "m02-prerequis"]);
    const path = levelPath("bases", MODULES);
    expect(path[0].rank).toBeNull();
    expect(path.find((e) => e.moduleId === "m03-budget")?.rank).toBe(1);
  });

  it("boutique : commence par le marketing, la pub, les plateformes et l'IA ; création et bases facultatives", () => {
    const rec = recommended("boutique");
    expect(rec[0]).toBe("m15-bases-marketing");
    expect(rec.slice(0, 12).map(parcoursOf)).toEqual([...Array(8).fill("vendre"), ...Array(4).fill("ia")]);
    expect(rec).toContain("m20-meta-ads");
    expect(rec).toContain("m19-tiktok");
    // Création (Démarrer, Trouver, Construire sauf la gestion quotidienne) : facultatif.
    const opt = optional("boutique");
    for (const id of ["m01-bienvenue", "m05-choisir-sa-niche", "m09-sourcing", "m10-site-no-code", "m13-paiements"]) {
      expect(opt).toContain(id);
    }
    expect(opt.every((id) => ["demarrer", "trouver", "construire"].includes(parcoursOf(id) ?? ""))).toBe(true);
    // Les recommandés d'abord, puis les facultatifs dans l'ordre du programme.
    expect(ids("boutique")).toEqual([...rec, ...PROGRAM.filter((id) => opt.includes(id))]);
  });

  it("avance : pub payante (Meta, TikTok), puis IA, agents et automatisation ; le reste est facultatif", () => {
    expect(recommended("avance")).toEqual([
      "m20-meta-ads",
      "m19-tiktok",
      "m24-contenu-anime-ugc-ia",
      "m23-outils-ia",
      "m25-agents-ia",
      "m26-automatisation",
    ]);
    expect(optional("avance")).toHaveLength(20);
    expect(optional("avance")).toContain("m18-marketing-ads");
  });

  it("isLevel reconnaît les 4 niveaux et rien d'autre", () => {
    expect(LEVELS.map((l) => l.id)).toEqual(["debutant", "bases", "boutique", "avance"]);
    expect(LEVELS.every((l) => isLevel(l.id))).toBe(true);
    expect(isLevel("expert")).toBe(false);
    expect(isLevel(undefined)).toBe(false);
  });
});

describe("levelPath : regroupement et progression", () => {
  it("regroupe par grande étape, dans l'ordre du parcours recommandé, les étapes facultatives à la fin", () => {
    expect(groupByParcours(levelPath("debutant", MODULES), PARCOURS_ORDER).map((g) => g.parcours)).toEqual(PARCOURS_ORDER);
    const boutique = groupByParcours(levelPath("boutique", MODULES), PARCOURS_ORDER);
    expect(boutique.map((g) => g.parcours)).toEqual(["vendre", "ia", "construire", "demarrer", "trouver"]);
    expect(boutique.flatMap((g) => g.entries)).toHaveLength(26);
    // Dans « Construire », m14 (recommandé) passe devant les modules de création facultatifs.
    expect(boutique[2].entries[0].moduleId).toBe("m14-gestion-boutique");
    const avance = groupByParcours(levelPath("avance", MODULES), PARCOURS_ORDER);
    expect(avance.map((g) => g.parcours)).toEqual(["vendre", "ia", "demarrer", "trouver", "construire"]);
    expect(avance[0].entries.slice(0, 2).map((e) => e.moduleId)).toEqual(["m20-meta-ads", "m19-tiktok"]);
  });

  it("recommendedNext : le premier recommandé pas fini dans l'ordre du niveau, sinon un facultatif", () => {
    const path = levelPath("boutique", MODULES);
    const none = () => ({ done: false, started: false });
    expect(recommendedNext(path, none)).toBe("m15-bases-marketing");
    // Un module commencé ailleurs (TikTok depuis Explorer) ne remplace pas la recommandation du niveau.
    const tiktokStarted = (id: string) => ({ done: false, started: id === "m19-tiktok" });
    expect(recommendedNext(path, tiktokStarted)).toBe("m15-bases-marketing");
    expect(recommendedNext(levelPath("debutant", MODULES), tiktokStarted)).toBe("m01-bienvenue");
    // Chaque niveau propose un module différent au départ.
    const firsts = (["debutant", "bases", "boutique", "avance"] as const).map((l) => recommendedNext(levelPath(l, MODULES), none));
    expect(new Set(firsts).size).toBe(4);
    // Un facultatif commencé ne prend pas la place d'un recommandé.
    expect(recommendedNext(path, (id) => ({ done: false, started: id === "m01-bienvenue" }))).toBe("m15-bases-marketing");
    const recIds = new Set(recommended("boutique"));
    expect(recommendedNext(path, (id) => ({ done: recIds.has(id), started: false }))).toBe("m01-bienvenue");
    expect(recommendedNext(path, () => ({ done: true, started: false }))).toBeNull();
  });

  it("moduleCardState : terminé > verrouillé > en cours > recommandé maintenant > facultatif", () => {
    const [first] = levelPath("bases", MODULES);
    const entry = { ...first };
    const idle = { done: false, started: false };
    expect(moduleCardState(entry, { done: true, started: false }, { locked: true, recommendedId: null })).toBe("done");
    expect(moduleCardState(entry, { done: false, started: true }, { locked: true, recommendedId: null })).toBe("locked");
    expect(moduleCardState(entry, { done: false, started: true }, { locked: false, recommendedId: null })).toBe("inProgress");
    expect(moduleCardState(entry, idle, { locked: false, recommendedId: entry.moduleId })).toBe("now");
    expect(moduleCardState(entry, idle, { locked: false, recommendedId: null })).toBe("optional");
    expect(moduleCardState({ ...entry, optional: false }, idle, { locked: false, recommendedId: null })).toBe("todo");
  });

  it("durée estimée : 4 min par leçon, arrondie aux 5 min", () => {
    expect(estimatedMinutes(6)).toBe(25);
    expect(estimatedMinutes(9)).toBe(35);
    expect(estimatedMinutes(10)).toBe(40);
    expect(estimatedMinutes(0)).toBe(5);
    expect(formatDuration(35)).toBe("≈ 35 min");
    expect(formatDuration(60)).toBe("≈ 1 h");
    expect(formatDuration(70)).toBe("≈ 1 h 10");
  });
});

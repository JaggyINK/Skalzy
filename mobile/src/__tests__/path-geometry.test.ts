import {
  NODE_BLOCK_WIDTH,
  pathDots,
  sampleSCurve,
  seeded,
  stepOfLesson,
  withAlpha,
  zigzagAmplitude,
  zigzagOffset,
} from "../features/module/pathGeometry";

describe("géométrie du chemin de module", () => {
  it("garde le bloc d'un nœud dans la largeur, de l'iPhone SE au Pro Max", () => {
    for (const width of [288, 361, 398]) {
      const amp = zigzagAmplitude(width);
      expect(amp + NODE_BLOCK_WIDTH / 2).toBeLessThanOrEqual(width / 2);
    }
    expect(zigzagOffset(0, 80)).toBe(0);
    expect(zigzagOffset(2, 80)).toBe(80);
    expect(zigzagOffset(6, 80)).toBe(-80);
  });

  it("échantillonne une Bézier à pas à peu près constant, sans dépasser les extrémités", () => {
    const from = { x: 0, y: 0 };
    const to = { x: 60, y: 80 };
    const pts = sampleSCurve(from, to, 12);
    expect(pts.length).toBeGreaterThan(4);
    const gaps = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
    const min = Math.min(...gaps);
    const max = Math.max(...gaps);
    expect(max - min).toBeLessThan(2.5);
    for (const p of pts) {
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(80);
    }
    expect(sampleSCurve(to, from, 12)).toEqual([]);
  });

  it("relie chaque paire de nœuds par un tronçon", () => {
    const rows = [
      { top: 0, bottom: 120, offsetX: 0 },
      { top: 180, bottom: 300, offsetX: 50 },
      { top: 360, bottom: 480, offsetX: -50 },
    ];
    const dots = pathDots(rows, 150, 12);
    expect(new Set(dots.map((d) => d.segment))).toEqual(new Set([0, 1]));
    for (const d of dots) {
      expect(d.t).toBeGreaterThan(0);
      expect(d.t).toBeLessThan(1);
    }
  });

  it("regroupe les leçons par étapes et produit des couleurs et un hasard stables", () => {
    expect([0, 1, 2, 3, 7].map((i) => stepOfLesson(i))).toEqual([1, 1, 1, 2, 3]);
    expect(withAlpha("#2BD48A", 0.5)).toBe("rgba(43,212,138,0.5)");
    const a = seeded(7);
    const b = seeded(7);
    expect([a(), a()]).toEqual([b(), b()]);
  });
});

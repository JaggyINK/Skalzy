/**
 * Géométrie du chemin d'un module : zigzag des nœuds, tracé en pointillés
 * le long de courbes de Bézier cubiques, regroupement des leçons en étapes.
 * Fonctions pures (sans React Native), testées dans __tests__/path-geometry.test.ts.
 */

export interface Point {
  x: number;
  y: number;
}

/** Dot du tracé : position du centre, tronçon d'origine et abscisse curviligne normalisée sur le tronçon. */
export interface PathDot extends Point {
  segment: number;
  /** Position le long du tronçon, de 0 (départ) à 1 (arrivée). */
  t: number;
}

/** Ligne mesurée d'un nœud : haut et bas de la ligne (bulle et titre compris), décalage horizontal du nœud. */
export interface RowBox {
  top: number;
  bottom: number;
  offsetX: number;
}

/** Profil du zigzag, en fraction de l'amplitude. */
const ZIGZAG_PROFILE = [0, 0.66, 1, 0.66, 0, -0.66, -1, -0.66] as const;

/** Largeur du bloc d'un nœud (titre compris), voir PathNodeView. */
export const NODE_BLOCK_WIDTH = 184;
const MAX_AMPLITUDE = 84;
const MIN_AMPLITUDE = 24;

/** Amplitude du zigzag pour que le bloc du nœud (170 pt) tienne dans la largeur disponible. */
export function zigzagAmplitude(width: number): number {
  const room = (width - NODE_BLOCK_WIDTH) / 2;
  return Math.max(MIN_AMPLITUDE, Math.min(MAX_AMPLITUDE, room));
}

export function zigzagOffset(index: number, amplitude: number): number {
  return Math.round(ZIGZAG_PROFILE[index % ZIGZAG_PROFILE.length] * amplitude);
}

function cubic(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

/**
 * Points régulièrement espacés (≈ `spacing`) le long d'une Bézier cubique en S
 * reliant `from` (en haut) à `to` (en bas) avec des tangentes verticales.
 * Les extrémités elles-mêmes sont exclues (marge d'un demi-pas).
 */
export function sampleSCurve(from: Point, to: Point, spacing: number): Point[] {
  const dy = to.y - from.y;
  if (dy <= 0 || spacing <= 0) return [];
  const p1 = { x: from.x, y: from.y + dy * 0.55 };
  const p2 = { x: to.x, y: to.y - dy * 0.55 };
  // Table de longueurs d'arc pour un espacement constant.
  const STEPS = 64;
  const table: { t: number; len: number; p: Point }[] = [{ t: 0, len: 0, p: from }];
  let total = 0;
  let prev = from;
  for (let i = 1; i <= STEPS; i++) {
    const t = i / STEPS;
    const p = cubic(from, p1, p2, to, t);
    total += Math.hypot(p.x - prev.x, p.y - prev.y);
    table.push({ t, len: total, p });
    prev = p;
  }
  const count = Math.floor(total / spacing);
  if (count < 1) return [];
  const step = total / (count + 1);
  const points: Point[] = [];
  let j = 1;
  for (let k = 1; k <= count; k++) {
    const target = k * step;
    while (j < table.length - 1 && table[j].len < target) j++;
    const a = table[j - 1];
    const b = table[j];
    const f = b.len === a.len ? 0 : (target - a.len) / (b.len - a.len);
    points.push({ x: a.p.x + (b.p.x - a.p.x) * f, y: a.p.y + (b.p.y - a.p.y) * f });
  }
  return points;
}

/**
 * Pointillés du chemin complet : un tronçon par paire de nœuds successifs,
 * du bas de la ligne i (sous le titre) au haut de la ligne i + 1.
 */
export function pathDots(rows: readonly RowBox[], centerX: number, spacing: number, gapMargin = 6): PathDot[] {
  const dots: PathDot[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i];
    const b = rows[i + 1];
    const from = { x: centerX + a.offsetX, y: a.bottom + gapMargin };
    const to = { x: centerX + b.offsetX, y: b.top - gapMargin };
    const points = sampleSCurve(from, to, spacing);
    points.forEach((p, k) => dots.push({ ...p, segment: i, t: (k + 1) / (points.length + 1) }));
  }
  return dots;
}

/** Nombre de leçons par étape (séparateurs de section). */
export const LESSONS_PER_STEP = 3;

/** Numéro d'étape (à partir de 1) d'une leçon d'index `lessonIndex`. */
export function stepOfLesson(lessonIndex: number, perStep = LESSONS_PER_STEP): number {
  return Math.floor(lessonIndex / perStep) + 1;
}

/** Couleur hexadécimale (#RRGGBB) avec une opacité, au format rgba(). */
export function withAlpha(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Générateur pseudo-aléatoire déterministe (mulberry32) : décor stable d'un rendu à l'autre. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

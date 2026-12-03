#!/usr/bin/env node
/**
 * Synthétise les sons de l'app (aucun téléchargement) dans assets/sounds/.
 * WAV PCM 16 bits, mono, 44,1 kHz ; chaque son < 1 s et < 60 ko (≈ 0,68 s maximum à ce format).
 *
 * Timbre : sinus + harmoniques douces qui s'éteignent plus vite (son de « clochette » feutrée),
 * enveloppe ADSR par note, petits arpèges. Pas de bruit ni d'ondes carrées : rien d'agressif.
 *
 * Usage : node scripts/generate-sounds.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RATE = 44100;
const MAX_BYTES = 60_000;
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "sounds");

/** Fréquence d'une note (A4 = 440 Hz). */
const NOTE_INDEX = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
function hz(name) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) throw new Error(`Note invalide : ${name}`);
  const semis = NOTE_INDEX[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (semis / 12);
}

/** Enveloppe ADSR (secondes) ; `hold` = durée avant le relâchement. */
function adsr(t, { attack, decay, sustain, hold, release }) {
  if (t < 0) return 0;
  if (t < attack) return t / attack;
  if (t < attack + decay) return 1 - (1 - sustain) * ((t - attack) / decay);
  if (t < hold) return sustain;
  const r = (t - hold) / release;
  return r >= 1 ? 0 : sustain * (1 - r) ** 2;
}

/**
 * Une note « clochette douce » : fondamentale + harmoniques 2 et 3 amorties plus vite,
 * léger vibrato pour la chaleur.
 */
function note(buffer, { freq, start, length, gain = 1, env, harmonics = [0.28, 0.08], vibrato = 0 }) {
  const from = Math.floor(start * RATE);
  const to = Math.min(buffer.length, Math.floor((start + length) * RATE));
  for (let i = from; i < to; i++) {
    const t = (i - from) / RATE;
    const e = adsr(t, env);
    if (e === 0) continue;
    const f = freq * (1 + vibrato * Math.sin(2 * Math.PI * 5.5 * t));
    let s = Math.sin(2 * Math.PI * f * t);
    harmonics.forEach((amp, k) => {
      const n = k + 2;
      s += amp * Math.exp(-t * 6 * n) * Math.sin(2 * Math.PI * f * n * t);
    });
    buffer[i] += s * e * gain;
  }
}

/** Normalise au pic voulu (en dBFS), avec fondu d'entrée / sortie de 3 ms contre les clics. */
function finish(buffer, peakDb = -4) {
  const fade = Math.floor(0.003 * RATE);
  for (let i = 0; i < fade; i++) {
    buffer[i] *= i / fade;
    buffer[buffer.length - 1 - i] *= i / fade;
  }
  const peak = buffer.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  const target = 10 ** (peakDb / 20);
  return buffer.map((v) => (v / peak) * target);
}

function toWav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // taille du bloc fmt
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28); // octets par seconde
  header.writeUInt16LE(2, 32); // octets par échantillon
  header.writeUInt16LE(16, 34); // bits
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const pluck = (hold, release = 0.18) => ({ attack: 0.006, decay: 0.08, sustain: 0.55, hold, release });

/** Recettes : durée totale (s) + notes. */
const SOUNDS = {
  // Deux notes montantes, claires et courtes : « c'est juste ».
  correct: {
    duration: 0.42,
    peakDb: -5,
    build: (b) => {
      note(b, { freq: hz("E5"), start: 0, length: 0.2, env: pluck(0.07, 0.12) });
      note(b, { freq: hz("A5"), start: 0.085, length: 0.33, env: pluck(0.1, 0.22) });
    },
  },
  // Deux notes graves descendantes, rondes (presque pas d'harmoniques) : on dédramatise.
  wrong: {
    duration: 0.42,
    peakDb: -7,
    build: (b) => {
      const soft = { attack: 0.015, decay: 0.1, sustain: 0.5, hold: 0.12, release: 0.2 };
      note(b, { freq: hz("A3"), start: 0, length: 0.3, env: soft, harmonics: [0.12], vibrato: 0.004 });
      note(b, { freq: hz("F3"), start: 0.12, length: 0.3, env: soft, harmonics: [0.12], vibrato: 0.004 });
    },
  },
  // Arpège majeur qui monte jusqu'à l'octave, la dernière note tient.
  lessonComplete: {
    duration: 0.66,
    peakDb: -4,
    build: (b) => {
      ["C5", "E5", "G5"].forEach((n, i) => note(b, { freq: hz(n), start: i * 0.08, length: 0.25, env: pluck(0.06, 0.15), gain: 0.8 }));
      note(b, { freq: hz("C6"), start: 0.24, length: 0.42, env: pluck(0.16, 0.24), vibrato: 0.003 });
      note(b, { freq: hz("G5"), start: 0.24, length: 0.42, env: pluck(0.16, 0.24), gain: 0.35 });
    },
  },
  // Scintillement aigu : trois petites clochettes rapides.
  gems: {
    duration: 0.45,
    peakDb: -7,
    build: (b) => {
      ["E6", "B6", "E7"].forEach((n, i) =>
        note(b, { freq: hz(n), start: i * 0.06, length: 0.3, env: pluck(0.02, 0.24), harmonics: [0.15], gain: 1 - i * 0.2 }),
      );
    },
  },
  // Ouverture du coffre : glissando d'arpège puis accord brillant.
  chest: {
    duration: 0.66,
    peakDb: -4,
    build: (b) => {
      ["G4", "C5", "E5", "G5"].forEach((n, i) => note(b, { freq: hz(n), start: i * 0.05, length: 0.2, env: pluck(0.04, 0.12), gain: 0.7 }));
      ["C6", "E6", "G6"].forEach((n, i) =>
        note(b, { freq: hz(n), start: 0.22 + i * 0.012, length: 0.44, env: pluck(0.12, 0.28), harmonics: [0.12], gain: 0.55 }),
      );
    },
  },
  // Petite fanfare : deux notes répétées puis l'accord en haut.
  trophy: {
    duration: 0.66,
    peakDb: -4,
    build: (b) => {
      note(b, { freq: hz("G5"), start: 0, length: 0.14, env: pluck(0.05, 0.08), gain: 0.8 });
      note(b, { freq: hz("G5"), start: 0.11, length: 0.14, env: pluck(0.05, 0.08), gain: 0.8 });
      ["C6", "E6", "G6"].forEach((n, i) =>
        note(b, { freq: hz(n), start: 0.22, length: 0.44, env: pluck(0.18, 0.25), harmonics: [0.2, 0.05], gain: [1, 0.6, 0.45][i], vibrato: 0.004 }),
      );
    },
  },
  // Tap léger : un « tic » feutré de 50 ms.
  tap: {
    duration: 0.05,
    peakDb: -12,
    build: (b) => {
      note(b, { freq: 1320, start: 0, length: 0.05, env: { attack: 0.002, decay: 0.03, sustain: 0, hold: 0.032, release: 0.01 }, harmonics: [0.1] });
    },
  },
};

mkdirSync(OUT_DIR, { recursive: true });
for (const [name, recipe] of Object.entries(SOUNDS)) {
  if (recipe.duration >= 1) throw new Error(`${name} : plus d'une seconde`);
  const buffer = new Float64Array(Math.ceil(recipe.duration * RATE));
  recipe.build(buffer);
  const wav = toWav(finish(buffer, recipe.peakDb));
  if (wav.length >= MAX_BYTES) throw new Error(`${name} : ${wav.length} octets (max ${MAX_BYTES})`);
  writeFileSync(join(OUT_DIR, `${name}.wav`), wav);
  console.log(`${name}.wav  ${recipe.duration.toFixed(2)} s  ${(wav.length / 1000).toFixed(1)} ko`);
}

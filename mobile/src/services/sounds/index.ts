import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";

import { useSettings } from "../../store/settingsStore";

/** Sons synthétisés par scripts/generate-sounds.mjs. */
const SOURCES = {
  correct: require("../../../assets/sounds/correct.wav"),
  wrong: require("../../../assets/sounds/wrong.wav"),
  lessonComplete: require("../../../assets/sounds/lessonComplete.wav"),
  gems: require("../../../assets/sounds/gems.wav"),
  chest: require("../../../assets/sounds/chest.wav"),
  trophy: require("../../../assets/sounds/trophy.wav"),
  tap: require("../../../assets/sounds/tap.wav"),
} as const satisfies Record<string, number>;

export type SoundId = keyof typeof SOURCES;
export const SOUND_IDS = Object.keys(SOURCES) as SoundId[];

/** Volume relatif : les sons fréquents restent discrets. */
const VOLUMES: Record<SoundId, number> = {
  correct: 0.7,
  wrong: 0.6,
  lessonComplete: 0.8,
  gems: 0.6,
  chest: 0.8,
  trophy: 0.8,
  tap: 0.35,
};

const players = new Map<SoundId, AudioPlayer>();
let audioMode: Promise<void> | null = null;

/**
 * Session audio iOS « ambiante » : muette quand l'interrupteur silencieux est activé
 * (`playsInSilentMode: false`) et mélangée à la musique de l'utilisateur au lieu de la couper.
 */
function ensureAudioMode(): Promise<void> {
  audioMode ??= setAudioModeAsync({
    playsInSilentMode: false,
    interruptionMode: "mixWithOthers",
    shouldPlayInBackground: false,
    allowsRecording: false,
  }).catch(() => undefined);
  return audioMode;
}

function playerFor(id: SoundId): AudioPlayer {
  let player = players.get(id);
  if (!player) {
    player = createAudioPlayer(SOURCES[id]);
    player.volume = VOLUMES[id];
    players.set(id, player);
  }
  return player;
}

export const areSoundsEnabled = () => useSettings.getState().soundsEnabled;

/** Joue un son court (sans effet si les sons sont coupés dans le profil). Ne lève jamais. */
export function playSound(id: SoundId): void {
  if (!areSoundsEnabled()) return;
  try {
    void ensureAudioMode();
    const player = playerFor(id);
    void player.seekTo(0).catch(() => undefined);
    player.play();
  } catch {
    // Un son raté ne doit jamais casser l'interface.
  }
}

/** Prépare les lecteurs pour une première lecture sans latence ; renvoie la fonction de libération. */
export function startSounds(): () => void {
  void ensureAudioMode();
  if (areSoundsEnabled()) {
    try {
      SOUND_IDS.forEach(playerFor);
    } catch {
      // Lecteurs créés à la demande en repli.
    }
  }
  return releaseSounds;
}

export function releaseSounds(): void {
  players.forEach((player) => {
    try {
      player.remove();
    } catch {
      // déjà libéré
    }
  });
  players.clear();
}

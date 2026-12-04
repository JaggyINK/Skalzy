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

/**
 * Voix par son : enchaîner vite (taps, réponses rapides) ne coupe pas le son précédent et ne le
 * « saute » pas. Chaque voix est rembobinée dès qu'elle finit, pour repartir sans délai.
 */
const VOICES: Record<SoundId, number> = {
  correct: 3,
  wrong: 2,
  lessonComplete: 1,
  gems: 2,
  chest: 1,
  trophy: 1,
  tap: 3,
};

/** Même son redemandé dans ce délai (double déclenchement) : ignoré. */
const MIN_GAP_MS = 45;

interface Voice {
  player: AudioPlayer;
  /** Au début du son, prête à jouer tout de suite. */
  ready: boolean;
  release: () => void;
}

interface SoundChannel {
  voices: Voice[];
  next: number;
  lastPlayedAt: number;
}

const channels = new Map<SoundId, SoundChannel>();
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

function createVoice(id: SoundId): Voice {
  const player = createAudioPlayer(SOURCES[id]);
  player.volume = VOLUMES[id];
  const voice: Voice = { player, ready: true, release: () => undefined };
  const subscription = player.addListener("playbackStatusUpdate", (status) => {
    if (!status.didJustFinish) return;
    void player
      .seekTo(0)
      .then(() => {
        voice.ready = true;
      })
      .catch(() => undefined);
  });
  voice.release = () => subscription.remove();
  return voice;
}

function channelFor(id: SoundId): SoundChannel {
  let channel = channels.get(id);
  if (!channel) {
    channel = { voices: Array.from({ length: VOICES[id] }, () => createVoice(id)), next: 0, lastPlayedAt: -Infinity };
    channels.set(id, channel);
  }
  return channel;
}

/** Lance une voix : directement si elle est rembobinée, sinon après le rembobinage (jamais au milieu). */
function start(voice: Voice): void {
  if (voice.ready) {
    voice.ready = false;
    voice.player.play();
    return;
  }
  voice.player.pause();
  void voice.player
    .seekTo(0)
    .then(() => {
      voice.ready = false;
      voice.player.play();
    })
    .catch(() => undefined);
}

export const areSoundsEnabled = () => useSettings.getState().soundsEnabled;

/** Joue un son court (sans effet si les sons sont coupés dans le profil). Ne lève jamais. */
export function playSound(id: SoundId, now: number = Date.now()): void {
  if (!areSoundsEnabled()) return;
  try {
    void ensureAudioMode();
    const channel = channelFor(id);
    if (now - channel.lastPlayedAt < MIN_GAP_MS) return;
    channel.lastPlayedAt = now;
    // Une voix libre et rembobinée en priorité ; sinon la plus ancienne repart du début.
    const free = channel.voices.find((v) => v.ready && !v.player.playing);
    if (free) {
      start(free);
      return;
    }
    const voice = channel.voices[channel.next];
    channel.next = (channel.next + 1) % channel.voices.length;
    start(voice);
  } catch {
    // Un son raté ne doit jamais casser l'interface.
  }
}

/** Prépare les lecteurs pour une première lecture sans latence ; renvoie la fonction de libération. */
export function startSounds(): () => void {
  void ensureAudioMode();
  if (areSoundsEnabled()) {
    try {
      SOUND_IDS.forEach(channelFor);
    } catch {
      // Lecteurs créés à la demande en repli.
    }
  }
  return releaseSounds;
}

export function releaseSounds(): void {
  channels.forEach((channel) =>
    channel.voices.forEach((voice) => {
      try {
        voice.release();
        voice.player.remove();
      } catch {
        // déjà libéré
      }
    }),
  );
  channels.clear();
}

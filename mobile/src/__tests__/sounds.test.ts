import { playSound, releaseSounds, SOUND_IDS, startSounds } from "../services/sounds";
import { useSettings } from "../store/settingsStore";

// Pas de @types/node dans le projet : accès minimal au système de fichiers de Jest.
declare const __dirname: string;
const fs = jest.requireActual("fs") as { readFileSync(path: string): Uint8Array };

type StatusListener = (status: { didJustFinish: boolean }) => void;
interface FakePlayer {
  play: jest.Mock;
  pause: jest.Mock;
  seekTo: jest.Mock;
  remove: jest.Mock;
  playing: boolean;
  volume: number;
  finish: () => void;
}

const mockPlay = jest.fn();
const mockSeek = jest.fn((_seconds: number) => Promise.resolve());
const mockRemove = jest.fn();
const mockUnsubscribe = jest.fn();
let mockPlayers: FakePlayer[] = [];
const mockCreate = jest.fn(() => {
  let listener: StatusListener = () => undefined;
  const player: FakePlayer = {
    play: jest.fn(() => {
      mockPlay();
      player.playing = true;
    }),
    pause: jest.fn(() => {
      player.playing = false;
    }),
    seekTo: mockSeek,
    remove: mockRemove,
    playing: false,
    volume: 1,
    finish: () => {
      player.playing = false;
      listener({ didJustFinish: true });
    },
  };
  Object.assign(player, {
    addListener: (_event: string, fn: StatusListener) => {
      listener = fn;
      return { remove: mockUnsubscribe };
    },
  });
  mockPlayers.push(player);
  return player;
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const mockMode = jest.fn((_mode: unknown) => Promise.resolve());

jest.mock("expo-audio", () => ({
  createAudioPlayer: (...args: unknown[]) => mockCreate(...(args as [])),
  setAudioModeAsync: (mode: unknown) => mockMode(mode),
}));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);


const SOUNDS_DIR = `${__dirname}/../../assets/sounds`;
const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

describe("sons", () => {
  beforeEach(() => {
    releaseSounds();
    jest.clearAllMocks();
    mockPlayers = [];
    useSettings.setState({ soundsEnabled: true });
  });

  it("joue un son, en respectant le mode silencieux et la musique", () => {
    playSound("correct", 1_000);
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(mockMode).toHaveBeenCalledWith(
      expect.objectContaining({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }),
    );
  });

  it("enchaîné vite : une autre voix prend le relais, le son en cours n'est pas coupé", () => {
    playSound("correct", 1_000);
    playSound("correct", 1_100);
    playSound("correct", 1_200);
    const [a, b, c] = mockPlayers;
    expect([a.play, b.play, c.play].map((p) => p.mock.calls.length)).toEqual([1, 1, 1]);
    expect(a.pause).not.toHaveBeenCalled();
  });

  it("toutes les voix occupées : la plus ancienne repart du début, après le rembobinage", async () => {
    [1_000, 1_100, 1_200].forEach((t) => playSound("correct", t));
    playSound("correct", 1_300);
    const first = mockPlayers[0];
    expect(first.pause).toHaveBeenCalled();
    expect(mockSeek).toHaveBeenCalledWith(0);
    expect(first.play).toHaveBeenCalledTimes(1);
    await flush();
    expect(first.play).toHaveBeenCalledTimes(2);
  });

  it("double déclenchement (moins de 45 ms) : un seul son", () => {
    playSound("tap", 1_000);
    playSound("tap", 1_020);
    expect(mockPlay).toHaveBeenCalledTimes(1);
  });

  it("une voix qui finit est rembobinée, puis rejoue sans délai", async () => {
    playSound("chest", 1_000);
    const [voice] = mockPlayers;
    voice.finish();
    await flush();
    expect(mockSeek).toHaveBeenCalledWith(0);
    mockSeek.mockClear();
    playSound("chest", 5_000);
    expect(voice.play).toHaveBeenCalledTimes(2);
    expect(mockSeek).not.toHaveBeenCalled();
  });

  it("ne joue rien quand les sons sont coupés", () => {
    useSettings.setState({ soundsEnabled: false });
    playSound("wrong");
    startSounds();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockPlay).not.toHaveBeenCalled();
  });

  it("ne casse jamais l'interface si la lecture échoue", () => {
    mockPlay.mockImplementationOnce(() => {
      throw new Error("audio indisponible");
    });
    expect(() => playSound("tap")).not.toThrow();
  });

  it("précharge puis libère tous les lecteurs", () => {
    const release = startSounds();
    const voices = mockCreate.mock.calls.length;
    expect(voices).toBeGreaterThanOrEqual(SOUND_IDS.length);
    release();
    expect(mockRemove).toHaveBeenCalledTimes(voices);
    expect(mockUnsubscribe).toHaveBeenCalledTimes(voices);
  });

  it.each(SOUND_IDS)("%s.wav : WAV 16 bits mono 44,1 kHz, < 1 s et < 60 ko", (id) => {
    const wav = fs.readFileSync(`${SOUNDS_DIR}/${id}.wav`);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(wav.byteLength).toBeLessThan(60_000);
    expect(ascii(wav, 0, 4)).toBe("RIFF");
    expect(ascii(wav, 8, 12)).toBe("WAVE");
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getUint16(34, true)).toBe(16);
    const seconds = view.getUint32(40, true) / (44100 * 2);
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThan(1);
  });
});

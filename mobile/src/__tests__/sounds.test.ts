import { playSound, releaseSounds, SOUND_IDS, startSounds } from "../services/sounds";
import { useSettings } from "../store/settingsStore";

// Pas de @types/node dans le projet : accès minimal au système de fichiers de Jest.
declare const __dirname: string;
const fs = jest.requireActual("fs") as { readFileSync(path: string): Uint8Array };

const mockPlay = jest.fn();
const mockSeek = jest.fn(() => Promise.resolve());
const mockRemove = jest.fn();
const mockCreate = jest.fn(() => ({ play: mockPlay, seekTo: mockSeek, remove: mockRemove, volume: 1 }));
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
    useSettings.setState({ soundsEnabled: true });
  });

  it("joue un son depuis le début, en respectant le mode silencieux et la musique", () => {
    playSound("correct");
    playSound("correct");
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockSeek).toHaveBeenCalledWith(0);
    expect(mockPlay).toHaveBeenCalledTimes(2);
    expect(mockMode).toHaveBeenCalledWith(
      expect.objectContaining({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }),
    );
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
    expect(mockCreate).toHaveBeenCalledTimes(SOUND_IDS.length);
    release();
    expect(mockRemove).toHaveBeenCalledTimes(SOUND_IDS.length);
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

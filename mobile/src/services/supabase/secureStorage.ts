// Stockage chiffré de la session Supabase.
//
// Une session (jetons + profil utilisateur) dépasse souvent les ~2 Ko qu'iOS accepte
// dans le trousseau. On applique donc le schéma recommandé par Supabase et Expo :
//   - une clé AES-256 aléatoire, gardée dans le trousseau iOS (expo-secure-store) ;
//   - la session chiffrée (AES-GCM, expo-crypto) dans AsyncStorage.
// Sans la clé du trousseau, le contenu d'AsyncStorage est illisible.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from "expo-crypto";
import * as SecureStore from "expo-secure-store";

import { base64ToUtf8, utf8ToBase64 } from "./base64";

const KEY_NAME = "skalzy.session-key.v1";
const PREFIX = "skalzy.secure.";

let keyPromise: Promise<AESEncryptionKey> | null = null;

function getKey(): Promise<AESEncryptionKey> {
  keyPromise ??= (async () => {
    const stored = await SecureStore.getItemAsync(KEY_NAME);
    if (stored) return AESEncryptionKey.import(stored, "hex");
    const key = await AESEncryptionKey.generate();
    await SecureStore.setItemAsync(KEY_NAME, await key.encoded("hex"), {
      // Lisible après le 1er déverrouillage (rafraîchissement du jeton), jamais copiée sur un autre appareil.
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    return key;
  })().catch((error: unknown) => {
    keyPromise = null;
    throw error;
  });
  return keyPromise;
}

/** Préfixe des clés AsyncStorage de la session chiffrée. */
export const SECURE_SESSION_PREFIX = PREFIX;
/** Nom de la clé AES dans le trousseau iOS (expo-secure-store). */
export const SESSION_KEY_NAME = KEY_NAME;

/** Oublie la clé de chiffrement (trousseau + mémoire) : une nouvelle sera créée au besoin (« Nouveau départ »). */
export async function forgetSessionKey(): Promise<void> {
  keyPromise = null;
  await SecureStore.deleteItemAsync(KEY_NAME);
}

/** Adaptateur `auth.storage` de supabase-js. */
export const secureSessionStorage = {
  async getItem(name: string): Promise<string | null> {
    const sealed = await AsyncStorage.getItem(PREFIX + name);
    if (!sealed) return null;
    try {
      const plain = await aesDecryptAsync(AESSealedData.fromCombined(sealed), await getKey(), { output: "base64" });
      return base64ToUtf8(plain);
    } catch {
      // Clé perdue ou donnée corrompue : on repart d'une session vide (l'utilisateur se reconnecte).
      await AsyncStorage.removeItem(PREFIX + name);
      return null;
    }
  },
  async setItem(name: string, value: string): Promise<void> {
    const sealed = await aesEncryptAsync(utf8ToBase64(value), await getKey());
    await AsyncStorage.setItem(PREFIX + name, await sealed.combined("base64"));
  },
  async removeItem(name: string): Promise<void> {
    await AsyncStorage.removeItem(PREFIX + name);
  },
};

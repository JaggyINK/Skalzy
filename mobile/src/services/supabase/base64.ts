// Encodage texte UTF-8 <-> base64 (entrée / sortie des API AES d'expo-crypto).

/** UTF-8 -> base64 sans TextDecoder (absent de Hermes). */
export function utf8ToBase64(text: string): string {
  const binary = encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
  return btoa(binary);
}

export function base64ToUtf8(base64: string): string {
  const binary = atob(base64);
  let escaped = "";
  for (let i = 0; i < binary.length; i++) escaped += `%${binary.charCodeAt(i).toString(16).padStart(2, "0")}`;
  return decodeURIComponent(escaped);
}

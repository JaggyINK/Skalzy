/** « mer. 4 déc., 14:30 » : fin des vies illimitées, en heure locale. */
export function formatEnergyEnd(ms: number): string {
  const date = new Date(ms);
  const day = date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

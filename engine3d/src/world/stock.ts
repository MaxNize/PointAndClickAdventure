// Gemeinsamer Vorrat aller Spiele: Figuren, ihr dunkles Aussehen und Bildstimmungen aus dem Ordner world3d/ der Engine. Hat ein
// Spiel dieselbe Datei, gilt seine ganze Datei, einzelne Felder werden nicht gemischt.

/** Ordner unter world3d/, die keine Räume sind. Figuren und ihr dunkles Aussehen haben eigene Formate (characterRig.ts, nightLook.ts), `effekte` gilt für das ganze Spiel (effects.ts). */
export const SHARED: readonly string[] = ["figuren", "figurenlook", "effekte"];

/** Schlüssel beider Seiten: `world3d/<ordner>/<datei>.json`, unabhängig vom echten Ordner des Spiels. Räume im Vorrat zählen nicht. */
export const withStock = <T>(stock: Readonly<Record<string, T>>, own: Readonly<Record<string, T>>): Record<string, T> =>
  ({ ...Object.fromEntries(Object.entries(stock).filter(([file]) => SHARED.includes(file.split("/")[1] ?? ""))), ...own });

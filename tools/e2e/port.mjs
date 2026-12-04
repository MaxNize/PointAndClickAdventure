// Port des Dev-Servers für die E2E-Tests (EP-14 Isolation). Jeder Worktree bekommt einen eigenen Port, damit parallele
// `make ci`-Läufe sich nicht gegenseitig den Server wegnehmen. Vorher teilten sich alle 5180: Ein zweiter Lauf scheiterte
// an „already used“ oder testete den Server eines anderen Worktrees.
import path from "node:path";

export const BASE_PORT = 5180;
/** Ports 5180 bis 5379. Genug Abstand für viele Worktrees, weit weg von Vites Standardport 5173. */
export const PORT_RANGE = 200;

/**
 * Port aus einem Pfad als Text: stabiler Hash (FNV-1a, 32 Bit), unabhängig von der Schreibweise der Trenner und von
 * Groß- und Kleinschreibung. Reine Funktion des Textes, liest weder Dateisystem noch Arbeitsverzeichnis.
 */
export function portForPath(dir) {
  const normal = dir.replaceAll("\\", "/").toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < normal.length; i++) h = Math.imul(h ^ normal.charCodeAt(i), 0x01000193) >>> 0;
  return BASE_PORT + (h % PORT_RANGE);
}

/**
 * Reihenfolge: `E2E_PORT` (ausdrücklich gesetzt), dann 5180 in der CI (ein Lauf je Maschine), sonst ein Port aus dem
 * Pfad des Arbeitsverzeichnisses. Ein ungültiges `E2E_PORT` ist ein Fehler, kein stiller Rückfall.
 */
export function e2ePort(cwd = process.cwd(), env = process.env) {
  if (env.E2E_PORT !== undefined && env.E2E_PORT !== "") {
    const port = Number(env.E2E_PORT);
    if (!Number.isInteger(port) || port < 1024 || port > 65535)
      throw new Error(`e2e.port_invalid E2E_PORT="${env.E2E_PORT}": ganze Zahl von 1024 bis 65535 erwartet`);
    return port;
  }
  if (env.CI) return BASE_PORT;
  return portForPath(path.resolve(cwd));
}

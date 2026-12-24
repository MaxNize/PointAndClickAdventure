// Messschalter `muster` der Spielseite: nimmt die gerechneten Oberflächen ganz, einzeln oder nur ihre Texturgriffe heraus,
// damit sich ihre Kosten messen lassen. Muss stehen, bevor die Materialien entstehen. Im Spiel bleibt alles an.
import { isMaterialName, MATERIAL_NAMES, type MaterialName } from "./names.ts";

export type Patterns = {
  /** `false`: Alle Muster rechnen weiter, lesen statt des Rauschens aber den festen Mittelwert. */
  lookups: boolean;
  /** Diese Materialien haben nur noch Grundton, Rauheit und Metall, dazu Verdeckung aus der Vertexfarbe. */
  flat: "alle" | readonly MaterialName[];
};

const ALL: Patterns = { lookups: true, flat: [] };
let current = ALL;
let silent = false;

/** `aus`, `aus:ziegel,dielen` oder `ohne-griffe`. */
export function readPatterns(text: string): Patterns {
  if (text === "ohne-griffe") return { lookups: false, flat: [] };
  if (text === "aus") return { lookups: true, flat: "alle" };
  const names = text.startsWith("aus:") ? text.slice(4).split(",") : [""], wrong = names.find((name) => !isMaterialName(name));
  if (wrong !== undefined) throw new Error(`Unbekanntes Muster „${text}“. Es gibt: aus, ohne-griffe und aus:<name,…> mit ${MATERIAL_NAMES.join(", ")}`);
  return { lookups: true, flat: names as MaterialName[] };
}

export function setPatterns(patterns: Patterns = ALL): void { current = patterns; }
export const isFlat = (name: MaterialName): boolean => current.flat === "alle" || current.flat.includes(name);
export const readsNoise = (): boolean => current.lookups && !silent;

/** Baut ein Rezept, ohne dass es ins Rauschen greift. */
export function withoutLookups<T>(build: () => T): T {
  silent = true;
  try { return build(); } finally { silent = false; }
}

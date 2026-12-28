// content/counters/<zähler-id>.json (Asset-Vertrag: Handlungszähler, FA-E-69). Gezählt wird mit den Effekten `advance` und
// `resetCounter`, der Stand sind Flags, die der Kern selbst setzt (state/counters.ts). Ob die Stationen aufgehen, prüft der
// Validator mit eigenen Codes (content/counterChecks.ts).
import { z } from "zod";
import { id, schemaVersion } from "./common.ts";
import { effectList } from "./effect.ts";

export const counter = z.strictObject({
  schemaVersion,
  id,
  /** Zahl der Stationen. Obergrenze: ein Tippfehler ergäbe lauter Flags, die niemand erreicht */
  stations: z.number().int().min(1).max(24),
  /** Sie geht bei jeder zählenden Handlung zu ihrem nächsten Platz. Ohne Figur wird nur gezählt. */
  figure: id.optional(),
  /** Läuft an der letzten Station, genau einmal */
  arrived: effectList,
});

export type Counter = z.infer<typeof counter>;

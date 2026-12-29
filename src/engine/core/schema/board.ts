// content/boards/<brett-id>.json (Asset-Vertrag: Brett, FA-E-62, FA-E-68, FA-E-70). Es öffnet mit dem Effekt `openBoard`, der Stand
// sind Flags, die der Kern selbst setzt (state/boards.ts). Ob die Lösung zu Stücken und Plätzen passt und welche Effekte bei offenem
// Brett laufen dürfen, prüft der Validator mit eigenen Codes (content/boardChecks.ts).
import { z } from "zod";
import { id, prefixedId, schemaVersion, text } from "./common.ts";
import { condition } from "./condition.ts";
import { effectList } from "./effect.ts";

const MOST = 12;
const piece = z.strictObject({
  /** Steht auf dem Stück und ist sein Name für Tastatur und Vorleser */
  text: text.max(120),
});
const place = z.strictObject({
  id,
  /** Klickziel im Raum, an dem der Platz liegt */
  at: prefixedId("hotspot-").optional(),
});

export const board = z.strictObject({
  schemaVersion,
  id,
  pieces: z.record(id, piece).refine((p) => Object.keys(p).length >= 1 && Object.keys(p).length <= MOST, `1 bis ${MOST} Stücke`),
  /** Die Reihenfolge der Liste ist die Reihenfolge beim Ordnen */
  places: z.array(place).min(1).max(MOST),
  /** Drehschritte einer ganzen Umdrehung, ohne Angabe 1: Nichts lässt sich drehen */
  turns: z.number().int().min(1).max(12).optional(),
  /** Je Platz ein Stück, `turn` ohne Angabe 0. Ein Platz ohne Eintrag muss leer bleiben. */
  solution: z.record(id, z.strictObject({ piece: id, turn: z.number().int().min(0).max(11).optional() })).refine((s) => Object.keys(s).length > 0, "mindestens ein Platz"),
  /** Nach einem Fehler: alles bleibt liegen, alles ab dem ersten falschen Platz wird frei, oder das Brett schließt */
  after: z.enum(["keep", "prefix", "end"]),
  /** Aufschrift des Knopfs, ohne Angabe „Bestätigen“ */
  confirm: text.max(20).optional(),
  /** Gilt `if` beim Bestätigen nicht, läuft `else`, und nichts wird gewertet */
  needs: z.strictObject({ if: condition, else: effectList }).optional(),
  solved: effectList,
  wrong: effectList,
  /** Beim `count`-ten Fehler laufen `effects` statt `wrong`. `reset`: Stücke und Fehlerzahl beginnen von vorn */
  limit: z.strictObject({ count: z.number().int().min(1).max(9), reset: z.boolean().optional(), effects: effectList }).optional(),
});

export type Board = z.infer<typeof board>;

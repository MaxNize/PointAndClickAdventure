// content/rounds/<runden-id>.json (Asset-Vertrag: Schrittrunde, FA-E-71, FA-E-72). Ein Schritt ist der Effekt `stepRound`, der Stand sind
// Flags, die der Kern selbst setzt (state/rounds.ts). Die Plätze der Figuren an ihren Punkten erzeugt das Laden (content/roundPlaces.ts).
import { z } from "zod";
import { facing, id, position, positive, schemaVersion } from "./common.ts";
import { effectList } from "./effect.ts";

/** Hier steht eine Figur. `walkTo`: Punkt für die Spielfigur, ohne Angabe so weit entfernt wie am Ausgangsplatz */
const spot = { x: z.number(), y: z.number(), facing, walkTo: position.optional() };
/** Schritte Arbeit ohne den Weg dorthin. `done` läuft danach. */
const task = { steps: z.number().int().min(1).max(12), done: effectList.optional() };
const head = { schemaVersion, id, room: id };

/** Rundgang: Eine Figur geht `path` ab, der letzte Punkt ist das Ziel. */
const walk = z.strictObject({
  ...head,
  rule: z.literal("walk"),
  figure: id,
  path: z.array(z.strictObject({ id, ...spot })).min(1).max(24),
  /** `at`: Punkt aus `path` */
  tasks: z.record(id, z.strictObject({ at: id, ...task })),
  /** Pünktlich ist eine Ankunft bis einschließlich Schritt `after`. Ist sie dann noch nicht da, laufen `effects`. */
  bell: z.strictObject({ after: z.number().int().min(1).max(24), effects: effectList.optional() }),
  onTime: effectList,
  late: effectList,
});

/** Wächter: Jede Figur steht an ihrem Posten und geht nur für eine offene Aufgabe weg. */
const post = z.strictObject({
  ...head,
  rule: z.literal("post"),
  /** Bei gleich weitem Weg geht, wer hier zuerst steht. `zone`: Kreis, in dem sie die Spielfigur entdeckt */
  figures: z.array(z.strictObject({ figure: id, zone: z.strictObject({ x: z.number(), y: z.number(), radius: positive }) })).min(1).max(4),
  tasks: z.record(id, z.strictObject({ ...spot, ...task })),
  /** Läuft, wenn ein Wächter die Spielfigur entdeckt, einmal bis `resetRound` */
  spotted: effectList,
});

export const round = z.discriminatedUnion("rule", [walk, post]);

export type Round = z.infer<typeof round>;
export type WalkRound = z.infer<typeof walk>;
export type PostRound = z.infer<typeof post>;

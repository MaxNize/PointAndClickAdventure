// content/epilogs/<epilog-id>.json (Asset-Vertrag: Epilog, FA-E-79): eine Folge von Schattenbildern mit Text. Sie beginnt mit dem Effekt
// `startEpilog` und endet mit `after`. Wie die Schatten aussehen, steht nicht hier, sondern beim Raum (engine3d/docs/vertrag/schattenbild.md).
// Ob es jedes genannte Bild gibt, prüft der Validator mit eigenem Code (content/epilogChecks.ts).
import { z } from "zod";
import { id, schemaVersion, text } from "./common.ts";
import { condition } from "./condition.ts";
import { effectList } from "./effect.ts";

/** Zustand eines Schattens: ausgefüllt, nur der Umriss, golden */
export const SHADES = ["filled", "outline", "golden"] as const;

const shade = z.strictObject({
  /** Ohne `if` gilt der Eintrag immer */
  if: condition.optional(),
  as: z.enum(SHADES),
  /** Nur bei `golden`: Die Figur zeigt kurz ihre eigene Farbe */
  own: z.literal(true).optional(),
}).refine(({ as, own }) => !own || as === "golden", { message: "own gibt es nur bei golden", path: ["own"] });

const figure = z.strictObject({
  figure: id,
  /** Der erste Eintrag, dessen Bedingung gilt. Gilt keiner, fehlt die Figur im Bild. */
  shades: z.array(shade).min(1).max(6)
    .refine((list) => list.slice(0, -1).every((s) => s.if !== undefined), "nur der letzte Eintrag darf ohne if sein, danach käme keiner mehr an die Reihe"),
});

const picture = z.strictObject({
  /** Von links nach rechts */
  figures: z.array(figure).min(1).max(12)
    .refine((list) => new Set(list.map((f) => f.figure)).size === list.length, "jede Figur steht höchstens einmal im Bild"),
});

export const epilog = z.strictObject({
  schemaVersion,
  id,
  pictures: z.record(id, picture),
  /** In dieser Reihenfolge. Dasselbe Bild darf mehrmals vorkommen, dann wechselt nur der Text. */
  steps: z.array(z.strictObject({ picture: id, text: text.max(240) })).min(1).max(30),
  /** Läuft nach dem letzten Bild, auch wenn jemand die Folge überspringt */
  after: effectList,
});

export type Epilog = z.infer<typeof epilog>;
export type Shade = (typeof SHADES)[number];

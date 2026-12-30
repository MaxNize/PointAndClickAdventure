// Schema von `boards` in world3d/<raum>/szenen.json (FA-E-62): wie ein Brett aus content/boards/ als echte Dinge auf einem Tisch liegt.
// Beschreibung: docs/vertrag/brett.md. Meter um die Mitte der Unterlage, x nach rechts, z zum Betrachter. Verweise prüft
// features/director/boards/check.ts. Ohne Eintrag zeigt die Oberfläche das Brett als Papierstreifen.
import { z } from "zod";
import { id, positive } from "@engine/core/schema/common.ts";
import { condition } from "@engine/core/schema/condition.ts";
import { strict } from "./strict.ts";

const number = z.number(), spot = z.tuple([number, number]), part = z.string().regex(/^part:\S+$/, "ein Knoten „part:…“");
/** Strecke mit Radius: von x, y nach x, y. y zeigt vom Betrachter weg. */
const line = z.tuple([number, number, number, number, positive]);

const piece = strict({
  node: part,
  /** Länge auf seinem Platz */
  long: positive,
  /** Breite eines flachen Streifens. Ohne Angabe zählt ein Kreis um das Stück. */
  wide: positive.optional(),
  /** Hier liegt es, solange es noch niemand bewegt hat */
  at: spot,
  /** Um so viele Drehschritte liegt es verdreht, wenn das Brett 0 zählt */
  turned: z.number().int().min(0).max(11).optional(),
  /** Umriss für den Schatten */
  outline: z.array(line).min(1).max(6),
});

export const boardLook = strict({
  asset: id,
  /** Woraus Stücke und Unterlage sind (look.ts, paper.ts), ohne Angabe `messing` auf Leder */
  material: z.enum(["messing", "papier"]).optional(),
  /** Mitte der Unterlage im Raum */
  position: z.tuple([number, number, number]),
  /** So schräg (Grad) steht die Unterlage, hinten angehoben, gedreht um ihre Mitte. Ohne Angabe liegt sie flach. */
  tilt: z.number().min(0).max(60).optional(),
  /** Ansicht aus `cameras`, in der man legt */
  camera: id,
  /** Weggelegt bleiben die Stücke auf dem Tisch, solange das gilt, etwa solange man sie noch hat */
  when: condition,
  /** Unterlage aus dem Asset: Breite und Tiefe, Radius der Ecken, Dicke. `carries`: Teile des Raums, die darauf liegen und um die Dicke höher rücken. `when`: Nur dann liegt sie da, ohne Angabe immer */
  mat: strict({ node: part, size: z.tuple([positive, positive]), round: positive, thick: positive, carries: z.array(part).min(1).optional(), when: condition.optional() }),
  /** Alle Plätze liegen in einer Säule, der erste oben. `foot`: Unterkante des letzten, `empty`: Länge eines leeren, `wide`: Breite */
  column: strict({ foot: number, empty: positive, wide: positive }),
  pieces: z.record(id, piece),
  /** Nach dem Bestätigen klebt alles zusammen: Leim je Fuge, von oben nach unten */
  glue: strict({ seams: z.array(part).min(1) }).optional(),
});
export type BoardLook = z.infer<typeof boardLook>;

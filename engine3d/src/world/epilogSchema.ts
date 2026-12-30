// Schema von `epilogs` in world3d/<raum>/szenen.json (FA-E-79): wo die Schattenbilder eines Epilogs an der Wand liegen und wie seine
// Figuren aussehen. Beschreibung: docs/vertrag/schattenbild.md. Verweise, Pfade und Orte prüft features/director/epilogs/check.ts. Ohne
// Eintrag läuft in diesem Raum nur der Text.
import { z } from "zod";
import { color, id, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

const number = z.number(), metres = z.tuple([number, number]), points = z.array(z.tuple([number.min(-1.5).max(1.5), number.min(0).max(1)])).min(3).max(60);
/** Rand eines Schattens in Metern */
const soft = number.min(0).max(0.3);

export const epilogLook = strict({
  /** Mitte der Fläche im Raum, knapp vor der Wand */
  position: z.tuple([number, number, number]),
  /** Grad um die Senkrechte. Bei 0 zeigt die Fläche nach vorn (+z). */
  rotationY: number.optional(),
  /** Breite und Höhe */
  size: z.tuple([positive, positive]),
  /** Ansicht aus `cameras`, in der man die Bilder sieht */
  camera: id,
  /**
   * Umrisse, je einmal, in Teilen der Figurenhöhe: x um die Mitte, y vom Boden (0) bis zum Scheitel (1). Entweder Punkte, die Linie läuft
   * weich durch und schließt sich, oder ein Pfad wie im `d` einer SVG mit M, L, C und Z.
   */
  shapes: z.record(id, z.union([points, z.string()], { error: "erwartet 3 bis 60 Punkte [x, y] mit x von -1,5 bis 1,5 und y von 0 bis 1 oder einen Pfad als Text" })),
  /** Jede Figur des Epilogs: Umriss, Höhe an der Wand und eigene Farbe */
  figures: z.record(id, strict({ shape: id, height: positive, color })),
  /** Lichtkegel: Farbe, Mitte ab der Mitte der Fläche und Halbachsen. `ground`: eigener Putz über das ganze Bild. `still`: kein Atmen, kein Schwanken, und ein neues Bild steht gleich am Ort, statt heranzukommen */
  light: strict({ color, at: metres, size: z.tuple([positive, positive]), ground: z.boolean().optional(), still: z.boolean().optional() }).optional(),
  /** Einzelne Bilder anders: Kulisse, Haltung und Ort der Figuren, Farbe des Lichts. `at` ab der Mitte der Fläche und der Standlinie */
  pictures: z.record(id, strict({
    set: z.array(strict({ shape: id, at: metres, height: positive, soft: soft.optional(), flip: z.boolean().optional() })).max(12).optional(),
    figures: z.record(id, strict({ shape: id.optional(), height: positive.optional(), at: metres.optional(), soft: soft.optional(), flip: z.boolean().optional() })).optional(),
    light: color.optional(),
  })).optional(),
});
export type EpilogLook = z.infer<typeof epilogLook>;

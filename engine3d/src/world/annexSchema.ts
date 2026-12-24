// Schema für Anbauten (`annex` in base.json).
import { z } from "zod";
import { id, point, positive } from "@engine/core/schema/common.ts";
import { ring } from "./floorSchema.ts";
import { isConvex } from "./roomShape.ts";
import { strict } from "./strict.ts";

/**
 * Anbau: Fläche hinter einer Wand des Raums, die Lio durch `opening` betritt, etwa das Innere eines Gemäldes. Der Raum bleibt
 * derselbe (Spielstand, Wegsuche, Ziele), nur Kamera und Klicks rechnen dort anders. Verweise prüft annexIssues.ts.
 */
export const annex = strict({
  /** Grundriss, liegt außerhalb von `frame.outline` und grenzt an die Wand mit der Öffnung */
  area: ring.refine((r) => isConvex(r as [number, number][]), "die Fläche muss konvex sein"),
  /** Höhe in Metern, für Klicks */
  height: positive,
  /** Durchgang zum Raum: Strecke auf einer Wand des Umrisses, `h` Unter- und Oberkante in Metern */
  opening: strict({ from: point, to: point, h: z.tuple([z.number(), z.number()]) }),
  /** Ansicht unter `cameras`, sie gilt, solange Lio in `area` steht */
  camera: id,
  /** Drehgrenze für den Spieler in Grad, Vorgabe die des Raums */
  yaw: positive.max(180).optional(),
});
export type Annex = z.infer<typeof annex>;

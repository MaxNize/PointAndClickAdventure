// Schema von `rests` in world3d/<raum>/*.json: Ruheplätze, auf denen eine Figur sitzt (FA-E-51). Wo einer liegt und wohin sie
// blickt, steht am Platz der Figur in room.json, hier nur die Maße. Daraus rechnet restPose.ts die Haltung. Regeln: docs/vertrag/ruheplatz.md.
import { z } from "zod";
import { point, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

export const rest = strict({
  /** Oberkante des Sitzes über dem Boden an dieser Stelle (m) */
  height: positive,
  /** Tiefe des Sitzes (m), Vorgabe 0,29 */
  depth: positive.optional(),
  /** Freie Tiefe vor der Sitzmitte für Knie und Füße (m), Vorgabe frei */
  clear: positive.optional(),
  /** Platte davor: Oberkante über dem Boden und Abstand der Kante von der Sitzmitte (m). Ohne sie liegen die Hände auf den Schenkeln */
  desk: strict({ height: positive, edge: positive }).optional(),
  /** So weit sitzt sie gegenüber `facing` gedreht (Grad), positiv nach ihrer linken Seite. Die Platte dreht sich nicht mit */
  turn: z.number().min(-90).max(90).optional(),
  /** Hier steht sie, wenn sie sichtbar aufsteht (Einheiten). Ohne ihn geht das nur im Schnitt */
  leave: point.optional(),
});

export type RestDef = z.infer<typeof rest>;

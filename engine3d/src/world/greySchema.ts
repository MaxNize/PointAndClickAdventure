// Graukästen eines Assets in base.json: `grey` neben `id` und `at`. Sie stehen da, solange die GLB fehlt (greyRoom.ts).
import { z } from "zod";
import { color, id, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

const number = z.number();

const box = strict({
  /** Breite, Höhe, Tiefe in Metern */
  box: z.tuple([positive, positive, positive]),
  /** Mitte des Kastens in Metern, vom Ursprung des Assets aus */
  at: z.tuple([number, number, number]),
  /** Drehung um die Hochachse in Grad */
  turn: number.optional(),
  /** Der Kasten ist zugleich Klickkörper dieses Hotspots. Mehrere Kästen desselben Hotspots ergeben einen Körper. */
  hotspot: id.optional(),
  /** Nur zu sehen, solange dieses Raumteil sichtbar ist. Der Klickkörper bleibt, ob er gilt, entscheidet der Kern. */
  part: id.optional(),
  color: color.optional(),
});
export const greyList = z.array(box).min(1);

export type GreyData = z.infer<typeof box>;

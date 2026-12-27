// Schema von `emitters` in world3d/<raum>/*.json: Teilchen und Flammen. Lesbare Fassung mit allen Regeln: docs/vertrag/effekte.md.
import { z } from "zod";
import { color, id, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

const node = z.string().regex(/^(emit|anchor):[a-z0-9]+(-[a-z0-9]+)*$/, "Knotenname beginnt mit „emit:“ oder „anchor:“, danach Kleinbuchstaben, Ziffern, Bindestrich");
const number = z.number(), notNegative = number.min(0), share = number.min(0).max(1);

const fields = strict({
  effect: z.enum(["sparks", "steam", "embers", "flame", "candle", "dust", "drip", "squeak", "water", "firework", "heat", "breath"]), node, rate: notNegative,
  /** nur für `water` und `firework`, dort die Farbe von Strahl oder Blüte */
  color: color.optional(),
  /** nur für `heat`: Breite und Höhe der flimmernden Luft in m, raumlokaler Versatz vom Knoten, Anteil, der auch ohne Antrieb bleibt */
  size: z.tuple([positive, positive]).optional(), offset: z.tuple([number, number, number]).optional(), rest: share.optional(),
  phase: id.optional(), burst: strict({ at: share, count: positive }).optional(),
});

export const emitter = fields.refine((e) => e.burst === undefined || (e.phase !== undefined && e.effect !== "breath"), "„burst“ braucht eine „phase“, für „breath“ gibt es ihn nicht")
  .refine((e) => e.color === undefined || e.effect === "water" || e.effect === "firework", "„color“ gibt es nur für „water“ und „firework“")
  .refine((e) => e.effect === "heat" || (e.size ?? e.offset ?? e.rest) === undefined, "„size“, „offset“ und „rest“ gibt es nur für „heat“")
  .refine((e) => e.effect !== "heat" || e.size !== undefined, "„heat“ braucht „size“: [Breite, Höhe] in Metern");
export type Emitter = z.infer<typeof emitter>;

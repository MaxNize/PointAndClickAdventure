// Schema der Bodenflächen eines Raums (`frame.floor` in base.json) und jeder anderen Fläche im Grundriss.
import { z } from "zod";
import { point, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

export const ring = z.array(point).min(3);
/** Bodenfläche: feste Höhe `h` oder Rampe von `from` nach `to` entlang y. Ohne `area` gilt sie im ganzen Raum. `steps`: als Treppe gezeichnet. */
export const floorArea = strict({
  area: ring.optional(), h: z.number().optional(),
  from: strict({ y: z.number(), h: z.number() }).optional(), to: strict({ y: z.number(), h: z.number() }).optional(), steps: positive.int().optional(),
}).refine((f) => (f.h === undefined) === (f.from !== undefined && f.to !== undefined) && (f.from === undefined) === (f.to === undefined), "braucht entweder „h“ oder „from“ und „to“")
  .refine((f) => f.from === undefined || f.from.y !== f.to?.y, "die Rampe braucht zwei verschiedene y")
  .refine((f) => f.steps === undefined || f.from !== undefined, "„steps“ braucht eine Rampe");
export type FloorArea = z.infer<typeof floorArea>;

// Schema der Bodenflächen eines Raums (`frame.floor` in base.json), jeder anderen Fläche im Grundriss und des Glanzes (`floor`).
import { z } from "zod";
import { point, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

const share = z.number().min(0).max(1);
export const ring = z.array(point).min(3);
/** Bodenfläche: feste Höhe `h` oder Rampe von `from` nach `to` entlang y. Ohne `area` gilt sie im ganzen Raum. `steps`: als Treppe gezeichnet. */
export const floorArea = strict({
  area: ring.optional(), h: z.number().optional(),
  from: strict({ y: z.number(), h: z.number() }).optional(), to: strict({ y: z.number(), h: z.number() }).optional(), steps: positive.int().optional(),
}).refine((f) => (f.h === undefined) === (f.from !== undefined && f.to !== undefined) && (f.from === undefined) === (f.to === undefined), "braucht entweder „h“ oder „from“ und „to“")
  .refine((f) => f.from === undefined || f.from.y !== f.to?.y, "die Rampe braucht zwei verschiedene y")
  .refine((f) => f.steps === undefined || f.from !== undefined, "„steps“ braucht eine Rampe");
export type FloorArea = z.infer<typeof floorArea>;

/**
 * Polierter Boden, höchstens einmal. Gilt für `fliese` in der Hülle des Raums. `polish`: 0 wie gebrannt, 1 spiegelblank. `wiped`: Bögen
 * des Mopps im Glanz. `reflect`: Was im Boden steht, der ganze Raum oder nur Figuren samt den Möbeln, die sie verdecken.
 */
export const floorFinish = strict({ polish: share, wiped: share.optional(), reflect: z.enum(["alles", "figuren"]).optional() })
  .refine((f) => f.reflect === undefined || f.polish > 0, "„reflect“ braucht „polish“ über 0, sonst sieht man das Spiegelbild nicht");
export type FloorFinish = z.infer<typeof floorFinish>;

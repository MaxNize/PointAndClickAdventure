// Schema der Bodenflächen eines Raums (`frame.floor` in base.json), jeder anderen Fläche im Grundriss und des Glanzes (`floor`).
import { z } from "zod";
import { id, point, positive } from "@engine/core/schema/common.ts";
import { condition } from "@engine/core/schema/condition.ts";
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

const anchor = z.string().regex(/^anchor:[a-z0-9]+(-[a-z0-9]+)*$/, "Knotenname beginnt mit „anchor:“, danach Kleinbuchstaben, Ziffern, Bindestrich");
/**
 * Nasser Boden: Solange `when` gilt, steht ein Film auf den Fliesen, und der Boden sieht aus, wie `polish`, `wiped` und `reflect` es sagen.
 * Sonst ist er trocken. Alles folgt aus Flags, im Spielstand steht nichts davon.
 */
export const floorWet = strict({
  when: condition,
  /**
   * Anteil des Glanzes von `polish`, der trocken bleibt: 0 nichts, 1 wie nass. Ein Faktor, kein eigener Glanz: 0,45 bei `polish` 0,85 sind
   * 0,38. Die Vorgabe stammt aus Bildern des Korridors: matt, mit einem Schimmer der Fenster.
   */
  matt: share.default(0.45),
  /** Stück, das noch niemand gewischt hat. Es ist trocken, solange sein `when` gilt, danach schließt sich der Film vom Rand her. `area`: konvex, in Einheiten */
  dry: strict({ when: condition, area: ring }).optional(),
  /** Wo dieser Knoten der Figur den Boden berührt, wird er nass. `width` in m */
  mop: strict({ actor: id, node: anchor, width: z.number().min(0.1).max(1) }).optional(),
  /** So viele Sekunden stehen Abdrücke. Ohne Angabe gibt es keine. */
  prints: z.number().min(5).max(120).optional(),
});

/**
 * Polierter Boden, höchstens einmal. Gilt für `fliese` in der Hülle des Raums. `polish`: 0 wie gebrannt, 1 spiegelblank. `wiped`: Bögen
 * des Mopps im Glanz. `reflect`: Was im Boden steht, bisher nur der ganze Raum. `wet`: wann und wo der Boden nass ist, ohne Angabe überall und immer.
 */
export const floorFinish = strict({ polish: share, wiped: share.optional(), reflect: z.enum(["alles"]).optional(), wet: floorWet.optional() })
  .refine((f) => f.reflect === undefined || f.polish > 0, "„reflect“ braucht „polish“ über 0, sonst sieht man das Spiegelbild nicht")
  .refine((f) => f.wet === undefined || f.reflect !== undefined, "„wet“ braucht „reflect“, denn nass und trocken unterscheidet das Spiegelbild");
export type FloorFinish = z.infer<typeof floorFinish>;

// Schema von `emitters` in world3d/<raum>/*.json: Teilchen und Flammen. Lesbare Fassung mit allen Regeln: docs/vertrag/effekte.md.
import { z } from "zod";
import { color, id, point, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";
import { METERS_PER_UNIT } from "./roomShape.ts";

const node = z.string().regex(/^(emit|anchor):[a-z0-9]+(-[a-z0-9]+)*$/, "Knotenname beginnt mit „emit:“ oder „anchor:“, danach Kleinbuchstaben, Ziffern, Bindestrich");
const number = z.number(), notNegative = number.min(0), share = number.min(0).max(1);

/** Grenzen für Schnee: Flocken je m³, Wind in m/s, Flocken je Eintrag in Hoch */
export const SNOW = { rate: 12, wind: 0.6, count: 20_000 };
type Snow = { rate: number; area?: [number, number][] | undefined; top?: number | undefined; bottom?: number | undefined };
/** Rauminhalt der Fläche in m³, `NaN` ohne „area“ oder „top“ */
const volume = ({ area, top = NaN, bottom = 0 }: Snow) => { const [a, b] = area ?? []; return a && b ? (b[0] - a[0]) * (b[1] - a[1]) * METERS_PER_UNIT ** 2 * (top - bottom) : NaN; };

const fields = strict({
  effect: z.enum(["sparks", "steam", "embers", "flame", "candle", "dust", "drip", "squeak", "water", "firework", "heat", "breath", "snow"]), node, rate: notNegative,
  /** nur für `water` und `firework`, dort die Farbe von Strahl oder Blüte */
  color: color.optional(),
  /** nur für `heat`: Breite und Höhe der flimmernden Luft in m, raumlokaler Versatz vom Knoten, Anteil, der auch ohne Antrieb bleibt */
  size: z.tuple([positive, positive]).optional(), offset: z.tuple([number, number, number]).optional(), rest: share.optional(),
  /** nur für `snow`: zwei gegenüberliegende Ecken im Grundriss (Einheiten), Höhe von `bottom` bis `top` (m), Wind in x und z (m/s) */
  area: z.tuple([point, point]).optional(), top: positive.optional(), bottom: number.optional(), wind: z.tuple([number, number]).optional(),
  /** nur für `snow`: So viel bleibt nach einer Minute auf Figuren in `area` liegen (src/features/figureSnow), Vorgabe nichts */ figures: share.optional(),
  phase: id.optional(), burst: strict({ at: share, count: positive }).optional(),
});

export const emitter = fields.refine((e) => e.burst === undefined || (e.phase !== undefined && e.effect !== "breath"), "„burst“ braucht eine „phase“, für „breath“ gibt es ihn nicht")
  .refine((e) => e.color === undefined || e.effect === "water" || e.effect === "firework", "„color“ gibt es nur für „water“ und „firework“")
  .refine((e) => e.effect === "heat" || (e.size ?? e.offset ?? e.rest) === undefined, "„size“, „offset“ und „rest“ gibt es nur für „heat“")
  .refine((e) => e.effect !== "heat" || e.size !== undefined, "„heat“ braucht „size“: [Breite, Höhe] in Metern")
  .refine((e) => e.effect === "snow" || (e.area ?? e.top ?? e.bottom ?? e.wind ?? e.figures) === undefined, "„area“, „top“, „bottom“, „wind“ und „figures“ gibt es nur für „snow“")
  .refine((e) => e.effect !== "snow" || (e.area !== undefined && e.top !== undefined), "„snow“ braucht „area“ und „top“")
  .refine((e) => e.effect !== "snow" || (e.phase ?? e.burst) === undefined, "„phase“ und „burst“ gibt es für „snow“ nicht")
  .refine((e) => !e.area || (e.area[0][0] < e.area[1][0] && e.area[0][1] < e.area[1][1]), "die erste Ecke von „area“ muss in beiden Werten kleiner sein als die zweite")
  .refine((e) => e.top === undefined || (e.bottom ?? 0) < e.top, "„bottom“ (Vorgabe 0) muss kleiner sein als „top“")
  .refine((e) => !e.wind || Math.hypot(...e.wind) <= SNOW.wind, `„wind“ ist höchstens ${SNOW.wind} m/s stark`)
  .refine((e) => e.effect !== "snow" || (e.rate > 0 && e.rate <= SNOW.rate), `„rate“ liegt bei „snow“ über 0 und bei höchstens ${SNOW.rate} je m³`)
  .refine((e) => e.effect !== "snow" || !(volume(e) * e.rate > SNOW.count), `„rate“ mal Rauminhalt ergibt mehr als ${SNOW.count} Flocken. Die Fläche in mehrere Einträge teilen, die sich an der Naht 0,3 m überlappen`);
export type Emitter = z.infer<typeof emitter>;

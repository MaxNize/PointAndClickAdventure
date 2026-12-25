// Regel für `carried` in lights.json (FA-E-34): Wer eine Lampe trägt, trägt sie in Echtzeit. Gebackenes bliebe liegen.
import { z } from "zod";
import { id } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

const near = z.number().min(-1.5).max(1.5);
/** Name der Übergabe aus `gives`: Die Lampe sitzt im Gegenstand. Oder mit Versatz in Metern vom Gegenstand aus: `ahead` in Blickrichtung dessen, der ihn hält, `up` nach oben. */
export const carried = z.union([id, strict({ give: id, ahead: near.optional(), up: near.optional() })], { error: "erwartet den Namen einer Übergabe oder { give, ahead, up }, der Versatz höchstens 1,5 m" });

type Lamp = { type: string; bake?: string | undefined; position?: unknown; target?: unknown; carried?: unknown; figures?: unknown; rotate?: unknown; seat?: unknown };

export const carriedFits = (l: Lamp): boolean => l.carried === undefined
  || (l.bake === "none" && l.position !== undefined && [l.figures, l.rotate, l.seat].every((v) => v === undefined) && (l.type === "point" || (l.type === "spot" && l.target !== undefined)));
export const CARRIED_RULE = "„carried“ gibt es für „point“ und für „spot“ mit „target“, mit „bake“: „none“ und „position“, ohne „figures“, „rotate“ und „seat“";

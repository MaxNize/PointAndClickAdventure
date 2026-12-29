// Schema von `phases` und `motions` in world3d/<raum>/*.json: was sich in einem Raum bewegt. Gerechnet wird in motions.ts.
import { z } from "zod";
import { id, positive } from "@engine/core/schema/common.ts";
import { movable } from "./nodeSchema.ts";
import { strict } from "./strict.ts";

const number = z.number(), notNegative = number.min(0), share = number.min(0).max(1);
const ease = z.enum(["linear", "in", "out", "inOut"]);

/** Abweichung von der Ruhelage: x, y, z in Metern, rx, ry, rz in Grad, scale und sy (nur die Höhe) als Faktor. */
const pose = strict({
  x: number.optional(), y: number.optional(), z: number.optional(),
  rx: number.optional(), ry: number.optional(), rz: number.optional(), scale: positive.optional(), sy: positive.optional(),
});

/** t = Anteil einer Umdrehung der Phase, v = Meter (x, y), Grad (rx, rz) oder Faktor der Höhe (sy). `ease` gilt für den Weg zu diesem Punkt hin. */
export const cycleKeys = z.array(z.union([z.tuple([share, number]), z.tuple([share, number, ease])],
  { error: "Punkt ist [t, v] oder [t, v, ease] mit t von 0 bis 1 und ease linear, in, out oder inOut" })).min(2)
  .refine((k) => k.every((p, i) => i === 0 || p[0] > k[i - 1]![0]), "t muss von Punkt zu Punkt wachsen")
  .refine((k) => k[0]![0] === 0, "der erste Punkt liegt bei t = 0")
  .refine((k) => k.at(-1)![1] === k[0]![1], "der letzte Wert muss gleich dem ersten sein, sonst springt die Bewegung");

/** Lage des Knotens bei einem Wert des Kerns */
const stop = z.tuple([number, pose], { error: "Stufe ist [Wert, Lage]" });

export const motion = z.discriminatedUnion("type", [
  strict({
    type: z.literal("spin"), node: movable, rpm: number,
    /** Pflicht ohne `phase`. Mit `phase` gelten deren Zeiten, `rpm` ist dann das Verhältnis zu deren Drehzahl. */
    upSec: notNegative.optional(), downSec: notNegative.optional(), phase: id.optional(),
  }).refine((m) => m.phase !== undefined || (m.upSec !== undefined && m.downSec !== undefined), "ohne „phase“ braucht spin „upSec“ und „downSec“"),
  strict({ type: z.literal("geared"), node: movable, from: id, ratio: number, offsetDeg: number.optional() }),
  strict({ type: z.literal("cycle"), node: movable, phase: id, channel: z.enum(["y", "x", "rz", "rx", "sy"]), keys: cycleKeys })
    .refine((m) => m.channel !== "sy" || m.keys.every((k) => k[1] > 0), "„sy“ ist ein Faktor und größer als 0"),
  strict({ type: z.literal("pose"), node: movable, a: pose, b: pose, hz: positive, damping: positive, delayMs: notNegative.optional() }),
  strict({ type: z.literal("sway"), node: movable, deg: number, sec: positive }),
  /** Folgt einem Wert des Kerns (gauge.ts). Ob es ihn gibt und die Stufen wachsen, prüft motionChecks.ts mit eigenen Codes. */
  strict({ type: z.literal("gauge"), node: movable, read: z.string(), stops: z.array(stop), hz: positive.optional(), damping: positive.max(1).optional() })
    .refine((m) => (m.hz === undefined) === (m.damping === undefined), "„hz“ und „damping“ gibt es nur zusammen"),
]);

export const phase = strict({ part: id.optional(), rpm: positive, upSec: notNegative, downSec: notNegative, /** Bei „Bewegung verringern“ stehen ihre Bewegungen und Lampen mit `rotate` auf dem Stand bei t = 0. Klänge, Effekte und Clips laufen weiter. */ calm: z.literal("still").optional() });

export type Ease = z.infer<typeof ease>;
export type Pose = z.infer<typeof pose>;
export type Motion = z.infer<typeof motion>;
export type MotionOf<T extends Motion["type"]> = Extract<Motion, { type: T }>;
export type Phase = z.infer<typeof phase>;

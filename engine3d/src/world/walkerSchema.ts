// Schema von `walkers` in world3d/<raum>/*.json: etwas mit Beinen, das einen Weg entlangläuft. Lesbare Fassung mit allen
// Regeln: docs/vertrag/laufwerk.md. Maße der Beine stehen nicht hier, sie kommen aus den Knoten der GLB.
import { z } from "zod";
import { id, point, positive } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

const node = z.string().regex(/^(part|pivot):[a-z0-9]+(-[a-z0-9]+)*$/, "erwartet einen Knoten „pivot:<id>“ oder „part:<id>“");
const share = z.number().min(0).max(1);

const swing = strict({
  node,
  /** Eigenschwingungen je Sekunde, Dämpfung (1 = schwingt nicht nach), größter Ausschlag in Grad */
  hz: positive.max(8), damping: positive.max(1), max: positive.max(80),
  /** Schwerpunkt vom Gelenk aus, in Metern */
  arm: z.tuple([z.number(), z.number(), z.number()]).refine((a) => Math.hypot(...a) > 0.01, "„arm“ braucht mindestens 1 cm Länge"),
  /** Hängt frei und bleibt senkrecht, auch wenn sich der Körper neigt */
  hangs: z.boolean().optional(),
});

export const walker = strict({
  asset: id, body: node,
  /** Name des Beins → Anteil der Runde, um den es später dran ist */
  legs: z.record(id, share).refine((l) => Object.keys(l).length >= 3, "braucht mindestens drei Beine"),
  /** Weg im Grundriss (Einheiten) */
  path: z.array(point).min(2),
  /** Reisetempo in m/s, Anfahren und Bremsen in m/s² */
  speed: positive.max(12), accelerate: positive.optional(), brake: positive.optional(),
  /** Am ersten Punkt schon in vollem Tempo */
  moving: z.boolean().optional(),
  /** Weg je Runde aller Beine im Reisetempo (m), Anteil der Standzeit, Höhe eines Schritts (m), Einfedern der Schiene (m) */
  stride: positive, duty: z.number().min(0.5).max(0.95).optional(), lift: positive.optional(), give: z.number().min(0).max(0.2).optional(),
  /** So tief und in dieser Zeit kniet es sich hin */
  kneel: strict({ depth: positive, sec: positive }).optional(),
  swings: z.array(swing).optional(),
}).refine((w) => Object.values(w.legs).every((phase) => phase <= (w.duty ?? DUTY)), "ein Bein darf höchstens um „duty“ später dran sein, sonst beginnt der Gang mit einem Fuß in der Luft");

/** Vorgaben für alles, was fehlt */
export const DUTY = 0.58;
export const WALKER_DEFAULTS = { accelerate: 0.9, brake: 0.8, duty: DUTY, lift: 0.22, give: 0 };

/** Antrieb eines Raumteils: läuft den Weg entlang und wartet am Ende, mit `kneel` kniend. Ohne ihn steht es am Anfang. */
export const walkDrive = strict({ do: z.literal("walk"), walker: id, kneel: z.boolean().optional() });

export type WalkerDef = z.infer<typeof walker>;
/** Was die Raumteile gerade wollen, je Eintrag aus `walkers`. `kneel` gibt es nur zusammen mit `on`. */
export type WalkState = { on: boolean; kneel: boolean };

type Entry = { on: boolean; drive: { do: string } };
export function walksOf(entries: readonly Entry[]): ReadonlyMap<string, WalkState> {
  const out = new Map<string, WalkState>();
  for (const { on, drive } of entries) {
    if (drive.do !== "walk") continue;
    const { walker: name, kneel = false } = drive as z.infer<typeof walkDrive>, before = out.get(name) ?? { on: false, kneel: false };
    out.set(name, on ? { on, kneel: kneel || before.kneel } : before);
  }
  return out;
}

// Schema von `scenes` und `gives` in world3d/<raum>/szenen.json (FA-E-41): das Bild von Zwischensequenzen und Gesprächen.
// Beschreibung: docs/vertrag/szene.md. Orte in Metern des Raums, Zeiten in Sekunden. Verweise prüft features/director/scenes/check.ts.
import { z } from "zod";
import { condition } from "@engine/core/schema/condition.ts";
import { id, positive, text } from "@engine/core/schema/common.ts";
import { strict } from "./strict.ts";

const sec = z.number().min(0), vec3 = z.tuple([z.number(), z.number(), z.number()]), ground = z.tuple([z.number(), z.number(), z.number().optional()]);
/** Eine reine Zahl stünde in JSON-Objekten immer vorn, dann stimmte die Reihenfolge der Marken nicht. */
const markName = id.regex(/[a-z]/, "der Name einer Marke braucht einen Buchstaben");
const rising = (list: readonly number[]) => list.every((t, i) => i === 0 || t > list[i - 1]!);

/** Was eine Marke auslöst: eine Bedingung des Kerns, der n-te Satz einer Figur seit Beginn der Szene oder eine laufende Sequenz */
const trigger = z.union([condition, strict({ says: id, nth: positive.int().optional() }), strict({ runs: id })],
  { error: "erwartet genau einen Auslöser: eine Bedingung (flag, hasItem, not, all, any), { says, nth } oder { runs }" });
const mark = z.union([sec, strict({ when: trigger, after: sec.optional() }), strict({ mark: markName, after: sec.optional() })],
  { error: "erwartet Sekunden ab Beginn der Szene, { when, after } mit genau einem Auslöser oder { mark, after }" });
/** Marken zählen nur von Marken, die weiter oben stehen. So gibt es keinen Kreis. */
const marks = z.record(markName, mark).superRefine((all, ctx) => {
  const names = Object.keys(all);
  for (const [i, name] of names.entries()) {
    const m = all[name]!;
    if (typeof m === "object" && "mark" in m && names.indexOf(m.mark) >= i) ctx.addIssue({ code: "custom", path: [name, "mark"], message: `„${m.mark}“ muss weiter oben stehen als „${name}“` });
  }
});

const curveOf = (value: z.ZodNumber) => {
  const keys = z.array(z.tuple([sec, value]), { error: "erwartet eine Liste [[Zeit, Wert], …]" }).min(1).refine((k) => rising(k.map(([t]) => t)), "die Zeiten müssen von Punkt zu Punkt wachsen");
  return z.union([keys, strict({ mark: markName, keys })], { error: "erwartet [[Zeit, Wert], …] oder { mark, keys }, die Zeiten wachsen, Werte im erlaubten Bereich" });
};
const share = z.number().min(0).max(1);

const pathPoint = strict({ t: sec, position: vec3, target: vec3, fov: positive.max(120), blur: z.number().min(0).optional() })
  .refine((p) => p.position.some((v, i) => v !== p.target[i]), "„position“ und „target“ sind derselbe Punkt, die Kamera hat keine Richtung");
const path = z.union([
  id,
  z.array(pathPoint).min(1).refine((p) => p[0]?.t === 0, "der erste Punkt liegt bei t = 0").refine((p) => rising(p.map(({ t }) => t)), "t muss von Punkt zu Punkt wachsen"),
], { error: "erwartet den Namen einer Ansicht oder eine Liste von Punkten { t, position, target, fov, blur }, der erste bei t = 0, die Zeiten wachsen" });
const shot = strict({ mark: markName.optional(), after: sec.optional(), how: z.enum(["gleiten", "schnitt"]).optional(), sec: positive.optional(), path })
  .refine((s) => s.how !== "schnitt" || s.sec === undefined, "ein „schnitt“ hat keine Dauer „sec“");

const at = { mark: markName.optional() };
const play = z.discriminatedUnion("do", [
  /** Schrift im Bild. `at`: Beginn je Zeile, ohne `until` bleibt sie bis zum Ende der Szene */
  strict({ do: z.literal("text"), ...at, lines: z.array(text).min(1), at: z.array(sec), until: sec.optional(), /** false: ohne Lichtlinie und ohne Verlauf ins Dunkle */ line: z.boolean().optional() })
    .refine((p) => p.at.length === p.lines.length, "„at“ braucht je Zeile eine Zeit")
    .refine((p) => p.until === undefined || p.at.every((t) => t < p.until!), "„until“ liegt nach jeder Zeit in „at“"),
  /** Tür des Raums (Asset aus `doors`), 0 zu, 1 offen */
  strict({ do: z.literal("door"), ...at, door: id, open: curveOf(share) }),
  /** Körper einer Figur, `player` ist die Spielfigur. Sie geht nur in den Zeitspannen `go`. `points`: [x, z] oder [x, z, Höhe des Bodens] */
  strict({
    do: z.literal("figure"), ...at, who: id, points: z.array(ground).min(1), speed: positive.optional(),
    go: z.array(z.tuple([sec, sec])).min(1).refine((g) => g.every(([a, b]) => a < b) && rising(g.map(([a]) => a)), "jede Zeitspanne ist [von, bis], der Reihe nach").optional(),
    faces: id.optional(), /** Grad gegenüber der Richtung, in die sie im Stehen sonst schaute, positiv gegen den Uhrzeigersinn von oben */ turn: curveOf(z.number().min(-180).max(180)).optional(),
    clips: z.array(z.tuple([id, sec, sec]).refine(([, a, b]) => a < b, "ein Clip ist [Name, von, bis]")).optional(),
  }).refine((p) => p.points.length < 2 || (p.speed !== undefined && p.go !== undefined), "ab zwei Punkten braucht der Weg „speed“ und „go“"),
  /** Gibt angemeldetem Code des Spiels Zahlen (blocks.ts des Spiels) */
  strict({ do: z.literal("own"), ...at, block: id, curves: z.record(id, curveOf(z.number())) }),
]);

export const scene = strict({
  on: z.enum(["cutscene", "dialog"]), marks: marks.optional(), shots: z.array(shot).min(1),
  /** `letterbox`: 0 keine Balken, 1 sind 11 % der Bildhöhe je Balken, 1,44 ergibt 2,6 : 1 */
  look: strict({ exposure: curveOf(z.number().min(0)).optional(), letterbox: curveOf(z.number().min(0)).optional() }).optional(),
  plays: z.array(play).optional(),
  /** false: Knöpfe und Inventar weg, Sprechblasen bleiben */
  ui: z.boolean().optional(),
  /** Sekunden zurück zur Folgekamera, 0 schneidet. Ohne Angabe rechnet die Engine die Dauer oder schneidet. `stay`: Endet damit das Spiel, bleibt das letzte Bild. */
  back: z.union([sec, z.literal("stay")], { error: "erwartet Sekunden oder „stay“" }).optional(),
});

const hand = z.enum(["links", "rechts"]);
/** Übergabe eines Gegenstands von Hand zu Hand. Sie hängt am Spielstand, nicht an einer Szene. Ohne `to` und `given` trägt `from` ihn nur, solange `held` gilt. */
export const give = strict({
  asset: id, from: id, to: id.optional(), /** ein Paar: [Geber, Nehmer] */ hands: z.union([z.literal("beide"), hand, z.tuple([hand, hand])], { error: "erwartet „beide“, „links“, „rechts“ oder ein Paar [Geber, Nehmer] aus „links“ und „rechts“" }),
  held: condition.optional(), /** Der Geber streckt ihn schon hin, bevor `given` gilt. */ offers: condition.optional(), given: condition.optional(),
  stowed: z.union([sec, condition], { error: "erwartet Sekunden nach „given“ oder eine Bedingung" }).optional(),
  /** Wer ihn hält, hebt ihn, solange `when` gilt, auf `to` Meter über dem Boden, eine Armlänge vor sich. `ms` dauert der Weg hinauf und hinab. */
  raise: strict({ when: condition, to: z.number().min(0.8).max(1.8), ms: positive }).optional(),
}).refine((g) => g.from !== g.to, "„from“ und „to“ sind dieselbe Figur. Trägt sie ihn nur, entfallen „to“ und „given“")
  .refine((g) => (g.to === undefined) === (g.given === undefined), "„to“ und „given“ gehören zusammen: beide angeben oder beide weglassen")
  .refine((g) => g.to !== undefined || (g.held !== undefined && g.stowed === undefined), "ohne „to“ braucht es „held“, und „stowed“ entfällt: Gilt „held“ nicht mehr, wird er eingesteckt")
  .refine((g) => g.to !== undefined || !Array.isArray(g.hands), "ein Paar in „hands“ braucht „to“")
  .refine((g) => g.offers === undefined || (g.to !== undefined && g.held !== undefined), "„offers“ braucht „to“ und „held“: Hinstrecken kann nur, wer ihn schon hält");

export type Scene = z.infer<typeof scene>;
export type SceneShot = Scene["shots"][number];
export type Mark = z.infer<typeof mark>;
export type Trigger = z.infer<typeof trigger>;
export type Curve = z.infer<ReturnType<typeof curveOf>>;
export type Play = NonNullable<Scene["plays"]>[number];
export type PlayOf<T extends Play["do"]> = Extract<Play, { do: T }>;
export type Give = z.infer<typeof give>;

/** Kürzeste Rückfahrt ohne Angabe (s), die wirkliche Dauer rechnet features/director/scenes/back.ts */
export const BACK_SEC = 2;
/** Dauerte sie länger (s), schneidet die Kamera, außer das Bild ist fast dasselbe */
export const BACK_MOST = 6;
/** Marke einer Kurve oder die ihres Bausteins, dazu die Punkte */
export const curveAt = (curve: Curve, mark?: string): { mark: string | undefined; keys: readonly (readonly [number, number])[] } => (Array.isArray(curve) ? { mark, keys: curve } : curve);
/** Flag, das ab einer Marke bis zum Ende der Szene gilt. Es steht nie im Spielstand. */
export const markFlag = (scene: string, mark: string) => `szene.${scene}.${mark}`;

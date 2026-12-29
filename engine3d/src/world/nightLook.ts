// Aussehen der drei Stufen aus world3d/figurenlook/stufen.json und die Stufe einer Figur aus ihren Angaben
// (`acquaintance` in world3d/figuren/<id>.json) und dem Spielstand. Ohne Browser, die Prüfung liest dieselben Schemata.
import { z } from "zod";
import { condition } from "@engine/core/schema/condition.ts";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { GLOW_COLORS, type GlowName } from "../materials/names.ts";
import type { StageLook, StageName } from "../materials/night.ts";

const share = z.number().min(0).max(1), amount = z.number().min(0), positive = z.number().positive(), hex = z.string().regex(/^#[0-9a-f]{6}$/, "Farbe ist #rrggbb");
const stage = z.strictObject({
  /** Hellster und dunkelster Ton des Stoffs */ cap: hex, black: hex,
  /** 1: glatte Gestalt ohne Falten, Schatten und Kleidung, 0: die echte Form */ smooth: share,
  /** Licht, bei dem die halbe Helligkeit erreicht ist, und Steilheit der Kurve. Klein und steil heißt mehr Kontrast. */ half: positive, curve: positive,
  /** Farbe, die der Stoff vom Licht des Raums annimmt */ hue: share,
  /** Formlicht von links oben vor der Figur */ fill: amount,
  /** Lichtkante aus Lampen hinter der Figur: Stärke, Schärfe, größte Helligkeit */ rim: amount, rimSharp: positive, rimCap: positive,
  /** Licht der Augen auf Gesicht und Schultern: Stärke, größte Helligkeit */ soul: amount, soulCap: positive,
}) satisfies z.ZodType<StageLook>;
const stages = z.strictObject({ fremd: stage, angesprochen: stage, bekannt: stage }) satisfies z.ZodType<Record<StageName, StageLook>>;

export const nightLookSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** Der Wandel läuft als Welle von den Augen zu den Füßen: Verzögerung und Dauer je Schritt (s), Breite, Licht der Vorderkante */
  wave: z.strictObject({ delay: amount, seconds: z.tuple([positive, positive]), soft: positive, glow: amount }),
  /** Augenpunkte der Fremden. Abstand und Größe als Anteil der Kopfbreite, Stärke des Glimmens, langsames Atmen */
  eyes: z.strictObject({ spacing: share, size: share, glow: amount, breath: z.strictObject({ depth: share, seconds: positive }) }),
  /** Augen, Brille und Abzeichen flammen beim Ansprechen so viel stärker auf */
  flash: amount,
  stages,
  /** Rückwurf je Netz oder Material, gilt bei „gut bekannt“. Der Name des Netzes geht vor. */
  tones: z.record(z.string(), share),
});
export type NightLook = z.infer<typeof nightLookSchema>;

/** Seelenfarbe: eine der Palette oder die eigene einer gelieferten Figur. */
const glow = z.enum(Object.keys(GLOW_COLORS).map((c) => `leuchten-${c}`) as [GlowName, ...GlowName[]]);
/** Bekanntschaft einer Figur. Ohne Bedingungen ist sie immer gut bekannt. */
export const acquaintanceSchema = z.strictObject({
  /** Seelenfarbe: Augenpunkte und Licht auf dem Gesicht */ soul: z.union([glow, hex]),
  /** Andere Leuchtfarbe nach dem Spielstand: Der erste Eintrag mit erfüllter Bedingung gilt, sonst `soul`. Geht nur, wenn `soul` eine eigene Farbe ist (soulIssues.ts). `glint`: Glanz der Augen, 0 ist keiner, ohne Angabe 1. */
  souls: z.array(z.strictObject({ if: condition, soul: hex, glint: share.optional() })).min(1).optional(),
  /** Angesprochen und gut bekannt, sobald die Bedingung gilt */ met: condition.optional(), known: condition.optional(),
  /** Leuchtende Netze, die auch bei Fremden zu sehen sind, weil das Spiel sie braucht */ keep: z.array(z.string()).optional(),
});
export type Acquaintance = z.infer<typeof acquaintanceSchema>;

/** Der Eintrag, der gilt */
const entryOf = (soul: string, souls: NonNullable<Acquaintance["souls"]>, state: WorldState) => (soul.startsWith("#") ? souls.find((s) => evalCondition(s.if, state)) : undefined);
/** Leuchtfarbe, die in diesem Spielstand gilt. Farben der Palette sind eigene Materialien und bleiben fest. */
export function soulOf({ soul, souls = [] }: Pick<Acquaintance, "soul" | "souls">, state: WorldState): string {
  return entryOf(soul, souls, state)?.soul ?? soul;
}

/** Glanz der Augen in diesem Spielstand, 0 bis 1. Er steht im selben Eintrag wie die Farbe. */
export function glintOf({ soul, souls = [] }: Pick<Acquaintance, "soul" | "souls">, state: WorldState): number {
  return entryOf(soul, souls, state)?.glint ?? 1;
}

/** 0 fremd, 1 angesprochen, 2 gut bekannt */
export function stageOf({ met, known }: Pick<Acquaintance, "met" | "known">, state: WorldState): 0 | 1 | 2 {
  if (known === undefined && met === undefined) return 2;
  return known !== undefined && evalCondition(known, state) ? 2 : met !== undefined && evalCondition(met, state) ? 1 : 0;
}

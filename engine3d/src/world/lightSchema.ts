// Schema von lights.json: `lights` mit den Lampen und `look` für Licht und Bild des ganzen Raums. Werte und Regeln: docs/vertrag/licht.md.
import { z } from "zod";
import { color, id, positive } from "@engine/core/schema/common.ts";
import { carried, CARRIED_RULE, carriedFits } from "./carriedRule.ts";
import { ROLES } from "./palettes.ts";
import { strict } from "./strict.ts";

const number = z.number(), notNegative = number.min(0), share = number.min(0).max(1), vec3 = z.tuple([number, number, number]);
const lightNode = z.string().regex(/^light:[a-z0-9]+(-[a-z0-9]+)*$/, "Knotenname beginnt mit „light:“, danach Kleinbuchstaben, Ziffern, Bindestrich");

export const light = strict({
  type: z.enum(["sun", "spot", "point"]), node: lightNode.optional(), position: vec3.optional(), target: vec3.optional(),
  color, intensity: notNegative, range: positive.optional(), angle: positive.optional(), shadow: z.enum(["static", "dynamic"]).optional(),
  flicker: strict({ hz: positive, depth: share }).optional(),
  /** Bewegung (spin oder geared), mit der sich das Licht dreht */
  rotate: id.optional(),
  // Ab hier Licht und Bild (features/light/values.ts, dort steht auch, was die Werte bedeuten).
  decay: positive.optional(), soft: share.optional(), radius: notNegative.optional(),
  bake: z.enum(["bounce", "full", "none"]).optional(), bakeGain: positive.optional(),
  roomOnly: z.literal(true).optional(), standIn: z.literal(true).optional(), bakedOnly: z.literal(true).optional(),
  /** Was die Lampe in der Farbwelt ist (palettes.ts). Ohne Rolle bleibt sie in jeder gleich */
  role: z.enum(ROLES).optional(),
  /** Nur für Figuren, nicht für Möbel und Wände */
  figures: z.literal(true).optional(),
  /** Schaltbare Schicht der Lichtdatei */
  layer: id.optional(),
  /** Halbe Kantenlänge (m) des Schattenkastens einer Sonne, Vorgabe 6,2 */
  box: positive.optional(),
  /** Beginn der Schattenkarte eines Kegels (m ab Lampe), Vorgabe 0,5 */
  near: positive.optional(),
  /** Knoten mit dem Farbbild einer bunten Scheibe, durch die diese Lampe scheint. Nur am Hauptlicht und nur für „spot“ (lightIssues.ts) */
  glass: z.string().regex(/^anchor:[a-z0-9]+(-[a-z0-9]+)*$/, "erwartet „anchor:<name>“, den Knoten mit dem Farbbild der Scheibe").optional(),
  /** Scheint aus derselben Öffnung wie diese Lampe: Ort, Ziel und Schatten kommen von ihr, nur Farbe und Stärke sind eigen. Mit eigenem `position` und `target` ist sie ein weiterer Stand derselben Sonne */
  with: id.optional(),
  /** Löst diese Lampe ab: Solange sie an ist, gehört ihr deren Platz mit Schatten, und die andere ist aus */
  seat: id.optional(), /** Hängt an dieser Übergabe aus `gives` und wandert mit ihr */ carried: carried.optional(),
  /** Nur mit `with` oder `seat`: wie stark ihre Lichtbahn gegen die der anderen Lampe ist, Vorgabe 1 */
  shaft: share.optional(),
}).refine((l) => l.layer === undefined || l.bake !== "none", "„layer“ braucht gebackenes Licht, also „bake“ nicht „none“")
  .refine((l) => [l.node, l.position ?? l.with].filter((v) => v !== undefined).length === 1, "braucht genau eins von „node“, „position“ und „with“")
  .refine((l) => l.with === undefined || (l.layer !== undefined && l.shadow === undefined), "„with“ braucht „layer“ und nimmt „shadow“ von der anderen Lampe").refine((l) => l.with === undefined || (l.position === undefined && l.target === undefined) || (l.type === "sun" && l.position !== undefined && l.target !== undefined && l.bake !== "full"), "„with“ mit eigenem Ort ist ein weiterer Stand der Sonne: nur für „sun“, mit „position“ und „target“, nicht ganz gebacken")
  .refine((l) => l.seat === undefined || (l.type === "spot" && l.with === undefined && l.layer !== undefined && l.shadow === undefined && l.figures === undefined && l.target !== undefined && l.bake !== "full"), "„seat“ braucht einen „spot“ mit „layer“ und „target“, ohne „with“, „shadow“ und „figures“, nicht ganz gebacken")
  .refine((l) => l.shaft === undefined || l.with !== undefined || l.seat !== undefined, "„shaft“ gibt es nur mit „with“ oder „seat“")
  .refine((l) => l.box === undefined || (l.type === "sun" && l.shadow !== undefined), "„box“ gibt es nur für „sun“ mit „shadow“")
  .refine((l) => l.near === undefined || (l.type === "spot" && l.shadow !== undefined && l.near < (l.range ?? Infinity)), "„near“ gibt es nur für „spot“ mit „shadow“ und kleiner als „range“").refine(carriedFits, CARRIED_RULE);

const ambient = strict({ sky: color, ground: color, intensity: notNegative });
/** Licht und Bild eines Raums, höchstens einmal, in `lights.json`. Raumlampen dazu stehen unter `lights`. */
export const look = strict({
  /** Farbwelt, in der die Lampen dieses Raums geschrieben und gebacken sind. Fehlt sie, wird nichts umgerechnet */
  palette: id.optional(),
  ambient,
  /** Gebackenes Licht (tools/licht) */
  baked: strict({ ambient: ambient.optional(), open: share.optional(), reach: positive.optional(), bounceTint: share.optional(), bounceGain: positive.optional() }).optional(),
  /** Solange die Lampe `by` an ist (Nacht), gehen alle Lampen ohne eigene Schicht und die gebackene Ruhe auf den Anteil `to` zurück. */
  dim: strict({ by: id, to: share }).optional(),
  /** Aufnahmepunkt der Spiegelungen */
  environment: strict({ from: vec3, intensity: notNegative }),
  /** Lichtbahn durch ein Fenster: Mitte der Unterkante, Breite, Scheiben, Abstand und Dicke der Streben (m), Stärke und Farbe */
  shaft: strict({ at: vec3, width: positive, panes: positive.int(), gap: notNegative, thick: positive, strength: notNegative, color }).optional(),
  picture: strict({ exposure: positive, bloom: notNegative, godrays: notNegative, haze: color, vignette: share, occlusion: share }),
});

export type Light = z.infer<typeof light>;
export type Look = z.infer<typeof look>;

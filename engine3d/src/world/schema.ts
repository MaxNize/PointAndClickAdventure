// Schema von world3d/<raum>/*.json. Winkel in Grad, Längen in Metern, Drehsinn wie in three:
// positiv = gegen den Uhrzeigersinn, von vorn (+Z) gesehen. `base.json` trägt Rahmen und Asset-Liste, jedes weitere
// Fragment nur Einträge. Zusammengesetzt wird in room3d.ts, Verweise prüft roomChecks.ts.
import { z } from "zod";
import { condition } from "@engine/core/schema/condition.ts";
import { id, point, positive } from "@engine/core/schema/common.ts";
import { GLOW_COLORS, type GlowName } from "../materials/names.ts";
import { annex, type Annex } from "./annexSchema.ts"; import { boardLook } from "./boardSchema.ts"; import { epilogLook } from "./epilogSchema.ts";
import { dissolve, dissolveDrive } from "./dissolveSchema.ts"; import { shade } from "./shadeSchema.ts"; import { emitter } from "./emitterSchema.ts";
import { floorArea, floorFinish, ring, type FloorFinish } from "./floorSchema.ts";
import { greyList } from "./greySchema.ts";
import { light, look, type Look } from "./lightSchema.ts";
import { motion, phase } from "./motionSchema.ts";
import { anyNode, movable, node } from "./nodeSchema.ts";
import { open, passages, type Passage } from "./passageSchema.ts"; import { rest } from "./restSchema.ts";
import { isConvex } from "./roomShape.ts"; import { give, scene } from "./sceneSchema.ts";
import { strict } from "./strict.ts"; import { timingView } from "./timingSchema.ts";
import { walkDrive, walker } from "./walkerSchema.ts";

const number = z.number();
const notNegative = number.min(0);
export const share = number.min(0).max(1);
const vec3 = z.tuple([number, number, number]);

/**
 * Dauer von etwas, das kommt und geht. `offMs`: eigene Dauer für den Rückweg, Vorgabe `ms`. `forMs`: Geht so lange nach dem
 * Einschalten von selbst zurück. Es beginnt nur beim Wechsel von aus nach an, nach Laden und Betreten also nicht noch einmal.
 */
const pulseFields = { ms: notNegative, offMs: notNegative.optional(), forMs: positive.optional() };

const drive = z.discriminatedUnion("do", [
  strict({ do: z.literal("show"), node: movable, fadeMs: notNegative.optional() }),
  strict({ do: z.literal("motion"), motion: id }),
  strict({ do: z.literal("pose"), motion: id }),
  strict({
    do: z.literal("glow"), node: movable, on: notNegative, off: notNegative, ms: notNegative,
    /** eigene Dauer für das Verlöschen, Vorgabe `ms` */
    offMs: notNegative.optional(),
    /** gleichmäßiges Pulsieren bzw. unruhiges Flackern: Anteil `depth` geht im Tal verloren */
    pulse: strict({ hz: positive, depth: share }).optional(),
    flicker: strict({ hz: positive, depth: share }).optional(),
  }),
  strict({ do: z.literal("emit"), emitter: id }),
  /** Ohne `ms` hat die Lampe die Rampe vom ersten `glow` desselben Teils, sonst 0,3 s */
  strict({ do: z.literal("light"), light: id, ms: notNegative.optional(), offMs: notNegative.optional() }),
  strict({ do: z.literal("sound"), sound: id }),
  /** Clip aus der GLB: `hold` hält das Ende und läuft beim Ausschalten zurück, `loop` läuft durch, `once` einmal je Einschalten. */
  strict({ do: z.literal("clip"), asset: id, clip: id, mode: z.enum(["hold", "loop", "once"]) }),
  walkDrive,
  // Ab hier Bildstimmung, Verwandlung und Flüssigkeit, siehe docs/effekte.md.
  /** Bildstimmung aus world3d/effekte/stimmungen.json, `share` ist ihr Anteil am Bild (Vorgabe 1). */
  strict({ do: z.literal("mood"), mood: id, share: share.optional(), ...pulseFields }),
  /** Verwandlung aus `changes` dieses Raums, die Dauer steht dort. */
  strict({ do: z.literal("change"), change: id }), /** nur in effekte.json */ dissolveDrive,
  /** Flüssigkeit aus `liquids` dieses Raums: Füllstand, Anteil der zweiten Farbe, Umrühren. Was fehlt, bleibt. */
  strict({ do: z.literal("liquid"), liquid: id, fill: share.optional(), mix: share.optional(), stir: share.optional(), ...pulseFields })
    .refine((d) => d.fill !== undefined || d.mix !== undefined || d.stir !== undefined, "braucht „fill“, „mix“ oder „stir“"),
]);

/** So reagiert eine Flüssigkeit auf Bewegung: Eigenfrequenz, Dämpfung (1 = schwingt nicht nach), größte Neigung in Grad. */
const slosh = strict({ hz: positive, damping: positive.max(1), max: positive.max(45) });
/** `kugel`: Das Netz ist ein Stück einer Kugel um `node` und dreht sich nur. `schnitt`: Das Netz ist das ganze Innere, über dem Spiegel fällt es weg. */
const shape = z.enum(["kugel", "schnitt"]);
/** Das Netz der Flüssigkeit ist das einzige unter `node`. */
const liquid = strict({
  node: movable, shape, /** Vorgabe 1 */ fill: share.optional(), slosh,
  /** Farbe, zu der der Antrieb `mix` mischt */ second: z.enum(Object.keys(GLOW_COLORS).map((c) => `leuchten-${c}` as GlowName)).optional(),
});

const changeFields = {
  /** Stoff aus world3d/effekte/verwandlungen.json */
  to: id,
  /** Hier beginnt es: ein bis vier Knoten irgendwo im Raum, oder von oben, oder von unten. */
  from: z.union([z.enum(["oben", "unten"]), z.array(anyNode).min(1).max(4)], { error: "erwartet „oben“, „unten“ oder eine Liste mit ein bis vier Knoten" }),
  /** So weit kommt es (m), Vorgabe: über das Ganze */
  reach: positive.optional(),
  sec: positive, /** Dauer des Rückwegs, Vorgabe `sec` */ backSec: positive.optional(), sparks: z.boolean().optional(),
};
/** Was sich verwandelt: ein ganzes Asset oder ein Teil davon. */
const change = strict({ asset: id.optional(), node: movable.optional(), ...changeFields })
  .refine((c) => (c.asset === undefined) !== (c.node === undefined), "braucht genau eins von „asset“ und „node“");

/** Dasselbe an einer Figur (world3d/figuren/<id>.json). Netz und Gelenk heißen dort, wie die GLB sie nennt. Beides darf fehlen. */
export const figureEffects = {
  liquids: z.array(strict({
    mesh: z.string(), node: z.string(), shape, slosh,
    /** In diesen Clips bleibt die von Hand animierte Bewegung stehen, in allen anderen wird sie gerechnet. */ keepClips: z.array(z.string()).optional(),
    /** Leuchtet heller, solange `when` gilt, mit `forMs` nur so lange */
    swell: strict({ when: condition, to: positive, ...pulseFields }).optional(),
  })).optional(),
  changes: z.record(id, strict(changeFields)).optional(),
};

/** Das Geräusch als Text im Bild (features/sound/captions), solange es klingt und `when` gilt. `loud`: 1 leise, 3 laut */
const caption = strict({ text: z.string().max(60).regex(/^\S(.*\S)?$/, "leer oder mit Leerzeichen am Rand"), loud: z.union([z.literal(1), z.literal(2), z.literal(3)]), when: condition.optional() });
/** Klangbaustein `sound` aus features/sound. Mit `phase` und `at` erklingt er je Umdrehung an diesen Stellen. */
const sound = strict({
  sound: id, node: anyNode.optional(), gain: notNegative, loop: z.boolean().optional(), phase: id.optional(), at: z.array(share).min(1).optional(), caption: caption.optional(),
}).refine((s) => s.at === undefined || s.phase !== undefined, "„at“ braucht eine „phase“");

/**
 * Ansicht in raumlokalen Metern. `standard` ist die Standardkamera des Raums und steht in base.json, nur sie braucht
 * `follow`: Bis `deadZone` seitlich von `center` steht sie, darüber gleitet sie mit `factor` mit. Mit `ahead` fährt sie
 * nach hinten, sobald Lio bei z < `from` steht, mit `target` fährt der Blickpunkt mit. Negativ ist `from` nur in der Ansicht
 * eines Anbaus (annexIssues.ts).
 */
const camera = strict({
  position: vec3, target: vec3, fov: positive.max(120), focus: positive.optional(),
  /** Nahe Ansicht: Sie löst die Standardansicht ab, solange `when` gilt und Lio an einem der Hotspots `at` steht oder dorthin geht (features/director/nearView.ts). */
  near: strict({ when: condition, at: z.array(id).min(1).optional() }).optional(),
  follow: strict({ center: number, deadZone: notNegative, factor: share, ahead: strict({ from: number, factor: share, target: z.boolean().optional() }).optional() }).optional(),
});

const hotspotFields = { node: node("hotspot"), lookAt: anyNode.optional(), grip: node("anchor").optional(), closeup: id.optional() };

/** Alle Abschnitte mit benannten Einträgen. Jedes Fragment darf jeden Abschnitt füllen, jeden Schlüssel aber nur einmal. */
export const SECTIONS = ["hotspots", "parts", "phases", "signals", "motions", "lights", "emitters", "cameras", "sounds", "actors", "changes", "dissolves", "shades", "covers", "liquids", "walkers", "scenes", "gives", "rests", "boards", "epilogs", "timings"] as const;
export type Section = (typeof SECTIONS)[number];

const entries = {
  // In einem Fragment sind alle Felder eines Hotspots frei: base.json nennt den Knoten, das Asset-Paket Griff und Blick.
  hotspots: z.record(id, strict({ ...hotspotFields, node: hotspotFields.node.optional() })).optional(),
  parts: z.record(id, strict({ drives: z.array(drive), pair: id.optional() })
    .refine((p) => p.drives.length > 0 || p.pair !== undefined, "leere „drives“ sind nur mit „pair“ erlaubt")).optional(),
  phases: z.record(id, phase).optional(),
  signals: z.record(id, strict({ when: condition, drives: z.array(drive).min(1) })).optional(),
  motions: z.record(id, motion).optional(),
  lights: z.record(id, light).optional(),
  emitters: z.record(id, emitter).optional(),
  cameras: z.record(id, camera).optional(),
  sounds: z.record(id, sound).optional(),
  /** Figur aus room.json: welchen Clip sie in diesem Raum statt `idle` oder `talk` zeigt. Der erste mit erfülltem `when` gilt. */
  actors: z.record(id, strict({ clips: z.array(strict({ for: z.enum(["idle", "talk"]), clip: id, when: condition.optional() })).min(1) })).optional(),
  changes: z.record(id, change).optional(), /** nur in effekte.json */ dissolves: z.record(id, dissolve).optional(), shades: z.record(id, shade).optional(),
  /** Kulissen, die einander ganz verdecken, vorderste zuerst (applyDrives.ts), nur in effekte.json */ covers: z.record(id, z.array(movable).min(2).refine((l) => new Set(l).size === l.length, "nennt einen Knoten zweimal")).optional(), liquids: z.record(id, liquid).optional(),
  walkers: z.record(id, walker).optional(), /** nur in szenen.json */ scenes: z.record(id, scene).optional(), gives: z.record(id, give).optional(), boards: z.record(id, boardLook).optional(), epilogs: z.record(id, epilogLook).optional(), timings: z.record(id, timingView).optional(), rests: z.record(id, rest).optional(),
};
/** Grundstimmung des Raums aus world3d/effekte/stimmungen.json, höchstens einmal */
const mood = id.optional();

const asset = strict({ id, at: point.optional(), elevation: number.optional(), rotationY: number.optional(), fade: z.boolean().optional(), grey: greyList.optional() });

export const frame = strict({
  position: vec3, rotationY: number, height: positive,
  /** Raumfläche in Einheiten des Grundrisses, Vorgabe 1920 × 1080 */
  outline: ring.refine((r) => isConvex(r as [number, number][]), "der Umriss muss konvex sein").optional(),
  /** Die erste passende Fläche gilt, daneben liegt der Boden auf 0. */
  floor: z.array(floorArea).min(1).optional(),
  open: open.optional(),
});

/**
 * Tür an einem Ausgang: Asset des Türpaars, `leaf` ist der Winkel des offenen Flügels. `open`: steht immer offen.
 * `side` nur im Raum vor der Tür: Seite, auf der die Kamera zu ihr kommt (1 rechts, −1 links, von vorn gesehen).
 */
const door = strict({ asset: id, leaf: number, open: z.boolean().optional(), side: z.union([z.literal(1), z.literal(-1)]).optional(), /** nur für den Weg aus diesem Raum hinaus */ how: z.literal("schnitt").optional() });

export const fragmentSchema = strict({ schemaVersion: z.literal(1), look: look.optional(), mood, floor: floorFinish.optional(), ...entries });
export const baseSchema = strict({ schemaVersion: z.literal(1), id, frame, assets: z.array(asset).min(1), doors: z.record(id, door).optional(), passages, annex: z.record(id, annex).optional(), look: look.optional(), mood, floor: floorFinish.optional(), ...entries });

export type Vec3 = z.infer<typeof vec3>;
export type Drive = z.infer<typeof drive>;
export type ClipDrive = Extract<Drive, { do: "clip" }>;
export type ClipMode = ClipDrive["mode"];
export type { Emitter } from "./emitterSchema.ts";
export type SoundDef = z.infer<typeof sound>;
export type RoomCamera = z.infer<typeof camera>; export type DoorDef = z.infer<typeof door>;
export type { Annex } from "./annexSchema.ts";
export type { FloorArea, FloorFinish } from "./floorSchema.ts";
export type { Light, Look } from "./lightSchema.ts";
export type { Ease, Motion, MotionOf, Phase, Pose } from "./motionSchema.ts";
/** Eine Flüssigkeit im Raum oder an einer Figur, dort mit `mesh` und dem Gelenk als `node` (src/world/liquids.ts) */
export type LiquidDef = z.infer<typeof liquid> & { mesh?: string };
export type FigureLiquid = NonNullable<z.infer<(typeof figureEffects)["liquids"]>>[number];
export type ChangeDef = z.infer<typeof change>;
export type AssetPlacement = z.infer<typeof asset>;
export type HotspotDef = { node: string; lookAt?: string; grip?: string; closeup?: string };
type Filled<K extends keyof typeof entries> = NonNullable<z.infer<(typeof entries)[K]>>;

export type Room3D = {
  schemaVersion: 1;
  id: string;
  frame: z.infer<typeof frame>;
  assets: AssetPlacement[];
  doors: Record<string, DoorDef>;
  /** Zielraum → Wechsel dorthin ohne Tür */
  passages: Record<string, Passage>;
  /** nur vorhanden, wenn base.json einen nennt */
  annex?: Record<string, Annex>;
  hotspots: Record<string, HotspotDef>;
  /** Fehlt bei Räumen, die noch das Graukastenlicht haben */
  look?: Look;
  mood?: string;
  /** Fehlt bei allen Räumen, deren Boden nicht poliert ist */
  floor?: FloorFinish;
} & { [K in Exclude<Section, "hotspots">]: Filled<K> };

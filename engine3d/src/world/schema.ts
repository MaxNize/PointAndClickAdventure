// Schema von world3d/<raum>/*.json. Winkel in Grad, Längen in Metern, Drehsinn wie in three:
// positiv = gegen den Uhrzeigersinn, von vorn (+Z) gesehen. `base.json` trägt Rahmen und Asset-Liste, jedes weitere
// Fragment nur Einträge. Zusammengesetzt wird in room3d.ts, Verweise prüft roomChecks.ts.
import { z } from "zod";
import { condition } from "@engine/core/schema/condition.ts";
import { color, id, point, positive } from "@engine/core/schema/common.ts";
import { GLOW_COLORS, type GlowName } from "../materials/names.ts";
import { greyList } from "./greySchema.ts";
import { isConvex } from "./roomShape.ts";
import { strict } from "./strict.ts";

export const NODE_KINDS = ["part", "hotspot", "pivot", "emit", "light", "anchor"] as const;
type NodeKind = (typeof NODE_KINDS)[number];
/** Knotenname mit Präfix, wie er in `userData.name` der GLB steht. */
const node = (...kinds: NodeKind[]) => z.string().regex(new RegExp(`^(${kinds.join("|")}):[a-z0-9]+(-[a-z0-9]+)*$`),
  `Knotenname beginnt mit ${kinds.map((k) => `„${k}:“`).join(" oder ")}, danach Kleinbuchstaben, Ziffern, Bindestrich`);
const anyNode = node(...NODE_KINDS);
const movable = node("part", "pivot");

const number = z.number();
const notNegative = number.min(0);
export const share = number.min(0).max(1);
const vec3 = z.tuple([number, number, number]);
const ease = z.enum(["linear", "in", "out", "inOut"]);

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
  // Ab hier Bildstimmung, Verwandlung und Flüssigkeit, siehe docs/effekte.md.
  /** Bildstimmung aus world3d/effekte/stimmungen.json, `share` ist ihr Anteil am Bild (Vorgabe 1). */
  strict({ do: z.literal("mood"), mood: id, share: share.optional(), ...pulseFields }),
  /** Verwandlung aus `changes` dieses Raums, die Dauer steht dort. */
  strict({ do: z.literal("change"), change: id }),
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

/** Abweichung von der Ruhelage: x, y, z in Metern, rx, ry, rz in Grad, scale und sy (nur die Höhe) als Faktor. */
const pose = strict({
  x: number.optional(), y: number.optional(), z: number.optional(),
  rx: number.optional(), ry: number.optional(), rz: number.optional(), scale: positive.optional(), sy: positive.optional(),
});

/** t = Anteil einer Umdrehung der Phase, v = Meter (x, y), Grad (rx, rz) oder Faktor der Höhe (sy). `ease` gilt für den Weg zu diesem Punkt hin. */
const cycleKeys = z.array(z.union([z.tuple([share, number]), z.tuple([share, number, ease])],
  { error: "Punkt ist [t, v] oder [t, v, ease] mit t von 0 bis 1 und ease linear, in, out oder inOut" })).min(2)
  .refine((k) => k.every((p, i) => i === 0 || p[0] > k[i - 1]![0]), "t muss von Punkt zu Punkt wachsen")
  .refine((k) => k[0]![0] === 0, "der erste Punkt liegt bei t = 0")
  .refine((k) => k.at(-1)![1] === k[0]![1], "der letzte Wert muss gleich dem ersten sein, sonst springt die Bewegung");

const motion = z.discriminatedUnion("type", [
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
]);

const light = strict({
  type: z.enum(["sun", "spot", "point"]), node: node("light").optional(), position: vec3.optional(), target: vec3.optional(),
  color, intensity: notNegative, range: positive.optional(), angle: positive.optional(), shadow: z.enum(["static", "dynamic"]).optional(),
  flicker: strict({ hz: positive, depth: share }).optional(),
  /** Bewegung (spin oder geared), mit der sich das Licht dreht */
  rotate: id.optional(),
  // Ab hier Licht und Bild (features/light/values.ts, dort steht auch, was die Werte bedeuten).
  decay: positive.optional(), soft: share.optional(), radius: notNegative.optional(),
  bake: z.enum(["bounce", "full", "none"]).optional(), bakeGain: positive.optional(),
  roomOnly: z.literal(true).optional(), standIn: z.literal(true).optional(), bakedOnly: z.literal(true).optional(),
  /** Nur für Figuren, nicht für Möbel und Wände */
  figures: z.literal(true).optional(),
  /** Schaltbare Schicht der Lichtdatei */
  layer: id.optional(),
  /** Halbe Kantenlänge (m) des Schattenkastens einer Sonne, Vorgabe 6,2 */
  box: positive.optional(),
  /** Beginn der Schattenkarte eines Kegels (m ab Lampe), Vorgabe 0,5 */
  near: positive.optional(),
  /** Scheint aus derselben Öffnung wie diese Lampe: Ort, Ziel und Schatten kommen von ihr, nur Farbe und Stärke sind eigen */
  with: id.optional(),
  /** Löst diese Lampe ab: Solange sie an ist, gehört ihr deren Platz mit Schatten, und die andere ist aus */
  seat: id.optional(),
  /** Nur mit `with` oder `seat`: wie stark ihre Lichtbahn gegen die der anderen Lampe ist, Vorgabe 1 */
  shaft: share.optional(),
}).refine((l) => l.layer === undefined || l.bake !== "none", "„layer“ braucht gebackenes Licht, also „bake“ nicht „none“")
  .refine((l) => [l.node, l.position, l.with].filter((v) => v !== undefined).length === 1, "braucht genau eins von „node“, „position“ und „with“")
  .refine((l) => l.with === undefined || (l.layer !== undefined && l.shadow === undefined && l.target === undefined), "„with“ braucht „layer“ und nimmt „target“ und „shadow“ von der anderen Lampe")
  .refine((l) => l.seat === undefined || (l.type === "spot" && l.with === undefined && l.layer !== undefined && l.shadow === undefined && l.figures === undefined && l.target !== undefined && l.bake !== "full"), "„seat“ braucht einen „spot“ mit „layer“ und „target“, ohne „with“, „shadow“ und „figures“, nicht ganz gebacken")
  .refine((l) => l.shaft === undefined || l.with !== undefined || l.seat !== undefined, "„shaft“ gibt es nur mit „with“ oder „seat“")
  .refine((l) => l.box === undefined || (l.type === "sun" && l.shadow !== undefined), "„box“ gibt es nur für „sun“ mit „shadow“")
  .refine((l) => l.near === undefined || (l.type === "spot" && l.shadow !== undefined && l.near < (l.range ?? Infinity)), "„near“ gibt es nur für „spot“ mit „shadow“ und kleiner als „range“");

const ambient = strict({ sky: color, ground: color, intensity: notNegative });
/** Licht und Bild eines Raums, höchstens einmal, in `lights.json`. Raumlampen dazu stehen unter `lights`. */
const look = strict({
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

const emitter = strict({
  effect: z.enum(["sparks", "steam", "embers", "flame", "candle", "dust", "drip", "squeak", "water", "firework", "heat"]), node: node("emit", "anchor"), rate: notNegative,
  /** nur für `water` und `firework`, dort die Farbe von Strahl oder Blüte */
  color: color.optional(),
  /** nur für `heat`: Breite und Höhe der flimmernden Luft in m, raumlokaler Versatz vom Knoten, Anteil, der auch ohne Antrieb bleibt */
  size: z.tuple([positive, positive]).optional(), offset: vec3.optional(), rest: share.optional(),
  phase: id.optional(), burst: strict({ at: share, count: positive }).optional(),
}).refine((e) => e.burst === undefined || e.phase !== undefined, "„burst“ braucht eine „phase“")
  .refine((e) => e.color === undefined || e.effect === "water" || e.effect === "firework", "„color“ gibt es nur für „water“ und „firework“")
  .refine((e) => e.effect === "heat" || (e.size ?? e.offset ?? e.rest) === undefined, "„size“, „offset“ und „rest“ gibt es nur für „heat“")
  .refine((e) => e.effect !== "heat" || e.size !== undefined, "„heat“ braucht „size“: [Breite, Höhe] in Metern");

/** Klangbaustein `sound` aus features/sound. Mit `phase` und `at` erklingt er je Umdrehung an diesen Stellen. */
const sound = strict({
  sound: id, node: anyNode.optional(), gain: notNegative, loop: z.boolean().optional(), phase: id.optional(), at: z.array(share).min(1).optional(),
}).refine((s) => s.at === undefined || s.phase !== undefined, "„at“ braucht eine „phase“");

/**
 * Ansicht in raumlokalen Metern. `standard` ist die Standardkamera des Raums und steht in base.json, nur sie braucht
 * `follow`: Bis `deadZone` seitlich von `center` steht sie, darüber gleitet sie mit `factor` mit. Mit `ahead` fährt sie
 * nach hinten, sobald Lio bei z < `from` steht, mit `target` fährt der Blickpunkt mit. Negativ ist `from` nur in der Ansicht
 * eines Anbaus (annexIssues.ts).
 */
const camera = strict({
  position: vec3, target: vec3, fov: positive.max(120), focus: positive.optional(),
  follow: strict({ center: number, deadZone: notNegative, factor: share, ahead: strict({ from: number, factor: share, target: z.boolean().optional() }).optional() }).optional(),
});
const phase = strict({ part: id.optional(), rpm: positive, upSec: notNegative, downSec: notNegative });

const hotspotFields = { node: node("hotspot"), lookAt: anyNode.optional(), grip: node("anchor").optional(), closeup: id.optional() };

/** Alle Abschnitte mit benannten Einträgen. Jedes Fragment darf jeden Abschnitt füllen, jeden Schlüssel aber nur einmal. */
export const SECTIONS = ["hotspots", "parts", "phases", "signals", "motions", "lights", "emitters", "cameras", "sounds", "actors", "changes", "liquids"] as const;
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
  changes: z.record(id, change).optional(),
  liquids: z.record(id, liquid).optional(),
};
/**
 * Polierter Boden, höchstens einmal. Gilt für `fliese` in der Hülle des Raums. `polish`: 0 wie gebrannt, 1 spiegelblank. `wiped`: Bögen
 * des Mopps im Glanz. `reflect`: Was im Boden steht, der ganze Raum oder nur Figuren samt den Möbeln, die sie verdecken.
 */
const floor = strict({ polish: share, wiped: share.optional(), reflect: z.enum(["alles", "figuren"]).optional() })
  .refine((f) => f.reflect === undefined || f.polish > 0, "„reflect“ braucht „polish“ über 0, sonst sieht man das Spiegelbild nicht");
/** Grundstimmung des Raums aus world3d/effekte/stimmungen.json, höchstens einmal */
const mood = id.optional();

const asset = strict({ id, at: point.optional(), elevation: number.optional(), rotationY: number.optional(), fade: z.boolean().optional(), grey: greyList.optional() });

const ring = z.array(point).min(3);
/** Bodenfläche: feste Höhe `h` oder Rampe von `from` nach `to` entlang y. Ohne `area` gilt sie im ganzen Raum. `steps`: als Treppe gezeichnet. */
const floorArea = strict({
  area: ring.optional(), h: number.optional(),
  from: strict({ y: number, h: number }).optional(), to: strict({ y: number, h: number }).optional(), steps: positive.int().optional(),
}).refine((f) => (f.h === undefined) === (f.from !== undefined && f.to !== undefined) && (f.from === undefined) === (f.to === undefined), "braucht entweder „h“ oder „from“ und „to“")
  .refine((f) => f.from === undefined || f.from.y !== f.to?.y, "die Rampe braucht zwei verschiedene y")
  .refine((f) => f.steps === undefined || f.from !== undefined, "„steps“ braucht eine Rampe");
const frame = strict({
  position: vec3, rotationY: number, height: positive,
  /** Raumfläche in Einheiten des Grundrisses, Vorgabe 1920 × 1080 */
  outline: ring.refine((r) => isConvex(r as [number, number][]), "der Umriss muss konvex sein").optional(),
  /** Die erste passende Fläche gilt, daneben liegt der Boden auf 0. */
  floor: z.array(floorArea).min(1).optional(),
});

/**
 * Anbau: Fläche hinter einer Wand des Raums, die Lio durch `opening` betritt, etwa das Innere eines Gemäldes. Der Raum bleibt
 * derselbe (Spielstand, Wegsuche, Ziele), nur Kamera und Klicks rechnen dort anders. Verweise prüft annexIssues.ts.
 */
const annex = strict({
  /** Grundriss, liegt außerhalb von `frame.outline` und grenzt an die Wand mit der Öffnung */
  area: ring.refine((r) => isConvex(r as [number, number][]), "die Fläche muss konvex sein"),
  /** Höhe in Metern, für Klicks */
  height: positive,
  /** Durchgang zum Raum: Strecke auf einer Wand des Umrisses, `h` Unter- und Oberkante in Metern */
  opening: strict({ from: point, to: point, h: z.tuple([number, number]) }),
  /** Ansicht unter `cameras`, sie gilt, solange Lio in `area` steht */
  camera: id,
  /** Drehgrenze für den Spieler in Grad, Vorgabe die des Raums */
  yaw: positive.max(180).optional(),
});

/**
 * Tür an einem Ausgang: Asset des Türpaars, `leaf` ist der Winkel des offenen Flügels. `open`: steht immer offen.
 * `side` nur im Raum vor der Tür: Seite, auf der die Kamera zu ihr kommt (1 rechts, −1 links, von vorn gesehen).
 */
const door = strict({ asset: id, leaf: number, open: z.boolean().optional(), side: z.union([z.literal(1), z.literal(-1)]).optional() });

export const fragmentSchema = strict({ schemaVersion: z.literal(1), look: look.optional(), mood, floor: floor.optional(), ...entries });
export const baseSchema = strict({ schemaVersion: z.literal(1), id, frame, assets: z.array(asset).min(1), doors: z.record(id, door).optional(), annex: z.record(id, annex).optional(), look: look.optional(), mood, floor: floor.optional(), ...entries });

export type Vec3 = z.infer<typeof vec3>;
export type Ease = z.infer<typeof ease>;
export type Pose = z.infer<typeof pose>;
export type Drive = z.infer<typeof drive>;
export type ClipDrive = Extract<Drive, { do: "clip" }>;
export type ClipMode = ClipDrive["mode"];
export type Motion = z.infer<typeof motion>;
export type MotionOf<T extends Motion["type"]> = Extract<Motion, { type: T }>;
export type Phase = z.infer<typeof phase>;
export type Look = z.infer<typeof look>;
export type FloorFinish = z.infer<typeof floor>;
export type Light = z.infer<typeof light>;
export type Emitter = z.infer<typeof emitter>;
export type SoundDef = z.infer<typeof sound>;
export type RoomCamera = z.infer<typeof camera>;
export type DoorDef = z.infer<typeof door>;
export type Annex = z.infer<typeof annex>;
export type FloorArea = z.infer<typeof floorArea>;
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
  /** nur vorhanden, wenn base.json einen nennt */
  annex?: Record<string, Annex>;
  hotspots: Record<string, HotspotDef>;
  /** Fehlt bei Räumen, die noch das Graukastenlicht haben */
  look?: Look;
  mood?: string;
  /** Fehlt bei allen Räumen, deren Boden nicht poliert ist */
  floor?: FloorFinish;
} & { [K in Exclude<Section, "hotspots">]: Filled<K> };

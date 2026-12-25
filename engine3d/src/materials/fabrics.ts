// Stofffamilien der dunklen Figuren: wie Haut, Haar, Tuch, Leder und Metall auf Licht antworten. Die Werte stehen in
// world3d/figurenlook/stoffe.json und liegen hier in Reglern je Objekt. Eine Familie braucht deshalb kein eigenes Programm.
import type { Object3D } from "three";
import { BufferAttribute, Color, Vector2, Vector4, type BufferGeometry, type Node } from "three/webgpu";
import { uniform } from "three/tsl";
import { z } from "zod";
import { FIGURE_COLORS, FIGURE_GLOW } from "./names.ts";
import { STAGES } from "./night.ts";
import type { F, V3 } from "./surface.ts";

const share = z.number().min(0).max(1), amount = z.number().min(0), hex = z.string().regex(/^#[0-9a-f]{6}$/, "Farbe ist #rrggbb");
const fabric = z.strictObject({
  /** Grundton, bei Metall die Farbe der Spiegelung. Einen Hauch Farbton gibt das Modell dazu (`light.hue`), die Helligkeit steht hier. */ color: hex,
  rough: share, metal: share,
  /** Stärke des Glanzes gegen den echten Stoff */ gloss: amount,
  /** Flaum: Schimmer im Streiflicht */ fuzz: amount,
  /** Weicher Übergang vom Licht in den Schatten, wie bei Haut */ soft: share,
  /** Gegenlicht scheint am Rand hindurch */ through: amount,
  /** Lichtkante im Gegenlicht: Stärke und Schärfe */ rim: amount, rimSharp: z.number().positive(),
  /** Feine Struktur: Stärke des Reliefs */ relief: amount,
  /** Abrieb an Kanten, im Haar: einzelne helle Strähnen, und das Glanzband sitzt je Strähne an anderer Stelle */ wear: share,
  /** Wie viel Seelenlicht er annimmt */ soul: amount,
  /** Schein der Augen auf diesem Stoff. 0: eng um das Auge, 1: weiter, dafür nur auf zugewandten Flächen */ wide: share.default(0),
  /** Hebt den hellsten Ton der Fläche (`cap` der Stufe) für diese Familie. 1: unverändert */ bright: z.number().positive().default(1),
  /** Nimmt dem Raumlicht auf dieser Familie die Farbe, gleich hell. 0: voll getönt, 0,5: halb so stark, 1: farblos */ calm: share.default(0),
  /** Hauch Farbe in Flaum, Kante und Glanzband, gleich hell wie Weiß. Weiß: nur die Farbe des Raumlichts */ sheen: hex.default("#ffffff"),
});
const stage = z.strictObject({
  /** 0: glatte Gestalt, 1: echte Form */ form: share, gloss: amount, rim: amount, soul: amount,
  /** Hellster Ton der Fläche */ cap: z.number().positive(),
});
export const fabricLookSchema = z.strictObject({
  schemaVersion: z.literal(1),
  light: z.strictObject({
    exposure: z.number().positive(),
    /** Gewöhnung an die Helligkeit des Raums. 0: gar nicht, 1: jeder Raum wirkt gleich hell */ adapt: share, reference: z.number().positive(),
    /** Farbton der farbigen Fassung im Dunkeln. 0: nur die Töne der Tabelle, 1: volle Farbe, immer gleich dunkel */ hue: share,
    /** Hauch Formlicht von links oben, im Verhältnis zum Raum */ fill: amount,
    /** Trennt Licht und Schatten auf der Fläche. 1: wie gerechnet */ contrast: z.number().positive(),
    glossCap: z.number().positive(), edgeCap: z.number().positive(), soulCap: z.number().positive(),
    /** Schein eines leuchtenden Gegenstands in der Hand */ carry: amount,
  }),
  stages: z.strictObject({ fremd: stage, angesprochen: stage, bekannt: stage }),
  fabrics: z.record(z.string(), fabric),
  /** Netz oder Material → Familie. Der Name des Netzes geht vor. */ uses: z.record(z.string(), z.string()),
});
export type FabricLook = z.infer<typeof fabricLookSchema>;
type Fabric = z.infer<typeof fabric>;

/** Regler eines Netzes, hängt an `userData.fabric` */
export type FabricValues = { color: Color; surface: Vector4; reply: Vector4; edge: Vector4; /** `calm`, `wide` */ tone: Vector2; sheen: Color };
/** Gleich hell wie Weiß, nur der Farbton bleibt */
const even = (c: Color): Color => c.multiplyScalar(1 / Math.max(1e-3, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722));
const valuesOf = (f: Fabric): FabricValues => ({
  color: new Color(f.color), surface: new Vector4(f.rough, f.metal, f.relief, f.wear), reply: new Vector4(f.gloss, f.fuzz, f.soft, f.through), edge: new Vector4(f.rim, f.rimSharp, f.soul, f.bright), tone: new Vector2(f.calm, f.wide), sheen: even(new Color(f.sheen)),
});

const STAGE_KEYS = ["form", "gloss", "rim", "soul", "cap"] as const, LIGHT_KEYS = ["exposure", "adapt", "reference", "hue", "fill", "contrast", "glossCap", "edgeCap", "soulCap", "carry"] as const;
type Uniforms<K extends string> = Record<K, F & { value: number }>;
const numbers = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, uniform(0)])) as unknown as Uniforms<K>;
export const LIGHT = numbers(LIGHT_KEYS);
export const STAGE = STAGES.map(() => numbers(STAGE_KEYS));

let current: FabricLook | undefined;
const made = new Map<string, FabricValues>();
/** Stellt alle Stoffe ein, jederzeit und ohne neues Programm. */
export function setFabricLook(look: FabricLook): void {
  current = look;
  for (const k of LIGHT_KEYS) LIGHT[k].value = look.light[k];
  STAGES.forEach((name, i) => { for (const k of STAGE_KEYS) STAGE[i]![k].value = look.stages[name][k]; });
  for (const [name, f] of Object.entries(look.fabrics)) {
    const next = valuesOf(f), old = made.get(name);
    if (!old) made.set(name, next); else { old.color.copy(next.color); old.surface.copy(next.surface); old.reply.copy(next.reply); old.edge.copy(next.edge); old.tone.copy(next.tone); old.sheen.copy(next.sheen); }
  }
}
/** Familie eines Netzes. `own` nennt das Netz selbst (`extras.stoff`), sonst gilt der erste Name in `uses`. */
export function fabricFor(own: string | undefined, ...names: (string | undefined)[]): FabricValues | undefined {
  const uses = current?.uses ?? {}, name = own ?? names.map((n) => (n === undefined ? undefined : uses[n])).find((n) => n !== undefined) ?? uses.figur;
  if (own !== undefined && current && !made.has(own)) throw new Error(`fabric.unknown: Die Stofffamilie „${own}“ steht nicht in stoffe.json. Bekannt: ${Object.keys(current.fabrics).join(", ")}`);
  return name === undefined ? undefined : made.get(name);
}

/** Diese Materialien können beides: den neuen Stoff und das bisherige Aussehen. */
export const FABRIC_NAMES: ReadonlySet<string> = new Set<string>([...FIGURE_COLORS, "figur", "figur-hell", FIGURE_GLOW]);
/**
 * Ein Programm für alte und neue Figuren braucht überall dieselben Attribute. Wer keine zweite UV und im Haar keine Faserrichtung
 * hat, bekommt sie mit neutralem Wert. Sein Zweig des Shaders liest sie nicht, das Bild bleibt gleich.
 */
export function evenOut(geometry: BufferGeometry, material: string): void {
  if (!FABRIC_NAMES.has(material)) return;
  const { count } = geometry.getAttribute("position") ?? { count: 0 }, fill = (name: string, of: readonly number[]) => {
    if (count && !geometry.hasAttribute(name)) geometry.setAttribute(name, new BufferAttribute(Float32Array.from({ length: count * of.length }, (_, i) => of[i % of.length]!), of.length));
  };
  if (material !== "figur" && material !== "figur-hell") fill("uv1", [0, 0.5]);
  if (material === "figur-haar") fill("tangent", [1, 0, 0, 1]);
}

type Frame = { object: Object3D | null };
const of = (o: Object3D | null) => o?.userData.fabric as FabricValues | undefined;
/** 1: Dieses Netz trägt den neuen Stoff, 0: Es sieht aus wie bisher. Das entscheidet die Figur beim Laden (world/acquaintance.ts). */
const wears = uniform(0).onObjectUpdate(({ object }: Frame) => (of(object) ? 1 : 0)) as unknown as F;
export const WEARS = wears.greaterThan(0), WEARS_NOT = wears.lessThanEqual(0);
const PLAIN_TONE = new Vector2(0, 0), DARK = new Color(0x14100f), SURFACE = new Vector4(0.8, 0, 0.3, 0), REPLY = new Vector4(0.6, 0.2, 0.2, 0), EDGE = new Vector4(0.6, 3, 1, 1), WHITE = new Color(1, 1, 1);
const pick = (key: "surface" | "reply" | "edge", rest: Vector4) => uniform(rest).onObjectUpdate(({ object }: Frame) => of(object)?.[key] ?? rest) as unknown as Node<"vec4">;
const color = uniform(DARK).onObjectUpdate(({ object }: Frame) => of(object)?.color ?? DARK) as unknown as V3;
const surface = pick("surface", SURFACE), reply = pick("reply", REPLY), edge = pick("edge", EDGE);
const sheen = uniform(new Color(1, 1, 1)).onObjectUpdate(({ object }: Frame) => of(object)?.sheen ?? WHITE) as unknown as V3;
const tone = uniform(PLAIN_TONE).onObjectUpdate(({ object }: Frame) => of(object)?.tone ?? PLAIN_TONE) as unknown as Node<"vec2">;
/** Stoff ohne eigene Familie, etwa die Gestalt der Fremden */
export const PLAIN_FABRIC: FabricValues = { color: DARK, surface: SURFACE, reply: REPLY, edge: EDGE, tone: PLAIN_TONE, sheen: WHITE };
/** Die Regler als Knoten */
export const FABRIC = {
  color, rough: surface.x as F, metal: surface.y as F, relief: surface.z as F, wear: surface.w as F, gloss: reply.x as F, fuzz: reply.y as F, soft: reply.z as F, through: reply.w as F,
  rim: edge.x as F, rimSharp: edge.y as F, soul: edge.z as F, bright: edge.w as F, calm: tone.x as F, wide: tone.y as F, sheen,
};

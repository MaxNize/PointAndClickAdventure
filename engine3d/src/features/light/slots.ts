// Lampenplätze als Lampen von three. Es sind immer dieselben Objekte, ein Raum schreibt nur Werte hinein. Ein leerer Platz hat
// Stärke 0, der Shader überspringt ihn (materials/skipLamps.ts). Wer wo sitzt, steht in seats.ts.
import { Color, DirectionalLight, HemisphereLight, MathUtils, Matrix4, PointLight, SpotLight, Vector3, type Light, type ShadowNode } from "three/webgpu";
import { Fn, positionWorld } from "three/tsl";
import { GlassTint } from "../../render/glassLight.ts";
import { live } from "./liveLamp.ts";
import { ink } from "./palette.ts";
import { seatLamps, type SlotPlan } from "./seats.ts";
import type { LightSpec } from "./values.ts";

/** So weit weg (m) steht eine Sonne auf einem Schattenplatz. Der Platz ist ein Kegel, damit er Sonne und Kegel sein kann. Bei
 *  5 km wichen einzelne Glanzpunkte im Nahbild noch um bis zu 8 von 255 ab, bei 50 km keiner mehr als 1. */
const FAR = 50_000;
/** Reichweite 0 heißt bei three unbegrenzt. Als große Zahl lässt sie sich überblenden. */
const ENDLESS = 1e6;
/** Name der Punktlampe, die den Effekten gehört */
export const FLASH = "blitz";

const HERE = new Matrix4();

export type SlotValues = { /** Lampe aus lights.json, leer auf freien Plätzen */ name: string; position: Vector3; target: Vector3; color: Color; ground: Color; intensity: number; range: number; decay: number; angle: number; soft: number };
export const emptyValues = (): SlotValues => ({ name: "", position: new Vector3(0, 1, 0), target: new Vector3(), color: new Color(0), ground: new Color(0), intensity: 0, range: ENDLESS, decay: 2, angle: Math.PI, soft: 0.01 });

export function valuesOf(spec: LightSpec, onShadow: boolean, toWorld: Matrix4 = HERE): SlotValues {
  const v = emptyValues();
  v.name = spec.name;
  v.position.set(...spec.position).applyMatrix4(toWorld);
  v.target.set(...(spec.target ?? [spec.position[0], 0, spec.position[2]])).applyMatrix4(toWorld);
  ink(v.color, spec.color, spec);
  v.intensity = spec.intensity;
  if (spec.type !== "sun") Object.assign(v, { range: spec.range || ENDLESS, decay: spec.decay ?? 2 });
  if (spec.type === "spot") Object.assign(v, { angle: MathUtils.degToRad(spec.angle ?? 40), soft: spec.soft ?? 0.7 });
  if (spec.type === "sun" && onShadow) { v.position.sub(v.target).setLength(FAR).add(v.target); v.decay = 0; }
  return v;
}
/** Werte je Platz, in der Reihenfolge von `Slots.seats`. `toWorld`: Achsen, in denen die Plätze stehen, sonst raumlokal. */
export function assignSlots(room: string, specs: readonly LightSpec[], plan: SlotPlan, { toWorld = HERE, ambient, shadows }: { toWorld?: Matrix4; ambient?: { sky: number; ground: number; intensity: number }; /** Schattenplätze des Raums (seats.ts) */ shadows?: readonly string[] } = {}): SlotValues[] {
  const seats = seatLamps(room, specs, plan, shadows).map((s, i) => (s ? valuesOf(s, i < plan.shadows, toWorld) : emptyValues()));
  if (!plan.ambient) return seats;
  // three nimmt den Weltort des Grundlichts als Richtung „oben“.
  const base = emptyValues();
  base.position.set(0, 1000, 0);
  if (ambient) { ink(base.color, ambient.sky, ambient); ink(base.ground, ambient.ground, ambient); base.intensity = ambient.intensity; }
  return [base, ...seats];
}

export type Slots = {
  /** Alle Lampen für den Shader, unveränderlich */
  readonly lights: readonly Light[];
  /** Plätze, auf die `write` schreibt: Grundlicht, Schatten, Sonnen, Lampen. Ohne Blitz. */
  readonly seats: readonly Light[];
  readonly shadows: readonly SpotLight[];
  write(values: readonly SlotValues[]): void;
};

/** `shadowOf` gibt jedem Schattenplatz seine Karte: eine eigene (slotShadow.ts) oder eine geliehene (borrowedShadow.ts). */
export function createSlots(plan: SlotPlan, shadowOf: (light: SpotLight, index: number) => ShadowNode): Slots {
  const named = <T extends Light>(count: number, name: (i: number) => string, make: () => T): T[] => Array.from({ length: count }, (_, i) => { const l = live(make()); l.name = name(i); l.intensity = 0; return l; });
  const shadows = named(plan.shadows, (i) => ["haupt", "zweit"][i] ?? `schatten-${i + 1}`, () => new SpotLight());
  shadows.forEach((l, i) => {
    const node = shadowOf(l, i) as ShadowNode & { tint?: GlassTint };
    l.castShadow = true; (l.shadow as unknown as { shadowNode: unknown }).shadowNode = node;
    // Buntes Glas gibt es nur vor dem Hauptlicht: Es kostet jedes Programm eine Textur.
    if (i === 0) { const tint = (node.tint = new GlassTint()); (l as unknown as { colorNode: unknown }).colorNode = Fn(() => tint.over(positionWorld)); }
  });
  const seats: Light[] = [...named(plan.ambient ? 1 : 0, () => "grundlicht", () => new HemisphereLight()), ...shadows, ...named(plan.suns, (i) => `sonne-${i + 1}`, () => new DirectionalLight()), ...named(plan.lamps, (i) => `lampe-${i + 1}`, () => new SpotLight())];
  const lights = [...seats, ...named(plan.flash ? 1 : 0, () => FLASH, () => new PointLight(0xffffff, 0, 1, 2))];
  return {
    lights: Object.freeze(lights), seats, shadows,
    write(values) { seats.forEach((light, i) => writeSlot(light, values[i]!)); },
  };
}

export function writeSlot(light: Light, v: SlotValues): void {
  light.position.copy(v.position);
  light.color.copy(v.color);
  light.intensity = v.intensity;
  if (light instanceof HemisphereLight) light.groundColor.copy(v.ground);
  if (light instanceof SpotLight || light instanceof DirectionalLight) light.target.position.copy(v.target);
  if (light instanceof SpotLight) { light.distance = v.range; light.decay = v.decay; light.angle = v.angle; light.penumbra = v.soft; }
}

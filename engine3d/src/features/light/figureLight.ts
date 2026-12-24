// Licht für alles, was durch die Räume wandert oder zwischen ihnen steht: Figuren, Türen, Gegenstände (Gruppe `shared`).
// Die Lampen sind feste Plätze. Ein Raum beschreibt nur, was auf den Plätzen gilt, der Wechsel blendet Werte über. Käme
// eine Lampe dazu oder fiele eine weg, müsste three alle Programme der Figuren neu bauen, und die Türfahrt stockte. Aus
// demselben Grund bleiben `castShadow` und die Liste immer gleich, ein leerer Platz hat Stärke 0.
import { MathUtils, type Color, type Light, type NodeMaterial, type Texture, type Vector3 } from "three/webgpu";
import { pmremTexture, uniform } from "three/tsl";
import type { Stage } from "../../world/stage.ts";
import { BorrowedShadowNode, type ShadowLamp } from "./borrowedShadow.ts";
import type { LentShadow } from "./rig.ts";
import { DOOR_PLAN, doorLamps, FIGURE_PLAN, figureLamps, fitSeats, type SlotPlan } from "./seats.ts";
import { assignSlots, createSlots, type SlotValues } from "./slots.ts";
import type { LightSpec, RoomLight } from "./values.ts";

/** Vorgabe eines Raums, Lagen raumlokal. Wie viele Lampen Platz haben, steht in seats.ts. */
export type FigureLight = { ambient: RoomLight["ambient"]; lights: readonly LightSpec[]; /** Schattenplätze des Raums, ihre Schatten fallen auch auf Figuren */ shadows?: readonly LentShadow[]; /** Lampen ohne Platz, nur in Räumen ohne Lichtdatei */ dropped?: readonly string[] };

/** Für Räume ohne eigene Werte, passend zum Graukastenlicht (src/world/greyLight.ts): Grundlicht und Streiflicht von hinten. */
export const GREY_FIGURES: FigureLight = {
  ambient: { sky: 0xffe2c8, ground: 0x54444a, intensity: 1.9 },
  lights: [{ name: "streiflicht", type: "sun", position: [3, 5, -4], target: [5, 1, 2], color: 0xffb37a, intensity: 2.4 }],
};
function valuesFor(values: RoomLight, wanted: readonly LightSpec[], shadows: readonly LentShadow[], baked: boolean, plan: SlotPlan): FigureLight {
  const { ambient } = values;
  if (baked) return { ambient, lights: wanted, shadows };
  const { kept, dropped } = fitSeats(wanted, plan);
  // Hat der Raum mehr Schatten als Plätze, rücken die übrigen Karten mit ihren Lampen auf.
  return { ambient, lights: kept, shadows: shadows.length > plan.shadows ? shadows.filter((s) => kept.some((l) => l.name === s.name)) : shadows, dropped };
}
export const figuresOf = (values: RoomLight, shadows: readonly LentShadow[], baked = false): FigureLight => valuesFor(values, figureLamps(values, baked), shadows, baked, FIGURE_PLAN);
export const doorsOf = (values: RoomLight, shadows: readonly LentShadow[], baked = false): FigureLight => valuesFor(values, doorLamps(values, baked), shadows, baked, DOOR_PLAN);

/** Dauer des Übergangs ab der Schwelle (s) */
export const BLEND = 0.6;
type RoomValues = { slots: SlotValues[]; shadows: readonly (ShadowLamp | undefined)[]; mirror?: { texture: Texture; intensity: number } };

const clone = (v: SlotValues): SlotValues => ({ ...v, position: v.position.clone(), target: v.target.clone(), color: v.color.clone(), ground: v.ground.clone() });
/** `out` = von `a` nach `b`, dessen Stärke mal `power`. Was dunkel ist, bestimmt weder Lage noch Farbe: Eine Lampe geht dort an und aus, wo sie steht. */
function mix(out: SlotValues, a: SlotValues, b: SlotValues, power: number, k: number, exclusive: boolean): void {
  const goal = b.intensity * power, cut = exclusive && a.intensity > 0 && goal > 0;
  const from = a.intensity * (cut ? Math.max(0, 1 - 2 * k) : 1 - k), to = goal * (cut ? Math.max(0, 2 * k - 1) : k);
  const w = from + to > 0 ? to / (from + to) : k < 0.5 ? 0 : 1;
  out.intensity = from + to;
  for (const key of ["position", "target"] as const) out[key].lerpVectors(a[key], b[key], w);
  for (const key of ["color", "ground"] as const) out[key].lerpColors(a[key], b[key], w);
  for (const key of ["range", "decay", "angle", "soft"] as const) out[key] = MathUtils.lerp(a[key], b[key], w);
}

export type FigureLights = {
  /** Alle Plätze, unveränderlich */
  readonly lights: readonly Light[];
  /** Spiegelung für Materialien der Gruppe, erst nach dem ersten `setMirror`. Immer derselbe Knoten. */
  readonly environment: NodeMaterial["envNode"];
  /** Spiegelungen eines Raums, gelten für Figuren, solange Lio dort ist */
  setMirror(room: string, texture: Texture, intensity: number): void;
  /** Blendet zu den Werten eines Raums über, `snap` sofort. */
  follow(room: string, options?: { snap?: boolean }): void;
  /** Neues Ziel einer Lampe in Weltachsen, gilt ab dem nächsten `update`. Hat die Gruppe sie nicht, geschieht nichts. */
  aim(room: string, name: string, target: Vector3): void;
  /** Auf dem Platz der Lampe `before` sitzt ab jetzt eine andere, Werte in Weltachsen. Hat die Gruppe sie nicht, geschieht nichts. */
  seat(room: string, before: string, values: SlotValues): void;
  update(dtSec: number): void;
};

export function createFigureLights(stage: Stage, plan: SlotPlan, values: ReadonlyMap<string, FigureLight>, /** Stärke einer Lampe in einem Raum, 1 = voll */ level: (room: string, name: string) => number = () => 1, /** Lampen, die sich einen Platz teilen (`with`): schreibt ihre gemeinsame Farbe und gibt die Stärke gegen die des Platzes zurück. `undefined`: Die Lampe scheint allein. */ share: (room: string, name: string, color: Color) => number | undefined = () => undefined): FigureLights {
  const borrowed: BorrowedShadowNode[] = [], slots = createSlots(plan, (light) => {
    light.shadow.mapSize.set(1, 1); // Platzhalter, bis ein Raum seine Karte leiht
    const node = new BorrowedShadowNode(light);
    borrowed.push(node);
    return node;
  });
  /** Erster Schattenplatz unter den Plätzen */
  const first = plan.ambient ? 1 : 0, isShadow = (i: number) => i >= first && i < first + borrowed.length;

  const rooms = new Map([...stage.rooms.values()].map((r): [string, RoomValues] => {
    r.group.updateMatrixWorld();
    const { ambient, lights, shadows = [] } = values.get(r.id) ?? GREY_FIGURES;
    return [r.id, { slots: assignSlots(r.id, lights, plan, { toWorld: r.group.matrixWorld, ambient, shadows: shadows.map((s) => s.name) }), shadows: borrowed.map((_, i) => shadows[i]?.lamp) }];
  }));
  const get = (id: string) => { const r = rooms.get(id); if (!r) throw new Error(`light.room-missing: Raum „${id}“ hat kein Figurenlicht`); return r; };
  const strength = uniform(0);
  let turned = false;
  let mirror: ReturnType<typeof pmremTexture> | undefined, environment: NodeMaterial["envNode"] = null;
  let to = get(stage.active.id), home = stage.active.id, k = 1, shadows = to.shadows;
  const powerOf = (s: SlotValues) => (s.name ? share(home, s.name, s.color) ?? level(home, s.name) : 1), powers = to.slots.map(powerOf);
  const now = to.slots.map(clone);
  let from = { slots: now.map(clone), shadows, texture: undefined as Texture | undefined, strength: 0 };

  const apply = () => {
    const s = MathUtils.smoothstep(k, 0, 1), late = s >= 0.5;
    now.forEach((v, i) => { mix(v, from.slots[i]!, to.slots[i]!, powers[i]!, s, isShadow(i)); });
    slots.write(now);
    // Zwei Schatten- oder Spiegelbilder lassen sich nicht mischen: Das alte geht aus, dann erst kommt das neue.
    shadows = borrowed.map((node, i) => (node.lender = !to.shadows[i] || (from.shadows[i] && !late) ? from.shadows[i] : to.shadows[i]));
    const next = to.mirror, change = next !== undefined && from.strength > 0 && from.texture !== next.texture;
    strength.value = change ? (late ? next.intensity * (2 * s - 1) : from.strength * (1 - 2 * s)) : MathUtils.lerp(from.strength, next?.intensity ?? 0, s);
    if (mirror && next && (!change || late)) mirror.value = next.texture;
  };
  apply();
  return {
    lights: slots.lights,
    get environment() { return environment; },
    setMirror(room, texture, intensity) {
      get(room).mirror = { texture, intensity };
      if (!mirror) { mirror = pmremTexture(texture); environment = mirror.mul(strength) as unknown as NodeMaterial["envNode"]; }
      apply();
    },
    follow(room, { snap = false } = {}) {
      from = { slots: now.map(clone), shadows, texture: mirror?.value, strength: strength.value };
      to = get(room); home = room; to.slots.forEach((v, i) => { powers[i] = powerOf(v); });
      k = snap ? 1 : 0;
      apply();
    },
    aim(room, name, target) {
      const seat = get(room).slots.find((s) => s.name === name);
      if (!seat) return;
      seat.target.copy(target);
      if (room === home) turned = true;
    },
    seat(room, before, next) {
      const { slots: seats } = get(room), i = seats.findIndex((s) => s.name === before);
      if (i < 0) return;
      seats[i] = next;
      if (room === home) turned = true;
    },
    update(dtSec) {
      // Jedes Bild: Hier entstehen keine Listen.
      let steady = true;
      for (let i = 0; i < powers.length; i++) { const now = powerOf(to.slots[i]!); if (Math.abs(now - powers[i]!) >= 1e-4) { powers[i] = now; steady = false; } }
      if (k >= 1 && steady && !turned) return;
      turned = false;
      k = Math.min(1, k + dtSec / BLEND);
      apply();
    },
  };
}

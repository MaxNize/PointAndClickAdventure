// Licht für alles, was durch die Räume wandert oder zwischen ihnen steht: Figuren, Türen, Gegenstände (Gruppe `shared`).
// Die Lampen sind feste Plätze. Ein Raum beschreibt nur, was auf den Plätzen gilt, der Wechsel blendet Werte über. Käme
// eine Lampe dazu oder fiele eine weg, müsste three alle Programme der Figuren neu bauen, und die Türfahrt stockte. Aus
// demselben Grund bleiben `castShadow` und die Liste immer gleich, ein leerer Platz hat Stärke 0.
import { MathUtils, Matrix4, type Color, type Light, type NodeMaterial, type Texture, type Vector3 } from "three/webgpu";
import { doorBetween } from "../../world/doors.ts";
import type { Stage } from "../../world/stage.ts";
import { BorrowedShadowNode, type ShadowLamp } from "./borrowedShadow.ts";
import { ink } from "./palette.ts";
import type { LentShadow } from "./rig.ts";
import { createDoorMirror, type RoomMirror } from "./roomMirror.ts";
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
type RoomValues = { slots: SlotValues[]; shadows: readonly (ShadowLamp | undefined)[]; mirror?: RoomMirror };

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
  /** Spiegelung für Materialien der Gruppe, erst nach dem ersten `setMirror` oder `blank`. Immer derselbe Knoten. */
  readonly environment: NodeMaterial["envNode"];
  /** Leere Spiegelung mit Stärke 0, solange kein Raum eine hat: Die Materialien stehen dann schon beim ersten Übersetzen fertig da */
  blank(texture: Texture): void;
  /** Ein Raum steht: seine Werte. Bis dahin und nach `drop` gilt dort das Licht der Graukästen. Ist Lio dort, gelten sie sofort. */
  put(room: string, values: FigureLight): void;
  /** Der Raum ist gegangen. Nicht für den Raum mit Lio. */
  drop(room: string): void;
  /** Spiegelung eines Raums, gilt für Figuren, solange Lio dort ist oder durch dessen Tür geht */
  setMirror(room: string, mirror: RoomMirror): void;
  /** Lio geht durch die Tür zwischen zwei Räumen: Bis `arrive` spiegelt jede Seite der Tür ihren Raum. */
  between(from: string, to: string): void;
  /** Blendet zu den Werten eines Raums über, `snap` sofort. */
  follow(room: string, options?: { snap?: boolean }): void;
  /** Die Fahrt ist vorbei, alles steht in diesem Raum. */
  arrive(room: string): void;
  /** Neues Ziel und auf Wunsch neuer Ort einer Lampe in Weltachsen, gilt ab dem nächsten `update`. Hat die Gruppe sie nicht, geschieht nichts. */
  aim(room: string, name: string, target: Vector3, position?: Vector3): void;
  /** Auf dem Platz der Lampe `before` sitzt ab jetzt eine andere, Werte in Weltachsen. Hat die Gruppe sie nicht, geschieht nichts. */
  seat(room: string, before: string, values: SlotValues): void;
  /** Die Farbwelt hat gewechselt: Die Lampen des Raums (`specs`) behalten ihre Plätze und bekommen neue Farben. Gilt ab dem nächsten `update`. */
  paint(room: string, values: Pick<RoomLight, "ambient" | "lights" | "figures">): void;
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

  const rooms = new Map<string, RoomValues>(), place = new Matrix4();
  /** Lage aus `plan`: Die Werte braucht es auch, wenn der Raum gerade nicht steht. */
  const seated = (id: string, { ambient, lights, shadows = [] }: FigureLight): RoomValues => {
    const { position, rotationY } = stage.plan(id).world.frame;
    place.makeRotationY(MathUtils.degToRad(rotationY)).setPosition(...position);
    return { slots: assignSlots(id, lights, plan, { toWorld: place, ambient, shadows: shadows.map((s) => s.name) }), shadows: borrowed.map((_, i) => shadows[i]?.lamp) };
  };
  for (const [id, v] of values) rooms.set(id, seated(id, v));
  const get = (id: string) => { let r = rooms.get(id); if (!r) rooms.set(id, (r = seated(id, GREY_FIGURES))); return r; };
  let turned = false;
  let mirror: ReturnType<typeof createDoorMirror> | undefined, sides: readonly [string, string?] = [stage.active.id];
  let to = get(stage.active.id), home = stage.active.id, k = 1, shadows = to.shadows;
  const powerOf = (s: SlotValues) => (s.name ? share(home, s.name, s.color) ?? level(home, s.name) : 1), powers = to.slots.map(powerOf);
  const now = to.slots.map(clone);
  let from = { slots: now.map(clone), shadows };

  const apply = () => {
    const s = MathUtils.smoothstep(k, 0, 1), late = s >= 0.5;
    now.forEach((v, i) => { mix(v, from.slots[i]!, to.slots[i]!, powers[i]!, s, isShadow(i)); });
    slots.write(now);
    // Zwei Schattenkarten lassen sich nicht mischen: Das alte geht aus, dann erst kommt das neue.
    shadows = borrowed.map((node, i) => (node.lender = !to.shadows[i] || (from.shadows[i] && !late) ? from.shadows[i] : to.shadows[i]));
  };
  const reflect = (here: string, there?: string) => {
    sides = there === undefined ? [here] : [here, there];
    const any = [...rooms.values()].find((r) => r.mirror)?.mirror;
    if (!any || !mirror) return;
    // Ein Raum ohne Aufnahme spiegelt nichts. Welche Textur dann gebunden ist, sieht niemand.
    const of = (room: string): RoomMirror => get(room).mirror ?? { ...any, strength: 0 };
    if (there === undefined) mirror.set(of(here)); else mirror.set(of(here), of(there), doorBetween(stage.worlds, here, there));
  };
  apply();
  const follow: FigureLights["follow"] = (room, { snap = false } = {}) => {
    from = { slots: now.map(clone), shadows };
    to = get(room); home = room; to.slots.forEach((v, i) => { powers[i] = powerOf(v); });
    k = snap ? 1 : 0;
    apply();
    if (!sides.includes(room)) reflect(room);
  };
  return {
    lights: slots.lights,
    put(room, next) { rooms.set(room, seated(room, next)); if (room === home) follow(room, { snap: true }); },
    drop(room) {
      rooms.delete(room);
      // Ein leerer Schattenplatz behält sonst die Lampe des Raums davor.
      if (room !== home && k >= 1) { from = { slots: now.map(clone), shadows: to.shadows }; apply(); }
    },
    blank(texture) { mirror ??= createDoorMirror(texture); },
    get environment() { return (mirror?.node ?? null) as NodeMaterial["envNode"]; },
    setMirror(room, value) {
      get(room).mirror = value;
      mirror ??= createDoorMirror(value.texture);
      if (sides.includes(room)) reflect(...sides);
    },
    between: reflect,
    arrive(room) { reflect(room); },
    follow,
    aim(room, name, target, position) {
      const seat = get(room).slots.find((s) => s.name === name);
      if (!seat) return;
      seat.target.copy(target);
      if (position) seat.position.copy(position);
      if (room === home) turned = true;
    },
    seat(room, before, next) {
      const { slots: seats } = get(room), i = seats.findIndex((s) => s.name === before);
      if (i < 0) return;
      seats[i] = next;
      if (room === home) turned = true;
    },
    paint(room, { ambient, lights, figures }) {
      const specs = [...lights, ...figures];
      get(room).slots.forEach((s, i) => {
        const spec = specs.find((l) => l.name === s.name);
        if (spec) ink(s.color, spec.color, spec);
        else if (plan.ambient && i === 0) { ink(s.color, ambient.sky, ambient); ink(s.ground, ambient.ground, ambient); }
      });
      // Mitten in einer Blende endet sie hier: Der Raum davor hätte sonst noch die Farben der alten Farbwelt.
      if (room === home) { k = 1; turned = true; }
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

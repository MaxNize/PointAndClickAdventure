// Macht aus den Lichtwerten eines Raums Lichter.
import { DirectionalLight, Group, HemisphereLight, PointLight, SpotLight, type Light, type Object3D } from "three/webgpu";
import { lendShadow, type ShadowLamp } from "./borrowedShadow.ts";
import { live } from "./liveLamp.ts";
import { ink } from "./palette.ts";
import { roomLamps, ROOM_PLAN, shadowNames } from "./seats.ts";
import { boxOf, nearOf } from "./shared.ts";
import { CachedShadowNode } from "./cachedShadow.ts";
import { assignSlots, createSlots } from "./slots.ts";
import type { LightSpec, RoomLight } from "./values.ts";

/** Lampe mit Schatten, deren Karte sich Figuren und Türen leihen */
export type LentShadow = { name: string; lamp: ShadowLamp };
export type RoomRig = {
  /** Was der Shader des Raums rechnet: feste Plätze oder die freie Liste */
  room: readonly Light[];
  /** In der Reihenfolge der Schattenplätze */
  shadows: readonly LentShadow[];
  /** Nur bei festen Plätzen: die echten Lampen mit Schatten, raumlokal. Sie leuchten nicht, sie geben ihre Schattenkamera. */
  lenders?: Group;
  /** Hauptlicht, die eine Lampe mit Schatten: Sonne oder Kegel */
  sun: ShadowLamp;
};

export function buildLight(spec: LightSpec, shadowSize = 2048): Light {
  const { color, intensity, range = 0, decay = 2 } = spec;
  const light = spec.type === "point" ? new PointLight(color, intensity, range, decay)
    : spec.type === "spot" ? new SpotLight(color, intensity, range, ((spec.angle ?? 40) * Math.PI) / 180, spec.soft ?? 0.7, decay) : new DirectionalLight(color, intensity);
  ink(light.color, color, spec);
  light.name = spec.name;
  light.position.set(...spec.position);
  if (spec.target) (light as unknown as { target: Object3D }).target.position.set(...spec.target);
  if (spec.shadow && !(light instanceof PointLight)) {
    light.castShadow = true;
    // Ein Kegel leuchtet weniger Fläche aus, ihm genügt die halbe Karte.
    const size = light instanceof SpotLight ? shadowSize / 2 : shadowSize;
    light.shadow.mapSize.set(size, size);
    light.shadow.bias = -0.0005; light.shadow.normalBias = 0.015; light.shadow.radius = 2.4;
    if (light instanceof SpotLight) light.shadow.camera.near = nearOf(spec);
    // Großzügig um den ganzen Raum: Was außerhalb liegt, gilt als beschienen und steht als heller Keil im Dunst.
    if (light instanceof DirectionalLight) { const half = boxOf(spec); Object.assign(light.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 19 }); }
  }
  return live(light);
}

const MISSING = "light.sun-missing: Ein Raum braucht genau ein Hauptlicht, eine Lampe mit Schatten vom Typ „sun“ oder „spot“";
/** Die erste Lampe mit Schatten ist das Hauptlicht. Gibt es sie schon (mainLight.ts), gilt diese. */
function shadowLamp(s: LightSpec, shadowSize: number, main?: ShadowLamp): ShadowLamp {
  if (!main) return buildLight(s, shadowSize) as ShadowLamp;
  // Kommt ein Raum wieder, steht sie noch, wo sie zuletzt schien (`move`, `aim`). An einem Knoten kennt erst die geladene Szene den Ort.
  main.position.set(...s.position);
  if (s.target) main.target.position.set(...s.target);
  return main;
}

/** Feste Lampen eines Raumplatzes (seats.ts). Sie bleiben stehen, wenn der Raum geht, der nächste schreibt nur Werte hinein. */
export type SeatRig = {
  /** Die echten Lampen mit Schatten des Raums, der gerade sitzt. Gehört in seine Achsen und braucht wie die Plätze eine aktuelle Weltmatrix. */
  readonly lenders: Group;
  /** `main`: Hauptlicht aus mainLight.ts */
  sit(values: RoomLight, main?: ShadowLamp): RoomRig;
  /** Der Raum geht: Alles ist dunkel, keine seiner Lampen hängt mehr hier. */
  stand(): void;
  dispose(): void;
};

export function createSeatRig(shadowSize = 2048): SeatRig {
  const nodes: CachedShadowNode[] = [], lenders = new Group(), slots = createSlots(ROOM_PLAN, (light) => { const node = new CachedShadowNode(light); nodes.push(node); return node; });
  const plain = slots.seats.map((l) => l.name);
  slots.shadows[1]?.shadow.mapSize.set(shadowSize / 2, shadowSize / 2);
  const stand = () => {
    lenders.clear();
    for (const node of nodes) node.lender = undefined;
    slots.seats.forEach((l, i) => { l.name = plain[i]!; l.intensity = 0; });
  };
  return {
    lenders, stand,
    sit(values, main) {
      const specs = roomLamps(values, true), names = shadowNames(specs), seated = assignSlots(values.room, specs, ROOM_PLAN);
      if (!names.length) throw new Error(MISSING);
      stand();
      slots.write(seated);
      // Die Pegel (levels.ts) erkennen eine Lampe am Namen.
      seated.forEach(({ name }, i) => { if (name) slots.seats[i]!.name = name; });
      const lamps = names.map((name, i) => {
        const lamp = shadowLamp(specs.find((s) => s.name === name)!, shadowSize, i === 0 ? main : undefined);
        nodes[i]!.lender = lamp;
        lenders.add(lamp, lamp.target);
        return lamp;
      });
      return { room: slots.lights, shadows: names.map((name, i) => ({ name, lamp: slots.shadows[i]! })), lenders, sun: lamps[0]! };
    },
    dispose() { for (const l of slots.lights) l.dispose(); },
  };
}
/** Raum mit Lichtdatei: feste Plätze, in allen Räumen dieselben */
export const createSlotRig = (values: RoomLight, shadowSize?: number, main?: ShadowLamp): RoomRig => createSeatRig(shadowSize).sit(values, main);

/** Freie Liste, für Räume ohne Lichtdatei: jede Lampe, wie sie in `lights.json` steht. Ihre Programme teilt kein anderer Raum. */
export function createRoomRig(values: RoomLight, shadowSize = 2048, main?: ShadowLamp): RoomRig & { /** Für Figuren: ohne `roomOnly`, dazu Säume und Aufhellung. Die geteilten Lichter sind dieselben Objekte. */ figures: Light[] } {
  const names = shadowNames(values.lights.filter((s) => !s.bakedOnly)), build = (s: LightSpec) => (s.shadow ? shadowLamp(s, shadowSize, s.name === names[0] ? main : undefined) : buildLight(s, shadowSize));
  const { sky, ground, intensity } = values.ambient, ambient = new HemisphereLight(sky, ground, intensity);
  ink(ambient.color, sky, values.ambient); ink(ambient.groundColor, ground, values.ambient);
  // three nimmt den Weltort des Lichts als Richtung „oben“. In einem verschobenen Raum kippte es, weit oben bleibt es gerade.
  ambient.position.set(0, 1000, 0);
  const lamps = roomLamps(values, false), own = lamps.map(build), shadows = own.flatMap((l, i): LentShadow[] => (lamps[i]!.shadow ? [{ name: lamps[i]!.name, lamp: l as ShadowLamp }] : []));
  if (!shadows[0]) throw new Error(MISSING);
  for (const { lamp } of shadows) lendShadow(lamp);
  return { room: [ambient, ...own], shadows, figures: [ambient, ...own.filter((_, i) => !lamps[i]!.roomOnly), ...values.figures.map(build)], sun: shadows[0].lamp };
}

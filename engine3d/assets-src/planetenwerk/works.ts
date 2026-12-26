// Das Räderwerk über den Ringen: zwei durchbrochene Platinen, Pfeiler, die Welle mit ihren sechs Rädern und der Windfang.
import type { BufferGeometry, Object3D } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { FAN, PLATE, RINGS, SHAFT, fanPair, meshOf, spec, type Ring } from "./measures.ts";
import { RAD, brass, polar, turn } from "./parts.ts";

/** Durchbruch zwischen zwei Armen gleicher Breite */
function sector(r0: number, r1: number, a0: number, a1: number, wide: number): V2[] {
  const inset = (r: number) => Math.asin(wide / r) / RAD, arc = (r: number, back: boolean): V2[] => Array.from({ length: 9 }, (_, i): V2 => {
    const s = back ? 1 - i / 8 : i / 8, [x, y] = polar(r, a0 + inset(r) + (a1 - a0 - 2 * inset(r)) * s);
    return [x, y];
  });
  return [...arc(r0, true), ...arc(r1, false)];
}
/** Platine: Reif mit Armen zu den Pfeilern und zur Welle, damit man von unten ins Werk sieht */
function plate(kit: Kit, z: number, thick: number): BufferGeometry[] {
  const arms = [0, ...PLATE.pillars, 360], ring = kit.circle(PLATE.r, 64);
  const holes = arms.slice(1).map((to, i) => sector(0.075, PLATE.r - 0.03, arms[i]!, to, 0.013));
  return [
    brass(kit, kit.place(kit.extrude({ outline: ring, holes }, { depth: thick, bevel: 0.002, segments: 1, rim: 0, center: true }), { at: [0, 0, z] }), { tone: -0.1 }),
    brass(kit, kit.place(turn(kit, [[0, -thick], [0.03, -thick], [0.034, 0], [0.03, thick], [0, thick]], 24), { at: [SHAFT, 0, z] }), { wear: 0.6 }),
  ];
}
function pillars(kit: Kit): BufferGeometry[] {
  const { low, high, r } = PLATE, h = high - low;
  return PLATE.pillars.map((deg) => brass(kit, kit.place(turn(kit, [[0, -0.022], [0.012, -0.018], [0.016, -0.008], [0.017, 0.01], [0.009, 0.03], [0.008, h * 0.42], [0.013, h * 0.5], [0.008, h * 0.58], [0.009, h - 0.03], [0.017, h - 0.01], [0.016, h + 0.012], [0.01, h + 0.024], [0, h + 0.03]], 16), { at: polar(r - 0.015, deg, low) }), { wear: 0.5 }));
}
/** Stehendes Gestell des Werks */
export const frame = (kit: Kit): BufferGeometry[] => [...plate(kit, PLATE.low, 0.011), ...plate(kit, PLATE.high, 0.014), ...pillars(kit)];

/** Rad eines Rings samt Hülse, die durch die Schichten hinab zu ihm reicht */
export function wheel(kit: Kit, ring: Ring): BufferGeometry[] {
  const layer = RINGS.indexOf(ring), sleeve = 0.02 + layer * 0.005, pair = meshOf(ring);
  const body = kit.gear({ ...spec(ring.teeth), width: 0.014, bore: 0.014, spokes: ring.teeth > 40 ? 6 : 5, hub: [0.05, 0.02], rim: 1.5, bevel: 0 });
  return [
    brass(kit, kit.place(body, { at: [0, 0, ring.gear], rotate: [0, 0, pair.turn] }), { tone: -layer * 0.06, wear: 0.25, dirt: 0.5 }),
    brass(kit, turn(kit, [[sleeve - 0.004, ring.z], [sleeve, ring.z], [sleeve, ring.gear], [sleeve - 0.004, ring.gear]], 20), { wear: 0.6 }),
  ];
}

/** Welle neben der Achse: sechs Räder, oben das große Rad für den Windfang */
export function shaft(kit: Kit): Object3D {
  const iron = [kit.place(turn(kit, [[0, 0], [0.011, 0.004], [0.011, 0.3], [0, 0.304]], 14), { at: [0, 0, PLATE.low - 0.02] })];
  const gears = RINGS.map((ring) => brass(kit, kit.place(kit.gear({ ...spec(ring.drive), width: 0.018, bore: 0.01, ...(ring.drive > 20 ? { spokes: 5, hub: [0.03, 0.022] as V2 } : {}), rim: 1.4, bevel: 0 }), { at: [0, 0, ring.gear] }), { tone: -0.2, wear: 0.3, dirt: 0.45 }));
  const top = brass(kit, kit.place(kit.gear({ ...FAN.wheel, width: 0.006, bore: 0.01, spokes: 4, hub: [0.022, 0.012], rim: 1.8, bevel: 0 }), { at: [0, 0, FAN.z] }), { wear: 0.6 });
  return kit.pivot("planetenwerk-welle", [SHAFT, 0, 0], kit.mesh(kit.merge([...gears, top]), "messing"), kit.mesh(kit.merge(iron), "gusseisen"));
}
/** Zwei Flügel aus dünnem Blech an einem kleinen Trieb */
export function fan(kit: Kit): Object3D {
  const pair = fanPair(), blade = (side: number) => kit.place(kit.bevelBox(0.075, 0.0022, 0.05, { bevel: 0 }), { at: [side * (FAN.r - 0.038), 0, 0.07], rotate: [24 * side, 0, 0] });
  const small = [
    kit.place(kit.gear({ ...FAN.pinion, width: 0.012, bore: 0.004, bevel: 0 }), { at: [0, 0, FAN.z], rotate: [0, 0, pair.turn] }),
    turnAt(kit, [[0, 0.33], [0.005, 0.334], [0.005, 0.47], [0.008, 0.476], [0, 0.484]]),
    ...[1, -1].map((side) => kit.place(kit.bevelBox(FAN.r - 0.06, 0.005, 0.005, { bevel: 0 }), { at: [(side * (FAN.r - 0.06)) / 2, 0, FAN.z + 0.07] })),
    ...[1, -1].map((side) => kit.place(blade(side), { at: [0, 0, FAN.z] })),
  ];
  return kit.pivot("planetenwerk-windfang", [SHAFT + pair.at[0], pair.at[1], 0], kit.mesh(kit.merge(small.map((g) => brass(kit, g, { tone: 0.2, wear: 0.7, dirt: 0 }))), "messing"));
}
const turnAt = (kit: Kit, profile: V2[]): BufferGeometry => turn(kit, profile, 12);

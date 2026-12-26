// Der Hebel für die Läden an der Seite des Pults: Rastbogen aus Guss, Trommel mit drei Seilen, eines je Fenster. Sie laufen durch
// messinggefasste Löcher in den Boden. `pivot:hebel` steht aufrecht und kippt um X, die Bewegung liegt in `moebel.json`.
import type { BufferGeometry, Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

export const LEVER = { x: -0.492, y: 0.8, long: 0.66 } as const;
const ROPES = [-0.476, -0.49, -0.504] as const, DRUM = 0.052;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const rad = (deg: number): number => (deg * Math.PI) / 180;
const across = (kit: Kit, profile: readonly V2[], at: V3, segments = 22): BufferGeometry => kit.place(kit.lathe(profile, { segments, bevel: 0, crease: 36 }), { rotate: [0, 0, 90], at });

/** Was fest am Pult sitzt */
export function rack(kit: Kit): Goods {
  const { y } = LEVER, outer = 0.205, inner = 0.168, from = 42, to = 138, notch = 11;
  // Rastbogen: außen Zähne, innen glatt, dazu zwei Speichen zur Achse
  const teeth: V2[] = Array.from({ length: notch * 4 + 1 }, (_, i) => { const a = rad(from + ((to - from) * i) / (notch * 4)), r = i % 4 === 1 || i % 4 === 2 ? outer - 0.012 : outer; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const back: V2[] = Array.from({ length: 13 }, (_, i) => { const a = rad(to - ((to - from) * i) / 12); return [Math.cos(a) * inner, Math.sin(a) * inner]; });
  const quadrant = kit.place(kit.extrude([...teeth, ...back], { depth: 0.01, bevel: 0.0015, segments: 1, rim: 0 }), { rotate: [0, -90, 0], at: [-0.461, y, 0] });
  const spokes = [from + 6, to - 6].map((d) => kit.tube([[-0.466, y, 0], [-0.466, y + Math.sin(rad(d)) * 0.175, Math.cos(rad(d)) * 0.175]], 0.008, { radial: 8 }));
  const plate = kit.place(kit.extrude([[-0.07, -0.12], [0.07, -0.12], [0.085, 0.02], [0.05, 0.075], [-0.05, 0.075], [-0.085, 0.02]], { depth: 0.012, bevel: 0.003, segments: 1, rim: 0, round: 0.02 }), { rotate: [0, -90, 0], at: [-0.446, y, 0] });
  const bolts = kit.place(kit.rivets([[-0.055, -0.095, 0], [0.055, -0.095, 0], [-0.04, 0.055, 0], [0.04, 0.055, 0]], { radius: 0.008, style: "hex" }), { rotate: [0, -90, 0], at: [-0.458, y, 0] });
  const ropes = ROPES.map((u, i) => kit.tube([[u, y, -DRUM], [u + 0.001, 0.45, -DRUM - 0.004 * i], [u, -0.01, -DRUM - 0.006]], 0.0046, { radial: 7, bend: 0.2 }));
  const collars = ROPES.map((u) => kit.place(kit.lathe([[0.0052, 0], [0.0075, 0], [0.0072, 0.004], [0.0052, 0.004]], { segments: 10, bevel: 0 }), { at: [u, 0.004, -DRUM - 0.006] })), tread = kit.place(kit.bevelBox(0.062, 0.005, 0.05, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [-0.49, 0.0025, -DRUM - 0.006] });
  const wheel = across(kit, [[0, 0], [DRUM + 0.008, 0], [DRUM + 0.008, 0.004], [DRUM - 0.004, 0.0075], [DRUM + 0.006, 0.0125], [DRUM - 0.004, 0.0175], [DRUM + 0.006, 0.0225], [DRUM - 0.004, 0.0275], [DRUM + 0.008, 0.032], [DRUM + 0.008, 0.036], [0, 0.036]], [-0.471, y, 0], 26);
  const wound = ROPES.map((u) => kit.tube(Array.from({ length: 19 }, (_, i): V3 => { const a = rad(180 + i * 15); return [u, y + Math.sin(a) * DRUM, Math.cos(a) * DRUM]; }), 0.0046, { radial: 6, bend: 0.1 }));
  const hemp = (g: BufferGeometry) => own(kit.paint(kit.paint(g, { tone: -0.05, dirt: 0.35 }), { tone: -0.5, dirt: 0.8, where: ([, v]) => Math.max(0, 1 - v / 0.12) }));
  return { gusseisen: [quadrant, ...spokes, plate, wheel].map((g) => cast(g, { wear: 0.7 })), messing: [bolts, ...collars, tread], papier: [...ropes, ...wound].map(hemp) };
}

/** Was sich bewegt: Arm, Griff, Rastfeder */
export function arm(kit: Kit): Object3D {
  const { x, y, long } = LEVER, u = x - 0.024;
  const bar = kit.place(kit.extrude([[-0.017, -0.05], [0.017, -0.05], [0.02, 0], [0.0125, 0.12], [0.0085, long - 0.12], [-0.0085, long - 0.12], [-0.0125, 0.12], [-0.02, 0]], { depth: 0.012, bevel: 0.002, segments: 1, rim: 0 }), { rotate: [0, -90, 0], at: [0.006, 0, 0] });
  const hub = across(kit, [[0, 0], [0.026, 0], [0.028, 0.006], [0.02, 0.014], [0.012, 0.018], [0, 0.02]], [-0.005, 0, 0], 18), catchRod = kit.tube([[0, 0.17, 0.016], [0, long - 0.13, 0.014], [0, long - 0.09, 0.03], [0, long - 0.02, 0.036]], 0.0034, { radial: 6, bend: 0.02 }), pawl = kit.place(kit.bevelBox(0.012, 0.035, 0.014, { bevel: 0.002, segments: 1 }), { at: [0.012, 0.19, 0.008] });
  const ferrule = kit.place(kit.lathe([[0, 0], [0.014, 0], [0.0155, 0.006], [0.012, 0.018], [0, 0.018]], { segments: 14, bevel: 0 }), { at: [0, long - 0.13, 0] });
  const grip = kit.place(kit.lathe([[0, 0], [0.0125, 0], [0.017, 0.02], [0.0185, 0.05], [0.0165, 0.08], [0.0135, 0.092], [0.021, 0.104], [0.025, 0.121], [0.021, 0.138], [0.01, 0.146], [0, 0.147]], { segments: 18, bevel: 0, crease: 50 }), { at: [0, long - 0.114, 0] });
  kit.paint(grip, { wear: 0.12, dirt: 0.2 }); kit.paint(grip, { wear: 0.5, where: ([, v]) => Math.max(0, 1 - Math.abs(v - long + 0.045) / 0.03) });
  const brass = [bar, hub, ferrule].map((g) => own(kit.paint(kit.paintWear(g, { amount: 0.6, dirt: 0.4, radius: 0.006 }), { wear: 0.6, where: ([, v]) => (v > 0.42 ? 0.6 : 0) })));
  return kit.pivot("hebel", [u, y, 0], ...brass.map((g) => kit.mesh(g, "messing")), ...[catchRod, pawl].map((g) => kit.mesh(cast(g, { wear: 0.8 }), "gusseisen")), kit.mesh(own(grip), "lack-rot"));
}

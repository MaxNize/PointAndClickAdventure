// Hebel mit Kulisse und Raste. Der Hebel ruht unten, world3d hebt ihn um 2 × LEVER.swing in die obere Raste.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { coil, worn } from "../kit/switchgear.ts";
import { across, turned } from "../siegelpresse/parts.ts";
import { lay } from "./console.ts";
import { LEVER, LEVER_DOWN, leverPivot, PANEL, SECTOR, STATIONS } from "./layout.ts";

const RAD = Math.PI / 180;
/** Stück eines Bogens [r0, r1] um den Drehpunkt, Winkel gegen die Senkrechte der Fläche. */
function arc(from: number, to: number, r0: number, r1: number, step = 11): V2[] {
  const n = Math.max(1, Math.round((to - from) / step)), at = (r: number, i: number): V2 => { const a = (from + ((to - from) * i) / n) * RAD; return [Math.cos(a) * r, Math.sin(a) * r]; };
  return [...Array.from({ length: n + 1 }, (_, i) => at(r1, i)), ...Array.from({ length: n + 1 }, (_, i) => at(r0, n - i))];
}

/** Zwei Wangen mit Messingbahn, dazwischen läuft der Hebel. Die Lücken in der Bahn sind die Rasten. */
function sector(kit: Kit, x: number): Object3D[] {
  const { radius: r, reach, notch, depth } = SECTOR, s = LEVER.swing, upright = (g: BufferGeometry, u: number) => lay(kit, kit.place(g, { rotate: [0, -90, 0] }), x + u, LEVER.v, LEVER.w);
  const runs = [[-reach, -s - notch], [-s + notch, s - notch], [s + notch, reach]] as const;
  const wall = kit.extrude(arc(-reach, reach, r - 0.062, r - depth), { depth: 0.008, bevel: 0.0015, segments: 1, rim: 0, center: true });
  const rails = kit.merge(...runs.map(([a, b]) => kit.extrude(arc(a, b, r - depth - 0.001, r), { depth: 0.022, bevel: 0.003, segments: 1, rim: 0, center: true })));
  // Zwischen den Rasten schleift der Raststein die Bahn blank
  kit.paint(kit.paintWear(rails, { amount: 0.5 }), { wear: 0.9, where: ([px, py]) => (Math.abs(Math.atan2(py, px)) < (s + 8) * RAD && Math.hypot(px, py) > r - 0.004 ? 0.8 : 0) });
  return [-1, 1].flatMap((side) => [kit.mesh(upright(worn(wall.clone(), { wear: 0.6 }), side * SECTOR.x), "gusseisen"), kit.mesh(upright(rails.clone(), side * SECTOR.x), "messing")]);
}

/** Hebel, gebaut entlang +Z um den Drehpunkt, danach in die untere Raste gedreht. */
function lever(kit: Kit): Object3D[] {
  const l = LEVER.length, k = LEVER.knob, neck = l - k - 0.022, down = (g: BufferGeometry) => kit.place(g, { rotate: [-LEVER_DOWN, 0, 0] });
  const bar = kit.extrude([[0, -0.03], [0.1, -0.027], [neck, -0.016], [neck, 0.016], [0.1, 0.027], [0, 0.03]], { depth: 0.026, bevel: 0.005, segments: 2, rim: 0, center: true });
  const knob = Array.from({ length: 9 }, (_, i): V2 => { const a = (-66 + (i / 8) * 156) * RAD; return [Math.max(0, Math.cos(a) * k * (i === 8 ? 0 : 1)), l + Math.sin(a) * k * 0.96]; });
  const profile: V2[] = [[0, l - k * 0.9], [0.021, l - k * 0.9], ...knob];
  return [
    kit.mesh(down(worn(kit.place(bar, { rotate: [0, -90, 0] }), { wear: 1, flats: [[0, 1, 0.05], [0, 1, -0.05]] })), "gusseisen"),
    kit.mesh(down(kit.merge(across(kit, [[0, -0.034], [0.034, -0.034], [0.037, -0.03], [0.037, 0.03], [0.034, 0.034], [0, 0.034]], 12), kit.place(kit.bevelBox(0.106, 0.018, 0.024, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0, 0.17] }),
      kit.tube([[0, 0.031, 0.17], [0, 0.031, 0.262]], 0.0045, { radial: 6 }), kit.place(coil(0.0095, 0.06, 5, 0.002), { at: [0, 0.031, 0.19], rotate: [90, 0, 0] }))), "stahl-blank"),
    kit.mesh(down(kit.merge(turned(kit, [[0, neck - 0.012], [0.026, neck - 0.012], [0.028, neck - 0.008], [0.028, neck + 0.004], [0.02, neck + 0.01], [0.02, neck + 0.018], [0.025, neck + 0.022], [0.025, l - k * 0.82], [0, l - k * 0.82]], 12),
      // Klinke unter dem Knauf: Wer greift, zieht den Raststein zurück
      kit.place(kit.extrude([[0.2, 0.024], [0.262, 0.026], [0.272, 0.04], [0.325, 0.062], [0.33, 0.069], [0.322, 0.071], [0.264, 0.05], [0.254, 0.037], [0.2, 0.036]], { depth: 0.02, bevel: 0.002, segments: 1, rim: 0, center: true }), { rotate: [0, -90, 0] }))), "messing"),
    kit.mesh(down(kit.place(kit.paintWear(kit.lathe(profile, { segments: 18, bevel: 0 }), { amount: 0.3 }), { rotate: [90, 0, 0] })), "lack-rot"),
  ];
}

export function levers(kit: Kit): Object3D[] {
  return STATIONS.flatMap(({ x, lever: name }) => {
    const [, y, z] = leverPivot(x), a = LEVER_DOWN * RAD, grip: V3 = [0, Math.sin(a) * LEVER.length, Math.cos(a) * LEVER.length];
    const marks = kit.merge(...[-1, 1].map((s) => kit.place(kit.bevelBox(0.036, 0.014, 0.008, { bevel: 0.003, segments: 1, rim: 0 }), { at: [s * 0.088, 0, 0] })));
    return [
      ...sector(kit, x),
      kit.pivot(`hebel-${name}`, [x, y, z], ...lever(kit), kit.marker("anchor", `griff-${name}`, grip, grip)),
      kit.part(`marke-${name}`, kit.mesh(lay(kit, marks, x, LEVER.v + 0.13, PANEL.plate + 0.017), "leuchten-gruen", { castShadow: false })),
      kit.hotspot(`hotspot-hebel-${name}`, kit.place(kit.bevelBox(0.34, 0.86, 0.46, { bevel: 0 }), { at: [x, 0.8, 0.2] })),
    ];
  });
}

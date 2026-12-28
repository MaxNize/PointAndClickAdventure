// Was sich bewegt: Balken mit Zeiger, an jedem Ende eine Schale. Drei Ketten hängen an einem Dreistern senkrecht herunter, so ist auf der Schale Platz.
import type { Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { ARM, HANG, PAN, SPIDER } from "./masse.ts";

/** Balken mit Durchbruch: Gegen das Fenster sieht man durch ihn hindurch. Mitte im Ursprung */
function beam(kit: Kit): Object3D[] {
  const edge = (t: number) => 0.0085 + 0.0215 * (1 - t) ** 1.4, up = Array.from({ length: 11 }, (_, i): V2 => [(i / 10 - 0) * (ARM + 0.006), edge(i / 10)]);
  const outline: V2[] = [...up.map(([x, y]): V2 => [x, -y * 0.62]), ...[...up].reverse().map(([x, y]): V2 => [x, y]), ...up.slice(1).map(([x, y]): V2 => [-x, y]), ...[...up].reverse().slice(0, -1).map(([x, y]): V2 => [-x, -y * 0.62])];
  const slot = (s: 1 | -1): V2[] => { const p: V2[] = [[0.034, -0.0075], [0.034, 0.0155], [0.075, 0.0115], [0.13, 0.0065], [0.13, -0.0035], [0.075, -0.0055]]; return s > 0 ? p : p.map(([x, y]): V2 => [-x, y]).reverse(); };
  const bar = kit.place(kit.extrude({ outline, holes: [slot(1), slot(-1)] }, { depth: 0.011, bevel: 0.0014, segments: 1, rim: 0 }), { at: [0, 0, -0.0055] });
  const axle = kit.place(kit.lathe([[0, 0], [0.007, 0], [0.007, 0.05], [0, 0.05]], { segments: 16 }), { at: [0, 0, -0.025], rotate: [90, 0, 0] });
  const crown = kit.tube(kit.circle(0.013, 18).map(([x, y]): V3 => [x, y + 0.0415, 0]), 0.0028, { closed: true, radial: 7 });
  const ends = [1, -1].flatMap((s) => [kit.place(kit.lathe([[0, 0], [0.0065, 0], [0.0065, 0.024], [0, 0.024]], { segments: 12 }), { at: [s * ARM, 0, -0.012], rotate: [90, 0, 0] }), kit.tube([[s * (ARM + 0.004), 0.004, 0], [s * (ARM + 0.015), 0.011, 0], [s * (ARM + 0.013), 0.022, 0], [s * (ARM + 0.005), 0.0215, 0]], 0.0024, { radial: 7, taper: (t) => 1.2 - 0.6 * t })]);
  const pointer = kit.merge(kit.tube([[0, -0.016, 0.0235], [0, -0.112, 0.0235]], 0.0028, { radial: 7, taper: (t) => 1.3 - 0.5 * t }), kit.place(kit.extrude([[0, -0.036], [0.0085, -0.012], [0, 0], [-0.0085, -0.012]], { depth: 0.0025, bevel: 0.0005, segments: 1, rim: 0 }), { at: [0, -0.106, 0.0222] }), kit.place(kit.bevelBox(0.01, 0.014, 0.02, { bevel: 0.002 }), { at: [0, -0.012, 0.0155] }));
  return [kit.mesh(cast(kit.merge(bar, crown), { wear: 0.85 }), "gusseisen"), kit.mesh(kit.merge(axle, ...ends, pointer), "messing")];
}

/** Eine Schale, aufgehängt im Ursprung. `turn` dreht den Dreistern: eine Kette hinten, zwei vorn, dazwischen ragt Langes nach vorn heraus */
function pan(kit: Kit, dents: number): Object3D[] {
  const spokes = [270, 30, 150].map((a) => (a * Math.PI) / 180), out = PAN - 0.006, spot = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
  const dish = kit.lathe([[0, 0], [0.05, 0.0008], [PAN - 0.012, 0.005], [PAN - 0.001, 0.0135], [PAN, 0.0155], [PAN - 0.003, 0.0165], [PAN - 0.014, 0.0075], [0.05, 0.003], [0, 0.0022]], { segments: 44, bevel: 0.0005 });
  const beaten = kit.deform(kit.refine(dish, 0.022), (p) => { p.y += 0.0022 * (kit.noise(p.x * 38 + dents, p.z * 38, dents) - 0.5); });
  const hook = kit.tube([[0, -0.0065, 0], [0.0055, -0.001, 0], [0, 0.0075, 0], [-0.0055, -0.001, 0], [0, -0.0085, 0], [0, -SPIDER + 0.004, 0]], 0.0019, { radial: 7 }), knob = kit.place(kit.lathe([[0, 0], [0.006, 0.003], [0.0085, 0.009], [0.004, 0.015], [0, 0.0155]], { segments: 14, bevel: 0 }), { at: [0, -SPIDER - 0.006, 0] });
  const arms = spokes.map((a) => kit.tube([spot(a, 0.002, -SPIDER + 0.003), spot(a, out * 0.55, -SPIDER + 0.0065), spot(a, out, -SPIDER - 0.002)], 0.0026, { radial: 6, taper: (t) => 1.2 - 0.45 * t }));
  const links = spokes.map((a) => kit.chain({ path: [spot(a, out, -SPIDER - 0.002), spot(a, out + 0.001, -HANG + 0.013)], length: 0.021, width: 0.0125, wire: 0.0027 }));
  return [kit.mesh(kit.paintWear(kit.paint(kit.place(beaten, { at: [0, -HANG, 0] }), { tone: 0.2, dirt: 0.35 }), { amount: 0.9, radius: 0.012, dirt: 0.5 }), "messing"), kit.mesh(kit.merge(hook, knob, ...arms, ...links), "gusseisen")];
}

/** Balken mit Schalen im Drehpunkt. `left` und `right` liegen auf den Schalen, ihr Ursprung ist die Mitte der Schalenfläche */
export function balken(kit: Kit, at: V3, left: Object3D[], right: Object3D[]): Object3D {
  const on = (list: Object3D[]) => { const g = kit.group(...list); g.position.y = -HANG + 0.003; return g; };
  return kit.pivot("waage-balken", at, ...beam(kit), kit.pivot("waage-schale-links", [-ARM, 0, 0], ...pan(kit, 2), on(left)), kit.pivot("waage-schale-rechts", [ARM, 0, 0], ...pan(kit, 5), on(right)));
}

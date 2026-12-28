// Hocker, Fuß und Säule der Waage: alles, was steht. Schwarz gegen das Fenster, unten dunkle Schuhe, damit sie nicht schwebt.
import type { Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import { walnut } from "../kit/joinery.ts";
import { bead } from "../kit/mend.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { AXIS, BASE, SEAT, STOP } from "./masse.ts";

const LEGS = [90, 210, 330].map((a) => (a * Math.PI) / 180), onLeg = (a: number, y: number): V3 => { const r = 0.158 - (0.062 * y) / SEAT; return [Math.cos(a) * r, y, Math.sin(a) * r * 0.95]; };

/** Hocker mit drei gespreizten Beinen und einem Ring aus Stäben, der Sitz in der Mitte abgewetzt */
function stool(kit: Kit): Object3D[] {
  const seat = kit.lathe([[0, 0], [0.135, 0], [0.158, 0.008], [0.168, 0.02], [0.166, 0.032], [0.156, 0.037], [0.1, 0.0365], [0, 0.036]], { segments: 48 });
  const leg = (a: number) => kit.tube([0.02, 0.2, 0.36, 0.5, SEAT - 0.02].map((y) => onLeg(a, y)), 0.0165, { radial: 12, bend: 0, taper: (t) => 0.86 + 0.42 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 2 + 0.1 * Math.sin(t * 40) * Math.exp(-(((t - 0.78) / 0.07) ** 2)) });
  const rail = (i: number) => kit.tube([onLeg(LEGS[i]!, 0.24 + i * 0.035), onLeg(LEGS[(i + 1) % 3]!, 0.24 + i * 0.035)], 0.0095, { radial: 10, taper: (t) => 0.8 + 0.5 * Math.sin(t * Math.PI) });
  const shoes = LEGS.map((a) => { const [x, , z] = onLeg(a, 0.01); return kit.place(kit.lathe([[0, 0], [0.03, 0], [0.0305, 0.006], [0.0225, 0.011], [0.0205, 0.034], [0, 0.034]], { segments: 18, bevel: 0.0008 }), { at: [x, 0, z] }); });
  const top = kit.paint(kit.place(seat, { at: [0, SEAT - 0.037, 0] }), { wear: 0.7, where: ([x, y, z]) => (y > SEAT - 0.01 ? Math.max(0, 1 - Math.abs(Math.hypot(x, z) - 0.15) / 0.02) : 0) });
  return [kit.mesh(walnut(kit, kit.merge(top, ...LEGS.map(leg), ...[0, 1, 2].map(rail)), -0.15), "holz-dunkel"), kit.mesh(kit.merge(...shoes), "gummi")];
}

/** Fuß der Waage: Platte auf Filz, Säule mit Ringen, oben die Gabel für die Schneide. Sie ist einmal gebrochen und geleimt. */
function stand(kit: Kit): Object3D[] {
  const plate = kit.merge(kit.place(kit.bevelBox(0.25, 0.022, 0.15, { bevel: 0.005 }), { at: [0, SEAT + 0.015, 0] }), kit.place(kit.bevelBox(0.2, 0.024, 0.115, { bevel: 0.007 }), { at: [0, SEAT + 0.038, 0] }));
  const felt = kit.place(kit.bevelBox(0.262, 0.005, 0.162, { bevel: 0.001 }), { at: [0, SEAT + 0.0022, 0] });
  const profile: V2[] = [[0, 0], [0.036, 0], [0.037, 0.008], [0.026, 0.018], [0.019, 0.034], [0.0235, 0.042], [0.019, 0.05], [0.0135, 0.075], [0.0115, 0.2], [0.0125, 0.36], [0.0185, 0.372], [0.0185, 0.382], [0.012, 0.39], [0.0105, 0.44], [0.017, 0.453], [0.014, 0.466], [0, 0.468]];
  const column = kit.place(kit.lathe(profile, { segments: 28 }), { at: [0, BASE, 0] });
  // Gabel: zwei Wangen hinter und vor dem Balken, darüber eine Spitze
  const y0 = BASE + 0.462, high = AXIS - y0, cheek: V2[] = [[-0.015, 0], [0.015, 0], [0.011, high + 0.012], [0, high + 0.02], [-0.011, high + 0.012]];
  const fork = kit.merge(...[-0.0215, 0.0155].map((z) => kit.place(kit.extrude(cheek, { depth: 0.006, bevel: 0.0012, segments: 1, rim: 0 }), { at: [0, y0, z] })), kit.place(kit.bevelBox(0.024, 0.01, 0.043, { bevel: 0.002 }), { at: [0, y0, 0] }));
  const crack = (h: number, tilt: number, r: number) => bead(kit, Array.from({ length: 15 }, (_, i): V3 => { const a = (i / 14) * 2 * Math.PI; return [Math.cos(a) * r, BASE + h + tilt * Math.cos(a - 0.6) + 0.002 * Math.sin(a * 5), Math.sin(a) * r]; }), { r: 0.0026, normal: [0, 1, 0] });
  const drip = bead(kit, [[0.03, SEAT + 0.0515, 0.05], [0.036, SEAT + 0.047, 0.0585], [0.037, SEAT + 0.034, 0.0595], [0.041, SEAT + 0.027, 0.066], [0.042, SEAT + 0.022, 0.0765], [0.042, SEAT + 0.012, 0.0768]], { r: 0.0032, normal: [0, 0, 1] });
  return [kit.mesh(felt, "gummi"), kit.mesh(cast(kit.merge(plate, column, fork), { wear: 0.75 }), "gusseisen"), kit.mesh(kit.merge(crack(0.028, 0.005, 0.0225), drip), "wachs", { castShadow: false })];
}

/** Bogen mit Strichen hinter der Zeigerspitze. In der Mitte, wo beide gleich stehen, ein langer Strich. */
function dial(kit: Kit): Object3D[] {
  const R = 0.13, at = (deg: number, r: number): V2 => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * r, AXIS - Math.cos(a) * r]; }, span = STOP + 3, arc = (r: number, back = false) => Array.from({ length: 25 }, (_, i) => at((back ? -1 : 1) * span * (i / 12 - 1), r));
  const plate = kit.place(kit.extrude([...arc(R + 0.022), ...arc(R - 0.004, true)], { depth: 0.003, bevel: 0.0007, segments: 1, rim: 0 }), { at: [0, 0, 0.0135] });
  const ticks = Array.from({ length: 13 }, (_, i) => i - 6).map((i) => { const long = i === 0 ? 0.016 : i % 3 ? 0.006 : 0.01, [x, y] = at((i / 6) * STOP, R + 0.0195 - long / 2); return kit.place(kit.bevelBox(i === 0 ? 0.0032 : 0.0018, long, 0.0012, { bevel: 0 }), { at: [x, y, 0.0172], rotate: [0, 0, (i / 6) * STOP] }); });
  return [kit.mesh(kit.paint(plate, { tone: 0.3 }), "messing"), kit.mesh(kit.merge(...ticks), "tafel", { castShadow: false })];
}
export const gestell = (kit: Kit): Object3D[] => [...stool(kit), ...stand(kit), ...dial(kit)];

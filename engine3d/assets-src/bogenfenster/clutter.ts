// Kram auf der Fensterbank, im Gegenlicht: Kaktus, Pinsel im Glas, Sanduhr, angelehntes Rad (Original W 146 bis 153).
import type { Object3D } from "three";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { ARCH } from "./measures.ts";

const Y = ARCH.sill + 0.001;
export function clutter(kit: Kit): Object3D {
  const random = kit.rng("fensterbank"), at = (g: Parameters<Kit["place"]>[0], x: number, y: number, z: number, rotate?: V3) => kit.place(g, { at: [x, Y + y, z], ...(rotate && { rotate }) });
  // Kaktus mit Rippen und zwei Armen
  const ribs = (g: Parameters<Kit["place"]>[0], n: number, deep: number) => kit.deform(g, (p) => { const k = 1 - deep * (0.5 + 0.5 * Math.cos(Math.atan2(p.z, p.x) * n)); p.x *= k; p.z *= k; });
  const stem = (r: number, h: number) => ribs(kit.lathe([[0, 0], [r * 0.8, 0], [r, h * 0.35], [r * 0.95, h * 0.75], [r * 0.6, h * 0.94], [0, h]], { segments: 24, bevel: 0 }), 8, 0.2);
  const arm = (side: number, low: number, h: number) => [kit.tube([[side * 0.02, low, 0], [side * 0.062, low + 0.004, 0.004], [side * 0.066, low + 0.04, 0.004]], 0.013, { bend: 0.02, radial: 10 }), kit.place(stem(0.0165, h), { at: [side * 0.066, low + 0.032, 0.004] })];
  const pot = kit.lathe([[0, 0], [0.047, 0], [0.062, 0.098], [0.07, 0.1], [0.07, 0.126], [0.06, 0.126], [0.058, 0.108], [0, 0.108]], { segments: 26 });
  // Pinsel: Stiel, Zwinge, Borsten
  const brushes = [[-0.012, 0.23, 14, 3], [0.014, 0.27, -5, -6], [0.004, 0.2, -19, 5], [-0.006, 0.245, 4, 9]].map(([x, long, lean, back]) => ({ x, long, lean, back }));
  const brush = (profile: (long: number) => V2[], segments = 9) => brushes.map(({ x, long, lean, back }) => kit.place(kit.lathe(profile(long), { segments, bevel: 0 }), { at: [-0.77 + x, Y + 0.014, 0.035], rotate: [back, 0, lean] }));
  const jar = kit.lathe([[0, 0], [0.05, 0], [0.054, 0.012], [0.054, 0.12], [0.05, 0.132], [0.046, 0.132], [0.049, 0.118], [0.049, 0.014], [0, 0.012]], { segments: 26 });
  // Sanduhr: Sand unten als Kegel, oben eine Mulde
  const glass: V2[] = [[0, 0.013], [0.036, 0.016], [0.044, 0.035], [0.04, 0.068], [0.006, 0.1], [0.04, 0.132], [0.044, 0.165], [0.036, 0.184], [0, 0.187]], hour: [number, number, number] = [0.79, 0, 0.03];
  const post = kit.ring(0.05, 3, { axis: "y", center: [hour[0], 0, hour[2]], start: 20 });
  const wheel = kit.gear({ teeth: 14, module: 0.0125, width: 0.018, bore: 0.03, spokes: 5, flank: 1 }), lean = 12;
  return kit.group(
    kit.mesh(kit.merge(at(stem(0.036, 0.21), -1.03, 0.108, 0.02), ...[...arm(-1, 0.07, 0.07), ...arm(1, 0.1, 0.055)].map((g) => at(g, -1.03, 0.108, 0.02))), "gummi"),
    kit.mesh(kit.merge(at(pot, -1.03, 0, 0.02)), "stein"),
    kit.mesh(at(jar, -0.77, 0, 0.035), "glas"),
    kit.mesh(kit.merge(brush((l) => [[0, 0], [0.004, 0], [0.0062, l * 0.6], [0.0045, l]].map(([r, y]) => [r, y] as V2).concat([[0, l]]))), "holz"),
    kit.mesh(kit.merge(brush((l) => [[0, l - 0.002], [0.006, l - 0.002], [0.0072, l + 0.022], [0, l + 0.022]])), "messing"),
    kit.mesh(kit.merge(brush((l) => [[0, l + 0.02], [0.0068, l + 0.02], [0.0105, l + 0.04], [0.003, l + 0.066], [0, l + 0.067]])), "stoff"),
    kit.mesh(kit.merge(...[0, 0.187].map((y) => at(kit.lathe([[0, 0], [0.058, 0], [0.061, 0.004], [0.058, 0.013], [0, 0.013]], { segments: 26 }), hour[0], y, hour[2])), ...post.map(([x, , z]) => kit.tube([[x, Y + 0.01, z], [x, Y + 0.19, z]], 0.0042, { radial: 8 }))), "messing"),
    kit.mesh(at(kit.lathe(glass, { segments: 24 }), ...hour), "glas"),
    kit.mesh(kit.merge(at(kit.lathe([[0, 0.018], [0.034, 0.018], [0.04, 0.034], [0.012, 0.058], [0, 0.064]], { segments: 18, bevel: 0 }), ...hour), at(kit.lathe([[0, 0.102], [0.006, 0.104], [0.032, 0.13], [0.03, 0.132], [0, 0.122]], { segments: 18, bevel: 0 }), ...hour)), "papier"),
    // Rad lehnt an der Laibung
    kit.mesh(kit.place(wheel, { at: [1.13, Y + 0.0995, -0.06 + random() * 0.01], rotate: [-lean, -32, 6] }), "gusseisen"),
  );
}

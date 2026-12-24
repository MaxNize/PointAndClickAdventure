// Der Kopf: ein Schild am Bug, aus dem zwei Fühler nach vorn laufen und sich treffen. Dort hängt die Laterne und pendelt.
import type { BufferGeometry, Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";

/** Gelenk der Fühler am Bug und Haken der Laterne, von dort aus */
const ROOT: V3 = [0, 1.49, 1.3], HOOK: V3 = [0, -0.11, 0.51];
const mirror = (p: readonly V3[]): V3[] => p.map(([x, y, z]) => [-x, y, z]);

function shield(kit: Kit): Object3D[] {
  const plate = kit.place(kit.lathe([[0, 0.17], [0.06, 0.164], [0.13, 0.135], [0.19, 0.08], [0.22, 0.02], [0.226, 0], [0.216, -0.012], [0.19, 0], [0.12, 0.06], [0, 0.09]], { segments: 40 }), { at: [0, 1.485, 1.2], rotate: [64, 0, 0], scale: [1.4, 1.5, 0.86] });
  const rim = kit.place(kit.tube(kit.ring(0.223, 40, { axis: "y" }), 0.009, { closed: true, radial: 8 }), { at: [0, 1.485, 1.2], rotate: [64, 0, 0], scale: [1.4, 1.5, 0.86] });
  const sockets = [1, -1].map((s) => kit.place(kit.lathe([[0, -0.05], [0.045, -0.04], [0.05, 0.0], [0.042, 0.035], [0.03, 0.045], [0, 0.045]], { segments: 22 }), { at: [s * 0.2, 1.495, 1.31], rotate: [62, 0, s * -18], scale: 1.35 }));
  return [kit.mesh(kit.paintWear(plate, { amount: 0.3, dirt: 0.4 }), "nietenstahl"), kit.mesh(kit.merge(rim), "messing"), kit.mesh(cast(kit.merge(...sockets), { wear: 0.8 }), "gusseisen")];
}

/** Fühler aus verleimten Holzlagen, mit Ringen wie Glieder, zur Spitze dünner */
function arms(kit: Kit): Object3D[] {
  const path: V3[] = smoothed([[0.2, 0, 0], [0.245, 0.085, 0.12], [0.2, 0.095, 0.27], [0.11, 0.01, 0.41], [0.02, -0.095, 0.505]]);
  const taper = (t: number) => 1 - 0.6 * t, wood = [path, mirror(path)].map((p) => kit.tube(p, 0.042, { radial: 12, taper }));
  const rings: BufferGeometry[] = [path, mirror(path)].flatMap((p) => [3, 7, 11, 15, 19, 22].map((i) => { const a = p[i]!, b = p[i + 1]!, r = 0.042 * taper(i / (p.length - 1)); return kit.place(kit.lathe([[r - 0.003, -0.008], [r + 0.005, -0.006], [r + 0.005, 0.006], [r - 0.003, 0.008]], { segments: 16 }), { at: a, up: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] }); }));
  const yoke = kit.place(kit.lathe([[0, -0.03], [0.02, -0.026], [0.024, 0], [0.018, 0.024], [0.006, 0.034], [0, 0.036]], { segments: 18 }), { at: [HOOK[0], HOOK[1] + 0.016, HOOK[2]], rotate: [62, 0, 0] });
  const eye = kit.place(kit.tube(kit.ring(0.014, 14, { axis: "x" }), 0.0035, { closed: true, radial: 6 }), { at: [0, HOOK[1] - 0.012, HOOK[2]] });
  return [kit.mesh(kit.paintWear(kit.merge(...wood), { amount: 0.6 }), "holz-dunkel"), kit.mesh(kit.merge(...rings, yoke, eye), "messing")];
}
function smoothed(p: V3[]): V3[] {
  const out: V3[] = [], n = 6;
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)]!, p[i]!, p[i + 1]!, p[Math.min(p.length - 1, i + 2)]!], t = k / n;
    out.push([0, 1, 2].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * t + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t ** 3)) as unknown as V3);
  }
  return [...out, p.at(-1)!];
}

/** Laterne an kurzer Kette: Haube, Glas zwischen vier Stäben, Flamme. Mitte der Flamme 26 cm unter dem Haken */
function lantern(kit: Kit): Object3D[] {
  const chain = kit.chain({ path: [[0, -0.02, 0], [0, -0.13, 0]], length: 0.024 }), at = (g: BufferGeometry, y: number) => kit.place(g, { at: [0, y, 0] });
  const hat = at(kit.lathe([[0.056, -0.004], [0.06, 0], [0.05, 0.012], [0.03, 0.03], [0.022, 0.034], [0.022, 0.046], [0.012, 0.056], [0, 0.058]] as V2[], { segments: 28 }), -0.19), base = at(kit.lathe([[0, -0.03], [0.02, -0.03], [0.026, -0.022], [0.05, -0.012], [0.055, 0], [0.05, 0.008], [0, 0.008]], { segments: 28 }), -0.315);
  const bars = kit.ring(0.05, 4, { axis: "y", start: 45 }).map(([x, , z]) => kit.tube([[x, -0.31, z], [x * 1.08, -0.25, z * 1.08], [x, -0.19, z]], 0.0034, { radial: 6, bend: 0.03 })), hoop = kit.tube(kit.ring(0.054, 28, { axis: "y", center: [0, -0.25, 0] }), 0.003, { closed: true, radial: 6 });
  const glass = at(kit.lathe([[0.036, 0], [0.045, 0.03], [0.047, 0.055], [0.043, 0.085], [0.034, 0.112]], { segments: 26 }), -0.305), flame = at(kit.lathe([[0, 0], [0.013, 0.008], [0.019, 0.026], [0.014, 0.05], [0.006, 0.07], [0, 0.08]], { segments: 14 }), -0.297);
  return [kit.mesh(kit.merge(chain, hat, base, ...bars, hoop), "messing"), kit.mesh(glass, "glas", { castShadow: false }), kit.mesh(flame, "leuchten-gold", { castShadow: false }), kit.marker("light", "gefaehrt-laterne", [0, -0.262, 0])];
}

export function kopf(kit: Kit): Object3D[] {
  const lamp = kit.group(...lantern(kit));
  lamp.scale.setScalar(1.25);
  return [...shield(kit), kit.pivot("gefaehrt-fuehler", ROOT, ...arms(kit), kit.pivot("gefaehrt-laterne", [HOOK[0], HOOK[1] - 0.018, HOOK[2]], lamp))];
}

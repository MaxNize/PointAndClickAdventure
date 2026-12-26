// Abzeichen auf der Brust: dieselbe Form wie geliefert, ein Ring um eine aufrechte Tafel, aber als gearbeitetes Teil. Eine dunkle Scheibe
// mit schmaler Fassung trägt es. Hell ist nur ein feiner Ring und die kleine Tafel darin.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { keyed, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { onTrunk, outward } from "./cut.ts";

/** Mitte der Scheibe und ihr Halbmesser */
const AT = v3(0, 1.2475, 0.08), R = 0.0262;
/** Tafel: halbe Breite und Höhe, Rundung der Ecken */
const PLATE = { w: 0.0052, h: 0.0074, r: 0.0014 } as const;
type Frame = { at(x: number, y: number, z: number): Vector3 };
function frame(): Frame {
  const o = onTrunk(AT, 0.0052), n = outward(o), x = v3(1, 0, 0).addScaledVector(n, -n.x).normalize(), y = n.clone().cross(x);
  return { at: (a, b, c) => o.clone().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(n, c) };
}
/** Drehkörper um die Mitte: Halbmesser und Höhe je Stelle */
function turned(net: Net, { at }: Frame, sides: number, rings: readonly (readonly [number, number])[], wear = (_: number) => 0): void {
  const last = rings.length - 1;
  net.grid(sides, last, (u, v) => { const [r, z] = rings[Math.round(v * last)]!, a = -u * Math.PI * 2; return at(Math.sin(a) * r, Math.cos(a) * r, z); }, { closed: true, wear: (_, v) => wear(rings[Math.round(v * last)]![0]) });
}
/** Umriss der Tafel, `grow` Meter weiter */
function outline(u: number, grow: number): readonly [number, number] {
  const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = PLATE.w + grow, h = PLATE.h + grow, k = (Math.abs(c / w) ** 7 + Math.abs(s / h) ** 7) ** (-1 / 7);
  return [c * k, s * k];
}
function slab(net: Net, { at }: Frame, sides: number, rings: readonly (readonly [number, number])[]): void {
  const last = rings.length - 1;
  net.grid(sides, last, (u, v) => { const [grow, z] = rings[Math.round(v * last)]!, [x, y] = outline(u, Math.max(grow, -PLATE.w * 0.98)); return at(x, y, z); }, { closed: true, wear: () => 0.3 });
}
export function buildBadge(paint: { glow: RGB; metal: RGB }): { glow: Net; mount: Net } {
  const glow = new Net("material", paint.glow), mount = new Net("fassung", paint.metal), on = frame();
  // Scheibe: außen eine runde Fassung, innen flach vertieft, in der Mitte der Rahmen der Tafel
  turned(mount, on, 72, [[0.0008, 0.0001], [0.009, 0.0001], [0.0165, 0.0002], [0.0192, 0.0007], [0.0205, 0.0009], [0.0229, 0.0009], [0.0238, 0.0018], [0.0247, 0.0026], [0.0256, 0.0026], [R, 0.0018], [R + 0.0002, 0.0004], [R - 0.0002, -0.0012], [R - 0.003, -0.0024]], (r) => 0.6 * smooth(0.0236, 0.025, r));
  slab(mount, on, 40, [[0.0002, 0.0011], [0.0003, 0.002], [0.0009, 0.0024], [0.0015, 0.0021], [0.0018, 0.0011], [0.0024, -0.0002]]);
  // Leuchtend: feiner Ring in seiner Rille, 1,1 mm breit, und die Tafel
  const line = keyed([[0, 0.0206], [0.3, 0.02085], [0.5, 0.0215], [0.7, 0.02215], [1, 0.0224]]);
  glow.grid(72, 4, (u, v) => { const a = -u * Math.PI * 2, r = line(v); return on.at(Math.sin(a) * r, Math.cos(a) * r, 0.0009 + 0.0007 * Math.sin(Math.PI * v)); }, { closed: true });
  slab(glow, on, 32, [[-0.0056, 0.0021], [-0.0036, 0.0021], [-0.0012, 0.0019], [-0.0002, 0.0014], [0.0002, 0.0006]]);
  return { glow, mount };
}

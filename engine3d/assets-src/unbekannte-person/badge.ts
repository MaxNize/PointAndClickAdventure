// Abzeichen auf der Brust: dieselbe Form wie geliefert, ein Ring um eine aufrechte Tafel, aber als gearbeitetes Teil. Eine dunkle Scheibe
// mit schmaler Fassung trägt es. Hell ist nur ein feiner Ring und die kleine Tafel darin.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { keyed, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { onTrunk, outward } from "./cut.ts";

/** Mitte der Scheibe und ihr Halbmesser */
const AT = v3(0, 1.2475, 0.08), R = 0.0248;
/** Tafel: halbe Breite und Höhe, Rundung der Ecken */
const PLATE = { w: 0.0062, h: 0.0089, r: 0.0021 } as const;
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
/** Umriss der Tafel mit runden Ecken, `grow` Meter weiter. Acht Punkte je Viertel, sieben davon auf der Ecke. */
function outline(u: number, grow: number): readonly [number, number] {
  const w = PLATE.w + grow, h = PLATE.h + grow, r = Math.min(Math.max(PLATE.r + grow * 0.6, 0.0004), w, h), i = Math.round(u * 32) % 32, corner = Math.floor(i / 8), a = (corner + (i % 8) / 7) * (Math.PI / 2), x = corner === 0 || corner === 3 ? 1 : -1, y = corner < 2 ? 1 : -1;
  return [x * (w - r) + Math.cos(a) * r, y * (h - r) + Math.sin(a) * r];
}
function slab(net: Net, { at }: Frame, sides: number, rings: readonly (readonly [number, number])[]): void {
  const last = rings.length - 1;
  net.grid(sides, last, (u, v) => { const [grow, z] = rings[Math.round(v * last)]!, /* Mitte geschlossen */ shut = grow <= -PLATE.w ? 0 : 1, [x, y] = outline(u, shut ? grow : 0); return at(x * shut, y * shut, z); }, { closed: true, wear: () => 0.3 });
}
export function buildBadge(paint: { glow: RGB; metal: RGB }): { glow: Net; mount: Net } {
  const glow = new Net("material", paint.glow), mount = new Net("fassung", paint.metal), on = frame();
  // Scheibe: außen eine runde Fassung, innen flach vertieft, in der Mitte der Rahmen der Tafel
  turned(mount, on, 60, [[0.0008, 0.0001], [0.009, 0.0001], [0.0155, 0.0002], [0.0182, 0.0007], [0.0195, 0.0009], [0.0216, 0.0009], [0.0225, 0.0018], [0.0233, 0.0025], [0.0242, 0.0025], [R, 0.0018], [R + 0.0002, 0.0004], [R - 0.0002, -0.0012], [R - 0.003, -0.0024]], (r) => 0.6 * smooth(0.0223, 0.0236, r));
  slab(mount, on, 32, [[0.0002, 0.0011], [0.0003, 0.002], [0.0009, 0.0024], [0.0015, 0.0021], [0.0018, 0.0011], [0.0024, -0.0002]]);
  // Leuchtend: feiner Ring in seiner Rille, 1,9 mm breit: Schmaler zerfällt er aus der Ferne in Punkte, und die Tafel
  const line = keyed([[0, 0.0196], [0.3, 0.0199], [0.5, 0.02055], [0.7, 0.0212], [1, 0.0215]]);
  glow.grid(72, 4, (u, v) => { const a = -u * Math.PI * 2, r = line(v); return on.at(Math.sin(a) * r, Math.cos(a) * r, 0.0009 + 0.0007 * Math.sin(Math.PI * v)); }, { closed: true });
  slab(glow, on, 32, [[-PLATE.w, 0.0021], [-0.0045, 0.0021], [-0.0012, 0.0019], [-0.0002, 0.0014], [0.0002, 0.0006]]);
  return { glow, mount };
}

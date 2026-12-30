// Handgeschnitztes Spielzeugpferd: eine Form, zweimal gebaut. Schaut nach +X, Hufe bei y = 0.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";

type Field = (x: number, y: number, z: number) => number;
function shapes(kit: Kit): { body: Field; mane: Field; tail: Field } {
  const { join } = kit.sculpt, { limb, capsule, egg } = kit.sdf;
  const trunk = join([
    { shape: limb([[-0.037, 0.066, 0], [-0.004, 0.0635, 0], [0.031, 0.067, 0]], [0.0185, 0.0165, 0.018]) },
    { shape: limb([[0.03, 0.07, 0], [0.043, 0.09, 0], [0.049, 0.106, 0]], [0.0155, 0.0118, 0.0098]), k: 0.012 },
    { shape: limb([[0.047, 0.108, 0], [0.062, 0.1005, 0], [0.0735, 0.0925, 0]], [0.0105, 0.0085, 0.0062]), k: 0.006 },
    ...[-1, 1].flatMap((s) => [
      { shape: capsule([0.0435, 0.115, s * 0.0055], [0.0425, 0.1265, s * 0.0072], 0.0036, 0.0014), k: 0.003 },
      { shape: egg([-0.036, 0.056, s * 0.0085], [0.0135, 0.0165, 0.0085]), k: 0.008 },
      { shape: limb([[-0.037, 0.052, s * 0.0112], [-0.043, 0.027, s * 0.0118], [-0.0395, 0.006, s * 0.0122]], [0.0092, 0.006, 0.0062]), k: 0.006 },
      { shape: limb([[0.03, 0.052, s * 0.0108], [0.0325, 0.027, s * 0.0116], [0.0335, 0.006, s * 0.012]], [0.0084, 0.0058, 0.0062]), k: 0.006 },
    ]),
  ]);
  // Messerspuren: flache Schnitte statt glatter Rundung
  const cut: Field = (x, y, z) => 0.0009 * Math.abs(Math.sin(x * 210 + y * 90 + 14 * kit.noise(x * 30, y * 30, z * 30)) * Math.cos(y * 170 - z * 120));
  const body: Field = (x, y, z) => Math.max(trunk(x, y, z) + cut(x, y, z), 0.0002 - y);
  const mane = join([{ shape: limb([[0.0535, 0.1185, 0], [0.041, 0.1165, 0], [0.0305, 0.101, 0], [0.0185, 0.0835, 0]], [0.0042, 0.0062, 0.0066, 0.004]) }]);
  const tail = join([{ shape: limb([[-0.052, 0.0755, 0], [-0.063, 0.071, 0], [-0.0675, 0.052, 0], [-0.0645, 0.0315, 0]], [0.0048, 0.0064, 0.0068, 0.0024]) }]);
  const comb = (f: Field): Field => (x, y, z) => f(x, y, z) + 0.001 * Math.sin((x * 0.8 + y) * 520);
  return { body, mane: comb(mane), tail: comb(tail) };
}
/** Zaumzeug und Sattelgurt aus dünnem rotem Band */
function tack(kit: Kit): BufferGeometry[] {
  const band = (points: V3[], wide: number, closed = false) => kit.tube(points, 0.001, { closed, bend: 0, radial: 5, taper: () => wide });
  const hoop = (c: V3, ry: number, rz: number, lean: number) => band(Array.from({ length: 18 }, (_, i): V3 => { const a = (i / 18) * Math.PI * 2, y = Math.cos(a) * ry; return [c[0] + y * lean, c[1] + y, c[2] + Math.sin(a) * rz]; }), 1.1, true);
  return [hoop([0.0655, 0.0985, 0], 0.0083, 0.0083, 0.55), hoop([0.0125, 0.0648, 0], 0.0182, 0.0178, 0), ...[-1, 1].map((s) => band([[0.0645, 0.099, s * 0.0083], [0.051, 0.1, s * 0.0106], [0.037, 0.0905, s * 0.0132], [0.022, 0.0835, s * 0.0088]], 0.9))];
}
/** Schmutz und Abrieb sitzen, wo eine Hand das Pferd hält: am Rücken, am Hals und an den Ohren. */
const held = ([x, y]: V3): number => Math.max(Math.exp(-(((x + 0.002) / 0.034) ** 2) - ((y - 0.074) / 0.02) ** 2), Math.exp(-(((x - 0.044) / 0.014) ** 2) - ((y - 0.107) / 0.022) ** 2));

export function horse(kit: Kit, worn: boolean): Goods {
  const { body, mane, tail } = shapes(kit), carve = (shape: Field, min: V3, max: V3, triangles: number, cell: number) => kit.sculpt.mesh(shape, { min, max, cell, triangles });
  const wood = kit.uv(carve(body, [-0.062, -0.004, -0.026], [0.084, 0.132, 0.026], 3000, 0.0026), "grain", { along: "x" }), hair = [carve(mane, [0.01, 0.075, -0.012], [0.062, 0.128, 0.012], 360, 0.0026), carve(tail, [-0.08, 0.026, -0.012], [-0.044, 0.085, 0.012], 280, 0.0026)];
  const eyes = [-1, 1].map((s) => kit.place(kit.lathe([[0.0021, 0], [0.0015, 0.0007], [0, 0.001]], { segments: 10, bevel: 0 }), { at: [0.0565, 0.1068, s * 0.0083], up: [0.25, 0.15, s] }));
  const paint = (g: BufferGeometry, tone: number, rubbed: number) => {
    kit.paint(g, { tone, dirt: worn ? 0.12 : 0 });
    if (!worn) return own(g);
    kit.paint(g, { tone: 0.95, wear: 0.85, dirt: 0, where: (p) => Math.min(1, rubbed * held(p) * (0.55 + 0.9 * kit.noise(p[0] * 70, p[1] * 70, p[2] * 70))) });
    return own(kit.paint(g, { tone: -0.5, dirt: 0.7, where: (p) => 0.6 * Math.max(0, kit.noise(p[0] * 55, p[1] * 45, p[2] * 55 + 3) - 0.55) * 2.4 * (1 - held(p)) }));
  };
  return { holz: [paint(wood, 0.72, 0.9)], leder: [...hair.map((g) => paint(g, worn ? 0.1 : -0.5, 1)), ...eyes.map((g) => own(kit.paint(g, { tone: -1 })))], "lack-rot": tack(kit).map((g) => paint(g, worn ? -0.75 : -0.35, 1.1)) };
}

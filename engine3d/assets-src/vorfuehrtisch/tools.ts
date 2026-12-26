// Was immer auf dem Vorführtisch bleibt: Waage mit Eisen und Kupfer (Alchemie-Techniken), Mörser für den Schwerspat, Spirituslampe hinter
// dem Schiefer, ein Tuch über der Kante. Plätze für Klärwasser, Bindeleim, Honors Blei und den Leuchtstein bleiben frei.
import { cast } from "../kit/fittings.ts";
import type { Kit, V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import { TOP } from "./top.ts";

/** Balkenwaage, 29 cm hoch. Kupfer wiegt schwerer als das gleiche Stück Eisen, also steht sie schief. */
function scales(kit: Kit): Goods {
  const tilt = 5, half = 0.112, high = 0.262, rad = (tilt * Math.PI) / 180, ends = [-1, 1].map((s): V3 => [s * half * Math.cos(rad), high - s * half * Math.sin(rad), 0]);
  const post = kit.lathe([[0, 0], [0.055, 0], [0.058, 0.006], [0.05, 0.013], [0.022, 0.02], [0.009, 0.034], [0.012, 0.048], [0.007, 0.06], [0.0062, 0.15], [0.011, 0.158], [0.0062, 0.168], [0.0052, 0.25], [0.01, 0.262], [0.006, 0.276], [0.003, 0.29], [0, 0.292]], { segments: 22, bevel: 0 });
  const beam = kit.place(kit.extrude([[-half, 0.003], [-0.03, 0.009], [0, 0.013], [0.03, 0.009], [half, 0.003], [half, -0.003], [0.02, -0.005], [-0.02, -0.005], [-half, -0.003]].map(([x, y]) => [x!, y!] as const).reverse(), { depth: 0.005, bevel: 0.0012, segments: 1, rim: 0 }), { at: [0, high, 0.004], rotate: [0, 0, -tilt] });
  const hand = kit.tube([[0, high, 0.011], [Math.sin(rad) * 0.09, high - 0.09, 0.011]], 0.0016, { radial: 5 }), pans = ends.flatMap(([x, y], i) => {
    const low = y - 0.15, wires = [0, 120, 240].map((a) => kit.tube([[x, y, 0], [x + 0.04 * Math.cos((a * Math.PI) / 180), low + 0.006, 0.04 * Math.sin((a * Math.PI) / 180)]], 0.0008, { radial: 4 }));
    return [kit.place(kit.lathe([[0, 0], [0.028, 0.001], [0.043, 0.007], [0.0445, 0.0085], [0.041, 0.0085], [0.027, 0.0035], [0, 0.0025]], { segments: 24, bevel: 0 }), { at: [x, low, 0], rotate: [0, i * 40, 0] }), ...wires];
  });
  const cube = (i: number) => kit.place(kit.bevelBox(0.026, 0.026, 0.026, { bevel: 0.0025, segments: 1, rim: 0 }), { at: [ends[i]![0], ends[i]![1] - 0.15 + 0.0165, 0], rotate: [0, 20 + i * 25, 0] });
  return { messing: [post, beam, hand, ...pans].map((g) => cast(g, { wear: 0.55, dirt: 0.3 })), "eisen-matt": [kit.paint(cube(0), { tone: -0.5, dirt: 0.4 })], kupfer: [kit.paint(cube(1), { wear: 0.5 })] };
}
function mortar(kit: Kit): Goods {
  const bowl = kit.lathe([[0, 0], [0.045, 0], [0.047, 0.008], [0.036, 0.016], [0.05, 0.045], [0.062, 0.085], [0.068, 0.092], [0.064, 0.097], [0.054, 0.086], [0.04, 0.04], [0, 0.032]], { segments: 28, bevel: 0 });
  const powder = kit.lathe([[0, 0.062], [0.028, 0.056], [0.0465, 0.052], [0, 0.05]], { segments: 20, bevel: 0 }), pestle = kit.place(kit.lathe([[0, 0], [0.014, 0.003], [0.018, 0.014], [0.012, 0.03], [0.0085, 0.08], [0.011, 0.128], [0.007, 0.138], [0, 0.14]], { segments: 14, bevel: 0 }), { at: [-0.008, 0.052, 0], rotate: [8, 0, -36] });
  return { stein: [kit.paint(bowl, { tone: 0.75, wear: 0.4 }), kit.paint(pestle, { tone: 0.85, wear: 0.5 })], papier: [kit.paint(powder, { tone: 0.9 })] };
}
/** Spirituslampe aus Messing, kalt, der Docht ist schwarz */
function lamp(kit: Kit): Goods {
  const font = kit.lathe([[0, 0], [0.034, 0], [0.036, 0.004], [0.043, 0.014], [0.041, 0.034], [0.024, 0.05], [0.014, 0.054], [0.014, 0.064], [0.017, 0.066], [0.017, 0.072], [0.008, 0.075], [0.007, 0.081], [0, 0.081]], { segments: 24, bevel: 0 }), grip = kit.tube([[0.04, 0.03, 0], [0.066, 0.036, 0], [0.066, 0.014, 0], [0.043, 0.012, 0]], 0.0028, { radial: 6, bend: 0.01 });
  return { messing: [font, grip].map((g) => cast(g, { wear: 0.5, dirt: 0.45 })), stoff: [kit.paint(kit.lathe([[0, 0.078], [0.0045, 0.078], [0.004, 0.092], [0, 0.094]], { segments: 7, bevel: 0 }), { tone: -0.6 })] };
}
/** Leinentuch über der vorderen Kante, unten zipfelig und an einer Ecke angesengt. Die Seite zum Holz fehlt, sie ist nie zu sehen */
function rag(kit: Kit): Goods {
  const w = 0.2, back = 0.15, fall = 0.25, columns = 22, points: number[] = [], index: number[] = [];
  // An der Tischkante liegen die Reihen dicht, sonst knickt das Tuch in Zacken. Der Rand ringsum ist umgeschlagen
  const rows = [0, 0, ...Array.from({ length: 6 }, (_, i) => (i + 1) * 0.0235), back, ...[0.004, 0.008, 0.012, 0.017, 0.03].map((d) => back + d), ...Array.from({ length: 9 }, (_, i) => back + 0.03 + ((i + 1) * (fall - 0.03)) / 9), back + fall];
  for (const [j, t] of rows.entries()) for (let i = -1; i <= columns + 1; i++) points.push((Math.min(columns, Math.max(0, i)) / columns - 0.5) * w, j && i >= 0 && i <= columns && j < rows.length - 1 ? 0.002 : -0.002, t - (back + fall) / 2);
  for (let j = 0, n = columns + 3; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = kit.deform(finish({ points, index }, { crease: 70 }), (p) => {
    const t = p.z + (back + fall) / 2, x = p.x, fold = Math.sin(x * 58 + 1) * 0.6 + Math.sin(x * 97) * 0.35, lift = p.y;
    if (t < back) { p.y = 0.004 + lift + 0.0045 * Math.max(0, fold) * (0.3 + (0.7 * t) / back); p.z = 0.293 - (back - t); p.x += 0.012 * Math.sin(t * 30); return; }
    const d = t - back, open = Math.min(1, d / 0.09), a = Math.min(1, d / 0.016) * (Math.PI / 2);
    p.y = 0.004 - Math.max(0, d - 0.006) - Math.sin(x * 23) * 0.018 * open * (d / fall) + lift * Math.cos(a); p.z = 0.295 + 0.012 * Math.sin(a) + 0.016 * fold * open + lift * Math.sin(a); p.x = x * (1 - 0.16 * open) + 0.012 * d;
  });
  g.computeVertexNormals();
  const out = kit.paint(kit.paint(g, { tone: 0.75 }), { tone: -0.8, dirt: 0.8, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x - 0.07, (y + 0.22) * 0.8) / 0.055) + 0.5 * Math.max(0, kit.noise(x * 19, y * 14, 6) - 0.6) });
  out.userData.painted = true;
  return { papier: [out] };
}
const chalks = (kit: Kit): Goods => ({ stein: [[0.02, -0.17, 24], [0.055, -0.15, -40]].map(([x, z, a]) => kit.paint(kit.place(kit.lathe([[0, 0], [0.005, 0], [0.0045, 0.045], [0, 0.046]], { segments: 8, bevel: 0 }), { at: [x!, 0.005, z!], rotate: [90, a!, 0] }), { tone: 1 })) });

export const tools = (kit: Kit): Goods => stack(...([[scales(kit), [-1.11, 0, -0.1], 12], [mortar(kit), [-0.53, 0, -0.11], 0], [lamp(kit), [0.4, 0, -0.2], 0], [rag(kit), [-1.02, 0, 0], 0], [chalks(kit), [0, 0, 0], 0]] as const).map(([goods, at, turn]) => put(kit, goods, { at: [at[0], TOP + 0.0012, at[2]], rotate: [0, turn, 0] })));

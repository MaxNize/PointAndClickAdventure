// Das Wolltuch von Vitas Mutter (K1-R08), einmal geformt: Es liegt gefaltet auf dem Bett, steht im Inventar und hängt klein über der Waagschale.
// Grob gewebt, zwei dunkle Webstreifen, Fransen am Ende. Oben ein Loch, daneben die Stelle, die schon einmal gestopft wurde.
// Liegend: Mitte der Unterseite im Ursprung, die Faltkante zeigt nach +Z.
import type { BufferGeometry, Object3D } from "three";
import { rng } from "../kit/paint.ts";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";

export const SIZE = [0.38, 0.07, 0.3] as const;
const [WIDE, , DEEP] = SIZE, STEP = 0.0155, THICK = 0.0095, BACK = -DEEP / 2 + 0.012, FRONT = DEEP / 2 - 0.012, END = 0.1;
/** Loch in der obersten Lage: Mitte [x, z] und Halbmesser */
const HOLE = { at: [0.078, -0.022], r: 0.021 } as const, DARN = { at: [-0.085, 0.012], half: 0.021 } as const, STRIPES = [0.074, 0.046];

/** Weg des Tuchs durch die vier Lagen, von oben nach unten: [z, y] mit Teilung je Stück. Oben und an der Faltkante ist es fein. */
function path(fine: number): V2[] {
  const y = (layer: number) => THICK / 2 + 0.001 + layer * STEP, out: V2[] = [], r = STEP / 2;
  const flat = (from: number, to: number, layer: number, n: number) => { for (let i = 0; i <= n; i++) out.push([from + ((to - from) * i) / n, y(layer)]); };
  const bend = (z: number, layer: number, side: 1 | -1, n: number) => { for (let i = 1; i < n; i++) { const a = (i / n) * Math.PI; out.push([z + side * Math.sin(a) * r * 1.35, y(layer) - r + Math.cos(a) * r]); } };
  flat(END, BACK, 3, fine); bend(BACK, 3, -1, 5);
  flat(BACK, FRONT, 2, Math.round(fine / 3)); bend(FRONT, 2, 1, 8);
  flat(FRONT, BACK, 1, 5); bend(BACK, 1, -1, 5);
  flat(BACK, FRONT - 0.006, 0, 5);
  return out;
}
/** Wo die Lagen nachgeben: weiche Beulen, das Tuch liegt nicht wie gebügelt. Unten bleibt es eben. */
const sag = (kit: Kit, x: number, y: number, z: number): number => (y / 0.06) * (0.011 * (kit.noise(x * 9, z * 8, 3) - 0.5) + 0.005 * (kit.noise(x * 26, z * 22, 5) - 0.5) - 0.006 * Math.max(0, Math.abs(x) / (WIDE / 2) - 0.75) * 4);

/** Stoff mit ausgeschnittenem Loch. Gewebt sieht er durch den Ton der Punkte aus: Kette und Schuss wechseln je Masche. */
function fabric(kit: Kit, columns: number, fine: number): BufferGeometry {
  const line = path(fine), rows = line.length - 1;
  const at = (u: number, v: number): V3 => {
    const f = v * rows, i = Math.min(rows - 1, Math.floor(f)), t = f - i, z = line[i]![0] + (line[i + 1]![0] - line[i]![0]) * t, y = line[i]![1] + (line[i + 1]![1] - line[i]![1]) * t;
    const x = (u - 0.5) * (WIDE - 0.012) + 0.005 * (kit.noise(z * 24, y * 60, 9) - 0.5) * Math.abs(u - 0.5) * 4;
    return [x, y + sag(kit, x, y, z), z + 0.007 * (kit.noise(x * 7, y * 70, 2) - 0.5) * (y > 0.03 ? 1 : 0.4)];
  };
  const { outer, inner } = kit.cloth({ u: columns, v: rows, thick: THICK, at, skin: () => ({}), tone: (u, v) => ((Math.round(u * columns) + Math.round(v * rows)) % 2 ? 0.95 : 0.6) });
  const sheet = kit.merge(outer, inner), p = sheet.getAttribute("position"), index = sheet.index!, keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const v = [index.getX(i), index.getX(i + 1), index.getX(i + 2)], mean = (f: (k: number) => number) => v.reduce((sum, k) => sum + f(k), 0) / 3, x = mean((k) => p.getX(k)) - HOLE.at[0], z = mean((k) => p.getZ(k)) - HOLE.at[1];
    if (mean((k) => p.getY(k)) > 0.0465 && Math.hypot(x, z * 1.25) < HOLE.r * ragged(Math.atan2(z, x))) continue;
    keep.push(...v);
  }
  sheet.setIndex(keep);
  return kit.paint(sheet, { tone: -1, where: ([, y, z]) => (y > 0.04 || y < 0.012 ? Math.max(...STRIPES.map((s, i) => 1 - Math.max(0, Math.abs(z - s) - (i ? 0.003 : 0.0085)) / 0.003), 0) : 0) });
}
const ragged = (a: number): number => 1 + 0.16 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 7 + 0.4);

const above = (kit: Kit, x: number, z: number, up = 0): V3 => { const y = THICK + 0.001 + 3 * STEP; return [x, y + sag(kit, x, y - THICK / 2, z) + up, z]; };
const yarn = (kit: Kit, points: V3[], r = 0.0014) => kit.tube(points, r, { radial: 5, bend: 0 });

/** Rand des Lochs: ausgefranste Schlingen und zwei Fäden, die noch halten */
function hole(kit: Kit): BufferGeometry {
  const random = rng("wolltuch/loch"), rim = (r: number, up: number) => yarn(kit, Array.from({ length: 27 }, (_, i): V3 => { const a = (i / 26) * 2 * Math.PI, d = HOLE.r * ragged(a) * r; return above(kit, HOLE.at[0] + Math.cos(a) * d, HOLE.at[1] + (Math.sin(a) * d) / 1.25, up); }), 0.0021);
  const loose = Array.from({ length: 9 }, (_, i) => { const a = i * 0.7 + random() * 0.4, d = HOLE.r * ragged(a), from = 1.02, to = 0.45 + random() * 0.3; return yarn(kit, [from, (from + to) / 2, to].map((k, n): V3 => above(kit, HOLE.at[0] + Math.cos(a + n * 0.12) * d * k, HOLE.at[1] + (Math.sin(a + n * 0.12) * d * k) / 1.25, -0.001 - n * 0.002)), 0.001); });
  const across = [0.35, -0.3].map((k) => yarn(kit, [-1, -0.3, 0.4, 1].map((t): V3 => above(kit, HOLE.at[0] + t * HOLE.r * 1.05, HOLE.at[1] + HOLE.r * k * 0.8 + 0.002 * t, -0.0035 * (1 - t * t))), 0.0011));
  return kit.merge(rim(1.03, -0.0005), ...loose, ...across);
}
/** Die gestopfte Stelle: Fäden längs, andere quer hindurch, etwas schief und aus anderer Wolle */
function darn(kit: Kit): BufferGeometry {
  const { at: [cx, cz], half } = DARN, lines = [-1, -0.6, -0.2, 0.2, 0.6, 1];
  return kit.merge(...lines.flatMap((k, i) => [0, 1].map((turn) => yarn(kit, Array.from({ length: 11 }, (_, n): V3 => {
    const t = (n / 10) * 2 - 1, far = (1.12 - 0.12 * ((i * 7 + turn) % 3)) * half, a = t * far, b = k * half * 0.95 + 0.0012 * Math.sin(i * 5 + turn), over = Math.sin((t * 2.5 + i / 2 + turn / 2) * Math.PI * 2) * 0.0009;
    return above(kit, cx + (turn ? a : b) + 0.08 * (turn ? b : a), cz + (turn ? b : a), 0.0012 + over);
  }), 0.0017))));
}
/** Fransen am Ende: gedrehte Büschel, die um `drop` auf die Lage darunter fallen */
function fringe(kit: Kit, drop = STEP - 0.0015): BufferGeometry {
  const random = rng("wolltuch/fransen"), many = 34;
  return kit.merge(...Array.from({ length: many }, (_, i) => {
    const x = ((i + 0.5) / many - 0.5) * (WIDE - 0.022), z = END, long = 0.044 + random() * 0.012, side = (random() - 0.5) * 0.011, top = above(kit, x, z), low = top[1] - drop;
    return kit.tube([[x, top[1] - 0.004, z - 0.004], [x + side * 0.2, top[1] - 0.005, z + 0.006], [x + side * 0.6, low, z + long * 0.6], [x + side, low - 0.004, z + long]], 0.0036, { radial: 5, bend: 0, taper: (t) => 1.1 - 0.5 * t });
  }));
}

/**
 * Fürs Inventar hängt es an der hinteren Kante: oben zusammengerafft, unten fällt es in weichen Falten auseinander. Flach wäre es auf
 * 64 Bildpunkten nur ein Rechteck wie das Buch. Es dreht sich dort, deshalb hat auch die Rückseite Fransen.
 */
function hang(kit: Kit, flat: BufferGeometry): BufferGeometry {
  // `kit.deform` verlöre Webstreifen und gemalte Fäden
  const g = kit.merge(flat), p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], down = Math.min(1, Math.max(0, z / DEEP + 0.5)), side = x / (WIDE / 2);
    p.setXYZ(i, x * (0.52 + 0.48 * Math.sqrt(down)), y + 0.02 * (1.25 - 0.75 * down) * Math.cos(side * 8.6 + 0.6), z + 0.03 * side * side * (1 - down) - 0.016 * down * Math.cos(side * 4.3));
  }
  g.computeVertexNormals();
  return g;
}

/** `hanging`: siehe `hang`. `fine`: Reihen in der obersten Lage. 44 für die Hand, 24 fürs Bett und die Waage. Namenlose Netze, wer es dreht, legt es in eine Gruppe. */
export function wolltuch(kit: Kit, fine = 44, hanging = false): Object3D {
  const own = (g: BufferGeometry) => { const out = hanging ? hang(kit, g) : g; out.userData.painted = true; return out; };
  return kit.group(
    kit.mesh(own(fabric(kit, Math.round(fine * 1.6), fine)), "papier"),
    kit.mesh(own(kit.paint(kit.merge(fringe(kit), hole(kit), ...(hanging ? [kit.place(fringe(kit, -0.002), { rotate: [0, 0, 180], at: [0, THICK + 3 * STEP, 0] })] : [])), { tone: 0.8 })), "papier"),
    kit.mesh(own(kit.paint(darn(kit), { tone: 0.85 })), "samt", { castShadow: false }),
  );
}

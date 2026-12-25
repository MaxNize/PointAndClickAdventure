// Türblatt des Prüfungssaals, 7,5 cm Eiche. Zum Gang trägt es die Sonne: das Zeichen des Goldes, umgeben von den sechs anderen
// Metallen, die Strahlen laufen über das ganze Blatt. Zum Saal zeigt es sein Schloss (`lock.ts`).
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { sign } from "../fenster-rund/signs.ts";
import { block, heads, knuckle, own } from "../kit/doorway.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { DOOR } from "../korridor-huelle/measures.ts";
import { METAL } from "../wandpfeiler/elder.ts";

/** `x`: halbe Breite. Vorn (+Z) liegt der Gang, die Angel sitzt bei +x. */
export const LEAF = { x: 0.522, front: 0.015, back: -0.06, gap: 0.03, top: DOOR.height - 0.028 } as const;
/** Mitte der Sonne: Reif des Goldes, Ring der sechs Metalle, Anfang der Strahlen */
export const SUN = { y: 1.42, disc: 0.235, ring: 0.345, badge: 0.063, rays: 0.262 } as const;
export const BANDS = [0.46, 2.06] as const;
const { x: X, front: FRONT, back: BACK, gap: LOW, top: TOP } = LEAF, STILE = 0.095, RAIL = { low: 0.25, high: 0.13 }, SUNK = 0.014;
/** Zug an der freien Kante, hier greift jeder hin */
export const PULL: V2 = [-0.458, 1.02];
/** Die sechs Metalle im Kreis, unten beginnt es mit dem Blei und steigt über links */
export const ORBIT = [["blei", 270], ["zinn", 210], ["eisen", 150], ["kupfer", 90], ["quecksilber", 30], ["silber", 330]] as const;
export const orbitAt = (deg: number): V2 => [Math.cos((deg * Math.PI) / 180) * SUN.ring, SUN.y + Math.sin((deg * Math.PI) / 180) * SUN.ring];

/** Dunkle Eiche. Blank um den Zug und dort, wo man das schwere Blatt mit der Schulter aufdrückt, unten von Stiefeln zerstoßen */
function used(kit: Kit, g: BufferGeometry, tone: number): BufferGeometry {
  kit.paintWear(kit.paint(g, { tone }), { amount: 0.5, dirt: 0.5, radius: 0.014 });
  kit.paint(g, { wear: 0.34, where: ([x, y, z]) => 0.3 + 0.8 * kit.noise(x * 7 + z * 20, y * 1.9, 5) });
  const worn = (x: number, y: number, at: V2, rx: number, ry: number) => Math.max(0, 1 - Math.hypot((x - at[0]) / rx, (y - at[1]) / ry));
  kit.paint(g, { tone: 0.8, wear: 0.7, where: ([x, y]) => Math.max(worn(x, y, PULL, 0.13, 0.3), worn(x, y, [-0.2, 1.12], 0.2, 0.26)) * (0.5 + 0.7 * kit.noise(x * 26, y * 11, 4)) });
  kit.paint(g, { tone: -0.4, dirt: 0.6, where: ([x, y]) => Math.max(0, 1 - (y - LOW) / 0.45) * (0.4 + 0.8 * kit.noise(x * 9, y * 14, 7)) });
  return own(g);
}

/** Bohlen zwischen zwei Rahmenhölzern und zwei Querhölzern, jedes ein eigenes Stück */
export function wood(kit: Kit): BufferGeometry[] {
  const random = kit.rng("saalblatt"), out: BufferGeometry[] = [], thick = FRONT - BACK, mid = (FRONT + BACK) / 2;
  const bar = (w: number, h: number, d: number, at: V2) => out.push(used(kit, kit.place(kit.refine(kit.board(w, h, d, { bevel: 0.005, tone: 0 }), 0.1), { at: [...at, mid] }), 0.25 + (random() - 0.5) * 0.4));
  for (const s of [-1, 1]) bar(STILE, TOP - LOW, thick, [s * (X - STILE / 2), (TOP + LOW) / 2]);
  bar(2 * (X - STILE) - 0.001, RAIL.low, thick, [0, LOW + RAIL.low / 2]);
  bar(2 * (X - STILE) - 0.001, RAIL.high, thick, [0, TOP - RAIL.high / 2]);
  const count = 5, wide = (2 * (X - STILE)) / count, low = LOW + RAIL.low, high = TOP - RAIL.high;
  for (let i = 0; i < count; i++) bar(wide - 0.002, high - low, thick - 2 * SUNK, [-X + STILE + wide * (i + 0.5), (low + high) / 2]);
  return out;
}

/** Strahl als flacher Keil im Holz, vom Reif bis an den Rahmen */
function ray(kit: Kit, deg: number, wide: number): BufferGeometry | undefined {
  const a = (deg * Math.PI) / 180, dir: V2 = [Math.cos(a), Math.sin(a)], inner = X - STILE - 0.006, up = TOP - RAIL.high - 0.006 - SUN.y, down = SUN.y - LOW - RAIL.low - 0.006;
  const far = Math.min(inner / Math.max(1e-6, Math.abs(dir[0])), (dir[1] > 0 ? up : down) / Math.max(1e-6, Math.abs(dir[1])));
  const met = ORBIT.some(([, at]) => Math.abs(((deg - at + 540) % 360) - 180) < 5), from = met ? SUN.ring + SUN.badge + 0.012 : SUN.rays;
  if (far - from < 0.03) return undefined;
  const on = (r: number, w: number): V2 => [dir[0] * r - dir[1] * w, SUN.y + dir[1] * r + dir[0] * w], tip = far - wide * 1.4;
  // Am Rand spitz wie eine Flamme, so endet jeder Strahl sauber vor dem Rahmen
  return kit.place(kit.refine(kit.extrude([on(from, -wide * 0.3), on(tip, -wide / 2), on(far, 0), on(tip, wide / 2), on(from, wide * 0.3)], { depth: 0.006, bevel: 0.0022, segments: 1, rim: 0 }), 0.12), { at: [0, 0, FRONT - SUNK - 0.001] });
}

/** Der Reif mit dem Punkt, dazu das Rund der sechs Metalle auf eisernen Tellern */
export function sun(kit: Kit): Goods {
  const flat = (g: BufferGeometry, at: V2, z: number) => kit.place(g, { at: [...at, z], rotate: [90, 0, 0] }), middle: V2 = [0, SUN.y], base = FRONT - SUNK - 0.001, r = SUN.disc;
  const plate = kit.lathe([[0, 0], [r + 0.02, 0], [r + 0.02, 0.008], [r + 0.008, 0.012], [r - 0.07, 0.009], [0, 0.009]], { segments: 56, bevel: 0 });
  const hoop = kit.lathe([[r - 0.045, 0.006], [r - 0.045, 0.02], [r - 0.034, 0.029], [r - 0.011, 0.029], [r, 0.02], [r, 0.006]], { segments: 56, bevel: 0.002 });
  const dot = kit.lathe([[0, 0.006], [0.056, 0.006], [0.056, 0.02], [0.052, 0.027], [0.049, 0.0285], [0, 0.0285]], { segments: 32, bevel: 0 });
  const rays = Array.from({ length: 48 }, (_, i) => ray(kit, i * 7.5, i % 2 ? 0.009 : 0.024)).filter((g) => g !== undefined);
  // Feiner Riefenkranz im Teller, wie von einem Zifferblatt
  const ticks = Array.from({ length: 28 }, (_, i) => { const a = (i * 2 * Math.PI) / 28; return kit.place(block(0.0035, 0.05, 0.003, 0.001), { at: [Math.cos(a) * 0.12, SUN.y + Math.sin(a) * 0.12, base + 0.0085], rotate: [0, 0, (a * 180) / Math.PI - 90] }); });
  const goods: Goods = {
    gusseisen: [kit.paint(flat(plate, middle, base), { tone: -0.3, dirt: 0.3 })],
    gold: [kit.paint(flat(hoop, middle, base), { wear: 0.4, dirt: 0.15 }), kit.paint(flat(dot, middle, base), { wear: 0.9 })],
    messing: [...rays, ...ticks].map((g) => kit.paint(kit.paint(g, { dirt: 0.35 }), { wear: 0.8, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x + 0.2, y - 1.12) / 0.4) })),
  };
  const add = (name: MaterialName, ...list: BufferGeometry[]) => { goods[name] = [...(goods[name] ?? []), ...list]; };
  for (const [metal, deg] of ORBIT) {
    const at = orbitAt(deg), q = SUN.badge, dish = kit.lathe([[0, 0], [q, 0], [q, 0.011], [q - 0.004, 0.012], [q - 0.013, 0.01], [0, 0.01]], { segments: 28, bevel: 0.001 });
    add("gusseisen", kit.paint(flat(dish, at, base), { tone: -0.2, wear: 0.4 }));
    add(METAL[metal], ...[kit.place(sign(kit, metal, 0.096), { at: [...at, base + 0.0125], scale: [1, 1, 1.5] }), kit.tube(kit.circle(q - 0.007, 32).map(([x, y]): V3 => [at[0] + x, at[1] + y, base + 0.012]), 0.0042, { closed: true, radial: 7 })].map((g) => kit.paint(g, { tone: 0.6, wear: 1 })));
  }
  return goods;
}

/** Eisen: Randbeschlag mit Nägeln, Tritt unten, zwei Bänder. Dazu der schwere Zug. */
export function iron(kit: Kit): Goods {
  const at = (g: BufferGeometry, p: V3) => kit.place(g, { at: p }), edge = 0.022, tall = TOP - LOW;
  const strips = [...[-1, 1].map((s) => at(kit.refine(block(edge, tall - 0.004, 0.004, 0.0015), 0.2), [s * (X - edge / 2 - 0.002), (TOP + LOW) / 2, FRONT - 0.001])), at(block(2 * X - 0.05, edge, 0.004, 0.0015), [0, TOP - edge / 2 - 0.002, FRONT - 0.001])];
  const kick = kit.deform(kit.refine(kit.extrude([[-X + 0.03, LOW + 0.006], [X - 0.03, LOW + 0.006], [X - 0.03, LOW + 0.2], [0.09, LOW + 0.2], [0, LOW + 0.232], [-0.09, LOW + 0.2], [-X + 0.03, LOW + 0.2]], { depth: 0.004, bevel: 0.0014, segments: 1, rim: 0 }), 0.05), (p) => { p.z += 0.0025 * (kit.noise(p.x * 13, p.y * 13, 3) - 0.5); });
  const nails: V2[] = [];
  for (let y = LOW + 0.28; y < TOP - 0.05; y += 0.118) nails.push([-X + 0.06, y], [X - 0.06, y]);
  for (let x = -0.4; x < 0.41; x += 0.1) nails.push([x, TOP - RAIL.high / 2]);
  const feet: V2[] = Array.from({ length: 9 }, (_, i): V2 => [-0.46 + i * 0.115, LOW + 0.03]), free = nails.filter(([x, y]) => Math.hypot(x - PULL[0], y - PULL[1]) > 0.14);
  const bands = BANDS.flatMap((y) => {
    const tail: V2[] = [[X, y - 0.034], [X, y + 0.034], [0.3, y + 0.024], [0.25, y + 0.05], [0.2, y + 0.052], [0.215, y + 0.022], [0.13, y], [0.215, y - 0.022], [0.2, y - 0.052], [0.25, y - 0.05], [0.3, y - 0.024]];
    return [kit.place(kit.refine(kit.extrude(tail, { depth: 0.008, bevel: 0.0025, segments: 1, rim: 0 }), 0.06), { at: [0, 0, FRONT - 0.0005] }), at(block(0.034, 0.06, 0.034, 0.003), [X + 0.012, y, 0.012]), knuckle(kit, -1, y, 0.15), kit.rivets([[0.47, y, FRONT + 0.007], [0.36, y, FRONT + 0.007], [0.27, y, FRONT + 0.007]], { radius: 0.011, segments: 10 })];
  });
  return {
    gusseisen: [...strips, ...bands].map((g) => kit.paint(g, { tone: -0.1, wear: 0.35 })).concat(kit.paint(kit.paint(at(kick, [0, 0, FRONT - 0.0005]), { tone: -0.1 }), { wear: 0.9, where: ([x, y]) => kit.noise(x * 11, y * 30, 2) * 1.3 - 0.3 })),
    messing: [kit.paint(heads(kit, free, FRONT, 0.0125), { wear: 0.4, dirt: 0.3 }), heads(kit, feet, FRONT + 0.003, 0.008), ...pull(kit)],
  };
}

/** Schild mit Schlüsselloch und Ring. Er sitzt tief, denn das Blatt zieht man mit beiden Händen. */
function pull(kit: Kit): BufferGeometry[] {
  const [x, y] = PULL, w = 0.031, key: V2[] = [[-0.004, -0.128], [0.004, -0.128], [0.003, -0.108], [0.0065, -0.1], [0.0045, -0.092], [-0.0045, -0.092], [-0.0065, -0.1], [-0.003, -0.108]];
  const outline: V2[] = [[-w, -0.13], [-0.014, -0.15], [0, -0.17], [0.014, -0.15], [w, -0.13], [w, 0.06], [0.014, 0.08], [0, 0.1], [-0.014, 0.08], [-w, 0.06]];
  return [
    kit.extrude({ outline, holes: [[...key].reverse()] }, { depth: 0.005, bevel: 0.0015, segments: 2, rim: 0 }),
    kit.place(kit.lathe([[0, 0], [0.024, 0], [0.024, 0.006], [0.014, 0.011], [0.013, 0.024], [0.02, 0.031], [0.019, 0.041], [0, 0.047]], { segments: 24 }), { at: [0, 0.03, 0.004], rotate: [90, 0, 0] }),
    kit.tube(kit.circle(0.055, 34).map(([a, b]): V3 => [a, b - 0.024, 0.029 + (b - 0.055) * 0.1]), 0.0085, { closed: true, radial: 10 }),
  ].map((g) => kit.paint(kit.place(g, { at: [x, y, FRONT] }), { wear: 0.85, dirt: 0.1 }));
}

// Zwei Stapel an den Seitenwänden: Druckpapier, in Leinen genäht und verschnürt, dazu Baumwolle in Säcken, aus deren Naht es flockt.
// Raumfest, Ursprung = Ecke hinten links. Beide Stapel liegen außerhalb der begehbaren Fläche.
import { type BufferGeometry, Vector3 } from "three";
import { defineAsset } from "../kit/index.ts";
import { finish, type V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
type Bale = { size: V3; /** Schnüre quer zur Länge */ cords: readonly number[]; /** Wie weit der Stoff zwischen den Schnüren vorsteht */ swell: number; tone: number; seed: string; cotton?: boolean };

/** Teilung einer Achse: dicht an den runden Enden und beiderseits jeder Schnur, sonst weit */
function ticks(half: number, round: number, ties: readonly number[]): number[] {
  const all = [-half, -half + round * 0.35, -half + round, half - round, half - round * 0.35, half, ...ties.flatMap((c) => [c - 0.075, c - 0.028, c, c + 0.028, c + 0.075])].sort((p, q) => p - q);
  return all.filter((v, i) => i === 0 || i === all.length - 1 || v - all[i - 1]! > 0.008);
}
/** Kasten aus sechs Netzen mit dieser Teilung */
function block(axes: readonly [number[], number[], number[]]): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]] as const) for (const side of [-1, 1]) {
    const first = points.length / 3, us = axes[a], vs = axes[b], deep = side * axes[c].at(-1)!;
    for (const v of vs) for (const u of us) { const p = [0, 0, 0]; p[a] = u; p[b] = v; p[c] = deep; points.push(...p); }
    for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) {
      const k = first + j * us.length + i, quad = [k, k + 1, k + us.length + 1, k + us.length];
      if (side < 0) quad.reverse();
      index.push(quad[0]!, quad[1]!, quad[2]!, quad[0]!, quad[2]!, quad[3]!);
    }
  }
  return finish({ points, index }, { crease: 180 });
}

/** Ballen, Mitte unten im Ursprung. Eine Form für Stoff und Schnur: Wo die Schnur läuft, schneidet sie ein, dazwischen quillt der Stoff. */
function bale(kit: Kit, { size: [w, h, d], cords, swell, tone, seed, cotton = false }: Bale): Goods {
  const shift = kit.rng(seed)() * 40, round = cotton ? 0.1 : 0.03, half = [w / 2, h / 2, d / 2] as const;
  const pinch = (x: number, z: number) => Math.max(...cords.map((c) => Math.exp(-(((x - c) / 0.03) ** 2))), Math.exp(-((z / 0.03) ** 2)));
  /** Rundet die Kanten, dann quellen und einschnüren */
  const shape = (p: Vector3) => {
    const core = half.map((m, i) => Math.max(round - m, Math.min(m - round, p.getComponent(i)))), out = [0, 1, 2].map((i) => p.getComponent(i) - core[i]!), far = Math.hypot(...out) || 1;
    p.set(...(core.map((v, i) => v + (out[i]! / far) * round) as [number, number, number]));
    const { x, y, z } = p, tied = pinch(x, z), full = swell * (1 - tied), wrinkle = 0.014 * (kit.noise(x * 8 + shift, y * 8, z * 8) - 0.5) + 0.006 * (kit.noise(x * 24 + shift, y * 24, z * 24) - 0.5), [u, v, t] = half.map((m, i) => p.getComponent(i) / m) as [number, number, number];
    const push = (a: number, b: number, c: number) => a * (1 - 0.5 * b * b) * (1 - 0.5 * c * c) * full + a * wrinkle;
    p.set(x + push(u, v, t) * 0.8, Math.max(-half[1], y + push(v, u, t)), z + push(t, u, v));
  };
  const skin = kit.deform(block([ticks(half[0], round, cords), ticks(half[1], round, [0]), ticks(half[2], round, [0])]), shape, { crease: 180 });
  own(kit.paint(skin, { tone, dirt: 0.3 })); kit.paint(skin, { tone: tone - 0.55, dirt: 0.7, where: ([x, y, z]) => Math.max(0.8 * pinch(x, z), 1 - (y + h / 2) / 0.09, 0.5 * (kit.noise(x * 6 + shift, y * 6, z * 6) - 0.45) * 2) });
  // Die Schnur läuft über dieselben Punkte wie der Stoff darunter
  const loop = (long: readonly number[], tall: readonly number[], at: (a: number, b: number) => V3): BufferGeometry => {
    const l = long.at(-1)!, t = tall.at(-1)!, line = [...long.map((a) => [a, -t]), ...tall.slice(1).map((b) => [l, b]), ...long.toReversed().slice(1).map((a) => [a, t]), ...tall.toReversed().slice(1, -1).map((b) => [-l, b])];
    return own(kit.paint(kit.tube(line.map(([a, b]): V3 => { const p = new Vector3(...at(a!, b!)); shape(p); return [p.x, p.y, p.z]; }), 0.0065, { radial: 4, closed: true, bend: 0 }), { tone: 0.7, dirt: 0.3 }));
  };
  const xs = ticks(half[0], round, [0]), ys = ticks(half[1], round, []), zs = ticks(half[2], round, []), strings = [...cords.map((c) => loop(zs, ys, (a, b) => [c, b, a])), loop(xs, ys, (a, b) => [a, b, 0])];
  return put(kit, stack({ papier: [skin], stoff: strings }, cotton ? tufts(kit, [w, h, d], swell, seed) : {}), { at: [0, h / 2, 0] });
}
/** Aufgeplatzte Naht an der Seite +Z, aus der es flockt */
function tufts(kit: Kit, [w, h, d]: V3, swell: number, seed: string): Goods {
  const random = kit.rng(`${seed}/flocken`);
  return { papier: Array.from({ length: 12 }, (_, i) => {
    const t = i / 11 - 0.5, r = (0.024 + random() * 0.02) * (1.1 - Math.abs(t)), g = kit.lathe([[0, -r], [r * 0.75, -r * 0.68], [r, 0], [r * 0.72, r * 0.7], [0, r]], { segments: 9, bevel: 0 });
    const flock = kit.deform(g, (p) => { const k = 0.7 + 0.65 * kit.noise(p.x * 48 + i * 5, p.y * 48, p.z * 48); p.x *= k * 1.4; p.y *= k; p.z *= k * 0.8; }, { crease: 90 });
    return own(kit.paint(kit.place(flock, { at: [w * 0.02 + t * w * 0.34, h * 0.2 + (random() - 0.5) * 0.035 - t * 0.04, d / 2 + swell * 0.55] }), { tone: 1, dirt: 0 }));
  }) };
}

export default defineAsset({
  id: "druckerei-ballen",
  budget: { triangles: 15500, size: [7.9, 0.95, 1.6], tolerance: 0.15 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.1, detail: 0.05, ground: true, wall: false });
    const ream = (seed: string, tone: number, size: V3 = [0.62, 0.27, 0.46]) => bale(kit, { size, cords: [-0.17, 0.17], swell: 0.018, tone, seed }), sack = (seed: string, size: V3, tone: number) => bale(kit, { size, cords: [-0.16, 0.16], swell: 0.055, tone, seed, cotton: true });
    return kit.group(...shelve(kit, stack(
      // Links hinten: Baumwolle unten, ein Papierballen quer darauf, einer lehnt daneben
      put(kit, sack("links/unten", [0.72, 0.46, 0.5], -0.35), { at: [0.36, 0, 0.92], rotate: [0, 84, 0] }), put(kit, ream("links/oben", -0.1), { at: [0.37, 0.505, 0.95], rotate: [0, 78, 0] }), put(kit, ream("links/vorn", -0.25), { at: [0.33, 0, 1.62], rotate: [0, 97, 0] }),
      // Rechts hinten: zwei Papierballen, darauf ein kleiner Sack
      put(kit, ream("rechts/unten", -0.2, [0.66, 0.3, 0.5]), { at: [7.64, 0, 0.9], rotate: [0, 88, 0] }), put(kit, ream("rechts/mitte", 0, [0.6, 0.24, 0.45]), { at: [7.62, 0.31, 0.92], rotate: [0, 96, 0] }), put(kit, sack("rechts/oben", [0.48, 0.29, 0.38], -0.45), { at: [7.66, 0.565, 0.88], rotate: [0, -78, 0] }),
    )));
  },
});

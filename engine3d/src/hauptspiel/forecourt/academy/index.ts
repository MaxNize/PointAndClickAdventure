// Akademie in Grau: über fünf Jahrhunderte gewachsen und als Umriss sofort zu erkennen. Links der hohe Sternenturm wie im
// Storyboard, in der Mitte eine Kuppel in der Form eines Destillierhelms, deren Rohr sich zum alten Bergfried hinüberbiegt,
// rechts die Werkstätten mit ihren Schornsteinen, dahinter weitere Reihen im Dunst. Alles auf Fels, ein Bogenweg führt zum Tor.
import { Color } from "three/webgpu";
import { SCHOOL, type V3 } from "../plan.ts";
import { box, join } from "../shapes.ts";
import { arches, cone, crown, house, lancet, LIGHT, onRound, pane, pipe, post, ring, rock, rose, smoke, spire, STONE, turned, type Part } from "./kit.ts";

/** Höhe des Felsens, auf dem die vorderen Gebäude stehen */
const HILL = 7;
/** Fenster in Gruppen: Mitte, Abstand, wie viele, welche davon brennen */
const row = (x: number, y: number, z: number, step: number, lit: string, size: readonly [number, number] = [0.62, 1.7]): Part[] => [...lit].flatMap((c, i) => (c === "." ? [] : [lancet(size, [x + (i - (lit.length - 1) / 2) * step, y, z], c === "x" ? 1.25 : 0.5, c === "x" ? LIGHT.lamp : LIGHT.candle)]));

/** Der höchste Punkt: vierkantiger Fuß, achteckiger Schaft, oben die Laterne und darüber ein Ring für die Bahnen der Sterne */
function starTower(at: V3): Part[] {
  const [x, , z] = at, up = (y: number): V3 => [x, HILL + y, z], stair = [0.1, 0.5, 0.9, 1.3, 0.35, -0.2].map((a, i) => lancet([0.5, 1.3], onRound(3.52, at, HILL + 22 + i * 2.5, a - 0.55), 0.95, LIGHT.candle, a - 0.55));
  const columns = Array.from({ length: 8 }, (_, i) => post(0.24, 0.24, 3.6, onRound(2.5, at, HILL + 41.2, (i / 8) * 2 * Math.PI), STONE.gothic, 6));
  const corners = ([[-1, 1], [1, 1], [-1, -1], [1, -1]] as const).flatMap(([a, b]) => [post(0.9, 0.9, 6, [x + a * 4, HILL + 13.5, z + b * 4], STONE.gothic, 8), spire(0.95, 5.4, [x + a * 4, HILL + 19.5, z + b * 4])]);
  return [
    box([9, 18, 9], up(9), STONE.gothic), box([9.8, 0.7, 9.8], up(18), STONE.gothic), box([9.6, 0.5, 9.6], up(9.4), STONE.gothic), ...corners,
    post(4, 3.4, 19, up(18), STONE.gothic, 8), turned([[3.4, 36.2], [4.7, 38.4], [5, 38.5], [5, 39.9], [4.7, 39.9], [4.7, 39], [0.1, 39]], [x, HILL, z], STONE.gothic, 16), ...crown(4.8, up(39.6), STONE.gothic, 16),
    post(2.9, 2.7, 1.6, up(39.6), STONE.gothic, 12), ...columns, post(1.9, 1.9, 3.2, up(41.3), STONE.gothic, 10), ...[-0.9, -0.3, 0.3, 0.9].map((a) => lancet([0.95, 2.7], onRound(1.95, at, HILL + 41.4, a), 2.1, LIGHT.lamp, a)),
    spire(2.9, 10.2, up(44.8), STONE.roof, 12), ring(2.1, 0.13, up(52.6), [1.25, 0.32], STONE.copper), ring(1.55, 0.11, up(52.6), [0.4, -0.7], STONE.copper),
    ...stair, ...row(x, HILL + 11, z + 4.53, 2, "xox", [0.9, 3.4]), ...row(x, HILL + 4.5, z + 4.53, 2.2, "o.x", [0.7, 1.7]),
  ];
}
/** Kuppel über dem Hörsaal, geformt wie der Helm einer Destille, das Rohr führt in den Bergfried */
function alembic(at: V3, into: V3): Part[] {
  const [x, , z] = at, r = 8, up = (y: number): V3 => [x, HILL + y, z], hall = [-1.15, -0.82, -0.49, -0.16, 0.17, 0.5, 0.83, 1.16];
  const ribs = Array.from({ length: 16 }, (_, i) => post(0.42, 0.36, 15.5, onRound(r + 0.2, at, HILL + 1, ((i + 0.5) / 16) * 2 * Math.PI), STONE.gothic, 6));
  return [
    post(r, r, 17, up(0), STONE.gothic, 32), ...ribs, turned([[r, 16], [r + 1.1, 17], [r + 1.1, 17.7], [r + 0.2, 17.9], [r + 0.2, 19.4], [r - 0.3, 19.5]], up(0), STONE.gothic, 32), ...hall.map((a, i) => lancet([1.35, 8], onRound(r + 0.03, at, HILL + 6.2, a), i % 5 === 1 ? 0.75 : 1.35, LIGHT.lamp, a)),
    turned([[7.7, 19.2], [8.5, 21.2], [8.75, 23.4], [8.2, 26], [6.7, 28.6], [4.7, 30.6], [3, 32], [2.1, 33.6], [1.8, 35.6], [2.3, 36.3], [2.3, 36.9], [1.5, 37.3], [1.5, 38]], up(0), STONE.copper, 36),
    ...[21.4, 26, 30.5].map((y, i) => ring([8.6, 8.25, 4.85][i]!, 0.16, up(y), [Math.PI / 2, 0], STONE.roof)), ...[-0.7, -0.23, 0.24, 0.71].map((a) => pane([0.8, 0.8], onRound(8.72, at, HILL + 23.4, a), 1.1, LIGHT.candle, a)),
    pipe([[x, HILL + 37, z], [x + 0.4, HILL + 39.4, z], [x + 3.4, HILL + 41.2, z + 0.6], [x + 8, HILL + 39, z + 1.8], [into[0] - 1.4, into[1] + 4.6, into[2]], [into[0], into[1] + 0.4, into[2]]], 0.92, STONE.copper),
    ...[0.3, 0.62].map((k) => ring(1.12, 0.17, [x + 3.4 + k * 8, HILL + 41.6 - k * 5.4 + 0.2, z + 0.8 + k * 2], [0, k < 0.5 ? -0.45 : -0.6], STONE.roof)),
  ];
}
/** Das Älteste: ein runder Bergfried, später mit Erkern und einer Haube für das Rohr versehen */
function keep(at: V3, top: number): Part[] {
  const [x, , z] = at, oriel = (y: number, a: number): Part[] => { const [ox, oy, oz] = onRound(4.9, at, y, a); return [box([2.2, 2.6, 2.2], [ox, oy, oz], STONE.brick), cone(1.9, 1.7, [ox, oy + 1.3, oz], STONE.roof), cone(1.1, -1.6, [ox, oy - 1.3, oz], STONE.brick), pane([0.55, 1.1], [ox - 0.45, oy, oz + 1.12], 1.1), pane([0.55, 1.1], [ox + 0.45, oy, oz + 1.12], 1.1)]; };
  return [
    post(5.3, 4.6, top - HILL, [x, HILL, z], STONE.keep, 20), turned([[4.6, -1.4], [5.4, 0], [5.4, 0.9], [4.9, 0.9], [4.9, 0.2], [0.1, 0.2]], [x, top, z], STONE.keep, 20), ...crown(5.15, [x, top + 0.8, z], STONE.keep, 14),
    turned([[3.4, 0], [3.5, 1.4], [2.7, 3], [1.5, 3.8], [1, 4.2]], [x, top, z], STONE.copper, 18), ...oriel(HILL + 13, 0.55), ...oriel(HILL + 8.5, -0.5), ...[-0.35, -0.1, 0.15].map((a) => lancet([0.5, 1.5], onRound(4.75, at, top - 4.4, a), 0.8, LIGHT.candle, a)),
  ];
}
/** Große Halle mit der Rose über dem Tor, Strebepfeiler, Fialen */
function gate([x, , z]: V3): Part[] {
  const front = z + 7.02, piers = [-6.2, -3.6, 3.6, 6.2].flatMap((dx) => [box([1, 14, 1.8], [x + dx, HILL + 7, front + 0.4], STONE.gothic), spire(0.62, 4.6, [x + dx, HILL + 14, front + 0.4], STONE.gothic, 4)]);
  return [
    ...house([12, 14, 14], [x, HILL, z], 10.5, STONE.gothic, "z"), ...piers, ...rose(2.2, [x, HILL + 11.3, front], 1.35), pane([0.9, 0.9], [x, HILL + 17.4, front + 0.42], 0.9, LIGHT.candle, 0), ...row(x, HILL + 6, front + 0.02, 1.35, "xxx", [0.85, 2.5]), cone(0.3, 3, [x, HILL + 24, front], STONE.roof),
    lancet([4, 5.6], [x, HILL - 0.2, front + 0.02], 1, LIGHT.lamp), box([0.2, 5.2, 0.2], [x, HILL + 2.4, front + 0.1], STONE.gothic), box([3.8, 0.2, 0.2], [x, HILL + 3.3, front + 0.1], STONE.gothic),
  ];
}
/** Werkstätten: Sägedach, Schlote, der Ofen glüht durch die Türen */
function works([x, , z]: V3): Part[] {
  const stacks = ([[-4.6, 25, 0.95], [0.4, 31, 1.15], [5.2, 21, 0.85]] as const).map(([dx, y, r]) => [post(r * 1.45, r, y - HILL + 2, [x + dx, HILL - 2, z - 2.6], STONE.brick, 10), turned([[r, -0.9], [r * 1.42, -0.3], [r * 1.42, 0.4], [r * 0.9, 0.5]], [x + dx, y, z - 2.6], STONE.brick, 10)]).flat();
  const teeth = [-5.4, -1.8, 1.8, 5.4].flatMap((dx) => [...house([3.4, 8, 9], [x + dx, HILL - 1, z], 3.2, STONE.brick, "z"), pane([1.9, 1], [x + dx, HILL + 5.7, z + 4.53], dx > 0 ? 0.55 : 1, LIGHT.candle)]);
  return [...teeth, ...stacks, ...[-5.4, -1.8].map((dx) => lancet([2, 3.4], [x + dx, HILL - 1, z + 4.54], 1.5, LIGHT.fire)), smoke([x + 0.4, 31.4, z - 2.6], 20, 15, 0.95), smoke([x - 4.6, 25.4, z - 2.6], 13, 9, 0.6), smoke([x + 5.2, 21.4, z - 2.6], 11, 8, 0.45)];
}
/** Kleiner Turm vor der Mauer, eine gedeckte Brücke führt hinüber. Dazwischen sieht man den Himmel. */
function outpost(at: V3, to: number): Part[] {
  const [x, , z] = at, y = HILL + 16, base = HILL - 4;
  return [
    post(3.2, 2.5, 22, [x, base, z], STONE.keep, 14), turned([[2.5, 21], [3.1, 21.8], [3.1, 23], [2.7, 23]], [x, base, z], STONE.keep, 14), turned([[2.9, 22.8], [3.2, 24], [2.6, 25.9], [1.3, 27.3], [0.7, 28.6], [0.3, 30.4], [0.06, 33]], [x, base, z], STONE.copper, 16),
    arches([x + 2, y, z], [to, y, z], y - 4.4, 2, 2, STONE.gothic), ...house([to - x - 1.6, 2.5, 2.4], [(x + to) / 2 + 0.4, y, z], 1.5, STONE.brick), ...row((x + to) / 2 + 0.4, y + 0.7, z + 1.23, 1.3, "xoxx", [0.6, 1.2]), ...[-0.2, 0.5].map((a, i) => lancet([0.55, 1.5], onRound(2.66, at, base + 17 - i * 5, a), 0.95, LIGHT.candle, a)),
  ];
}
/** Bibliothek und Schlafhäuser hinter der ersten Reihe, dann Türme im Dunst und ein Aquädukt nach rechts */
function behind(): Part[] {
  const lift = (parts: Part[]) => parts.map((g) => g.translate(0, 4, 0));
  const tower = (x: number, z: number, r: number, tall: number, roof: number, color: string, lit = 0): Part[] => [post(r * 1.1, r, tall, [x, 0, z], color, 10), post(r * 1.25, r * 1.25, 1.1, [x, tall - 1, z], color, 10), spire(r * 1.1, roof, [x, tall, z], color), ...(lit ? [0.62, 0.8].map((k, i) => lancet([0.6, 1.6], [x + (i ? 0.8 : -0.7), tall * k, z + r * 1.12], lit)) : [])];
  const long = (size: V3, at: V3, rise: number, color: string): Part[] => { const parts = house(size, at, rise, color); return [parts[0]!, ...house([size[0], 0.2, size[2]], [at[0], at[1] + size[1], at[2]], rise, color).slice(1).map((roof) => tint(roof, color))]; };
  return lift([
    ...long([36, 21, 9], [6, 0, -20], 7, STONE.second), ...[-6, -1.5, 3].flatMap((x) => [cone(1.6, 2.6, [x, 23.5, -16.4], STONE.second)]), ...tower(-23.5, -18, 2.4, 29, 9, STONE.second, 0.55), ...tower(-3.6, -24, 2.7, 38, 11, STONE.second, 0.6), ...tower(17, -23, 2.9, 32, 10, STONE.second, 0.5),
    ...long([44, 24, 10], [2, 0, -50], 8, STONE.third), ...tower(-20, -48, 3.4, 40, 12, STONE.third, 0.3), ...tower(9.5, -52, 3, 46, 14, STONE.third, 0.3), ...tower(28, -48, 3.2, 33, 10, STONE.third, 0.25), ...tower(33.5, -52, 2.2, 38, 9, STONE.third),
    arches([28, 22, -46], [78, 13, -62], 0, 8, 3, STONE.third), ...long([70, 16, 12], [0, 0, -88], 8, STONE.last), ...tower(-34, -84, 3.8, 33, 11, STONE.last), ...tower(-12, -90, 3, 43, 13, STONE.last), ...tower(23, -90, 3.6, 41, 13, STONE.last), ...tower(44, -86, 4, 27, 10, STONE.last),
    // Schlot hinter allem: Sein Rauch zieht vor freiem Himmel hinter den Türmen vorbei.
    ...long([15, 11, 9], [-49, 0, -94], 5, STONE.last), post(2, 1.4, 35, [-53, 0, -98], STONE.last, 10), smoke([-53, 35.4, -98], 32, 30, 1),
  ]);
}
function tint(g: Part, color: string): Part { const c = new Color(color), a = g.attributes.color!; for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); return g; }
/** Fels unter den Mauern, Bogenweg mit Laternen vom Feld zum Tor */
function ground(door: V3): Part[] {
  const rocks = ([[-27, 7, 9, 10, 7], [-14, 8, 12, 9.4, 7], [-1, 9, 8, 7.6, 6], [14, 9, 14, 10, 7], [31, 7, 12, 8.6, 8], [-36, 3, 8, 6, 7], [43, 3, 11, 6.4, 8], [5, 12, 9, 5.4, 6]] as const).map(([x, z, w, h, d], i) => rock([w, h, d], [x, -0.6, z], STONE.rock, i + 1));
  const from: V3 = [-54, 5, 27], to: V3 = [door[0] - 1, HILL + 0.1, door[2] + 9.5], lamps = [0.12, 0.3, 0.48, 0.66, 0.84, 1].flatMap((k) => { const p = from.map((v, i) => v + (to[i]! - v) * k) as unknown as V3; return [post(0.09, 0.09, 2.2, p, STONE.keep, 5), box([0.42, 0.55, 0.42], [p[0], p[1] + 2.3, p[2]], LIGHT.lamp, 1.7)]; });
  return [box([72, HILL, 26], [3, HILL / 2 - 0.2, -4], STONE.keep), ...rocks, arches(from, to, -2, 6, 3, STONE.keep), ...lamps];
}

/** Unten liegt Abenddunst vor den Mauern, nach oben werden sie dunkler. */
function mist(g: Part): Part {
  const { position, color, look } = g.attributes, air = new Color("#8a4f3c"), c = new Color();
  for (let i = 0; i < position!.count; i++) { if (look!.getX(i) !== 0 || look!.getY(i) > 0) continue; c.fromBufferAttribute(color as never, i).lerp(air, 0.34 * Math.exp(-Math.max(0, position!.getY(i)) / 11)); color!.setXYZ(i, c.r, c.g, c.b); }
  return g;
}
export function school(): Part {
  const star: V3 = [-14, 0, 0], round: V3 = [21, 0, 3], top = 27, door: V3 = [-2.5, 0, 4];
  return mist(join([...ground(door), ...behind(), ...starTower(star), ...alembic([8, 0, -5], [round[0], top + 4, round[2]]), ...keep(round, top), ...gate(door), ...works([33, 0, 2]), ...outpost([-28, 0, 2], -18.4)])).translate(-5, 0, 0).rotateY(-0.32).translate(...SCHOOL.at);
}

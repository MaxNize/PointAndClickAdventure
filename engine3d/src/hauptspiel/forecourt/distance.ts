// Ferne zwischen Platz und Incendium: Hügel in Staffeln, dazwischen Dunst, Bäume und Hecken als Maßstab, am Fuß des Steins die
// Pilgerstadt mit Mauer und Tor, davor die Lichter derer, die heute noch unterwegs sind. Unter dem Zitat liegt all das hinter
// der Kante des Kamms (`below`), denn dort soll das Incendium wie ein Kiesel wirken.
import { BufferAttribute, BufferGeometry, CylinderGeometry, IcosahedronGeometry } from "three/webgpu";
import { cone, house, LIGHT, pane, post } from "./academy/kit.ts";
import { clamp, heightAt, smooth, STONE, type V3 } from "./plan.ts";
import { box, DISTANT, dress, join, SOLID } from "./shapes.ts";
import { dice } from "./soil/fields.ts";

const RAD = Math.PI / 180;
/** Azimut (Grad, von −z nach +x), den das Bild unter dem Zitat sieht, samt Rand */
const SHY = { from: -27, to: 1 } as const;
/** Höchste Höhe, die unter dem Zitat noch hinter dem Kamm verschwindet: Das Auge liegt 1,2 m unter der Kante, 200 m davor. */
export const below = (z: number) => -1.2 + 0.0059 * (200 - z);
/** 0 im Blickfeld des Zitats, 1 weit daneben */
const free = (azimuth: number) => Math.max(smooth(SHY.from, SHY.from - 16, azimuth), smooth(SHY.to, SHY.to + 13, azimuth));

type Ridge = { r: number; tall: number; low: number; color: string; seed: number };
export const RIDGES: readonly Ridge[] = [{ r: 290, tall: 5, low: -5.6, color: "#35201f", seed: 1 }, { r: 430, tall: 13, low: -4.2, color: "#4a2b2b", seed: 2 }, { r: 620, tall: 24, low: -2.8, color: "#613a35", seed: 3 }, { r: 1010, tall: 62, low: -1, color: "#7b4a40", seed: 4 }];
export const crest = ({ tall, low, seed }: Ridge, azimuth: number): number => {
  const a = azimuth * 0.11 + seed * 7.3, roll = 0.5 + 0.28 * Math.sin(a) + 0.16 * Math.sin(a * 2.7 + 1.3) + 0.05 * Math.sin(a * 7.9 + seed);
  return low + (0.6 + 0.4 * roll) * 1.4 * Math.sin(a * 1.9) * (1 - free(azimuth)) + free(azimuth) * roll * (tall - low);
};
/** Ein Höhenzug als Band. `look.y` ist der Dunst: oben frei, zum Fuß hin ganz darin versunken */
function ridge(line: Ridge): BufferGeometry {
  const points: number[] = [], index: number[] = [], fog: number[] = [], count = 520, rows = [[0, 0.05], [0.3, 0.3], [0.65, 0.72], [1, 1]] as const;
  for (let i = 0; i <= count; i++) {
    const azimuth = -84 + (i / count) * 164, top = crest(line, azimuth), foot = Math.min(top - 5, -9), soft = 0.8 * (1 - free(azimuth));
    for (const [down, mist] of rows) { const r = line.r - down * (top - foot) * 2.4; points.push(Math.sin(azimuth * RAD) * r, top + (foot - top) * down, -Math.cos(azimuth * RAD) * r); fog.push(mist + (1 - mist) * soft); }
    if (i) for (let j = 0; j < rows.length - 1; j++) { const b = i * rows.length + j, a = b - rows.length; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setIndex(index); g.computeVertexNormals();
  const out = dress(g, line.color, DISTANT), look = out.attributes.look!, source = g.index!;
  for (let i = 0; i < source.count; i++) look.setY(i, fog[source.getX(i)]!);
  return out;
}

const fogged = (g: BufferGeometry, color: string, mist: number) => dress(g, color, DISTANT, mist);
const LEAF = "#1c1112";
/** Laubbaum oder Pappel aus vielen kleinen Laubballen, damit der Umriss ausfranst */
function tree([x, y, z]: V3, tall: number, slim: boolean, roll: () => number, mist: number): BufferGeometry[] {
  const trunk = fogged(new CylinderGeometry(tall * 0.018, tall * 0.034, tall * 0.62, 5).rotateZ(0.08 * (roll() - 0.5)).translate(x, y + tall * 0.31, z), LEAF, mist), tilt = roll() - 0.5;
  const crown = Array.from({ length: slim ? 9 : 13 }, (_, i) => {
    const k = (i + 0.5) / (slim ? 9 : 13), a = i * 2.4, wide = slim ? 0.075 * Math.sin(Math.PI * (0.12 + 0.8 * k)) : 0.27 * Math.sqrt(Math.sin(Math.PI * (0.1 + 0.84 * k))), up = slim ? 0.2 + 0.72 * k : 0.38 + 0.52 * k, r = tall * (slim ? 0.095 - 0.055 * k : 0.165 - 0.06 * k) * (0.75 + 0.5 * roll());
    const g = new IcosahedronGeometry(r, 1), p = g.attributes.position!;
    for (let n = 0; n < p.count; n++) { const bump = 1 + 0.17 * Math.sin((p.getX(n) * 7) / r + i) * Math.cos((p.getY(n) * 5) / r + a); p.setXYZ(n, p.getX(n) * bump, p.getY(n) * bump * (slim ? 1.8 : 0.85), p.getZ(n) * bump); }
    return fogged(g.translate(x + (Math.cos(a) * wide + tilt * 0.12 * k) * tall, y + up * tall, z + Math.sin(a) * wide * tall), LEAF, mist);
  });
  const heart = fogged(new IcosahedronGeometry(tall * (slim ? 0.09 : 0.23), 1).scale(1, slim ? 3.6 : 0.95, 1).translate(x + tilt * 0.06 * tall, y + tall * (slim ? 0.53 : 0.64), z), LEAF, mist);
  return [trunk, heart, ...crown];
}
export type Growth = { at: V3; tall: number; slim: boolean };
/** Kleine Pappeln sähen von fern wie Gestalten aus, deshalb gibt es nur hohe. Baumgruppen stehen nur im vorderen Tal, weiter hinten schwebten sie über dem Dunst. Unter dem Zitat bleibt jede Krone hinter dem Kamm. */
export function growth(): Growth[] {
  const roll = dice(64), out: Growth[] = [];
  for (let group = 0; group < 34; group++) {
    const azimuth = -44 + 62 * roll(), r = 95 + 165 * roll() ** 1.4, slim = roll() < 0.55, many = 1 + Math.floor(roll() * 4.5);
    for (let i = 0; i < many; i++) { const a = azimuth + ((i + roll() * 0.6) * (slim ? 3 : 5.5)) / r / RAD, x = Math.sin(a * RAD) * r, z = -Math.cos(a * RAD) * r, y = heightAt(x, z) - 0.3, tall = Math.min(5 + 4.5 * roll(), below(z) - y); if (tall > (slim ? 7 : 3.4)) out.push({ at: [x, y, z], tall, slim }); }
  }
  return out;
}
/** Hecken zwischen den Feldern */
function hedges(): BufferGeometry[] {
  const roll = dice(12);
  return [[-60, -78, 14, -96], [-34, -120, 40, -104], [-120, -150, -30, -172], [-70, -215, 26, -190], [6, -100, 22, -200]].flatMap(([ax, az, bx, bz]) => Array.from({ length: 46 }, (_, i) => { const k = i / 45, x = ax! + (bx! - ax!) * k + roll(), z = az! + (bz! - az!) * k + 3 * Math.sin(k * 5), r = 0.7 + 0.7 * roll(); return fogged(new IcosahedronGeometry(r, 0).scale(1.6, 0.8, 1).translate(x, heightAt(x, z) + r * 0.3, z), "#21130f", 0.1); }));
}

/** Stellt fertige Teile in den Dunst: am Boden dicht, oben frei */
function veiled(parts: BufferGeometry[], foot: number): BufferGeometry[] {
  for (const { attributes: { position, look } } of parts) for (let i = 0; i < position!.count; i++) look!.setXY(i, DISTANT, 0.62 - 0.54 * smooth(0, 7.5, position!.getY(i) - foot));
  return parts;
}
/** Häuser rund um den Stein, davor die Mauer mit dem Tor. Winkel um den Stein ab der Seite zum Platz. */
function town(): BufferGeometry[] {
  const roll = dice(511), [cx, , cz] = STONE.at, facing = Math.atan2(-cx, -cz), on = (a: number, r: number): V3 => { const x = cx + Math.sin(facing + a) * r, z = cz + Math.cos(facing + a) * r; return [x, heightAt(x, z) - 0.4, z]; };
  const keep = (y: number, z: number, want: number) => clamp(want, 1.5, below(z) - y), dark = "#23151a";
  const homes = Array.from({ length: 130 }, () => {
    const a = (roll() - 0.5) * 3.2, at = on(a, 62 + 44 * roll() ** 1.6), wide = 3 + 4.5 * roll(), rise = 1.6 + 2.2 * roll(), tall = keep(at[1], at[2], 2.6 + 6.5 * roll() ** 2 + rise) - rise, lit = roll();
    return [...veiled(house([wide, tall, 4], at, rise, dark, roll() < 0.5 ? "x" : "z"), at[1]), ...(lit < 0.55 ? [pane([1.35, 1.6], [at[0] + (roll() - 0.5) * wide * 0.5, at[1] + tall * (0.4 + 0.3 * roll()), at[2] + 2.9], 1.7 + 1.3 * roll(), lit < 0.3 ? LIGHT.lamp : LIGHT.candle)] : [])];
  }).flat();
  // Spitzen von Kapellen und Herbergen. Sie ragen über die Linie des Zitats, deshalb treten sie erst mit der Fahrt aus dem Dunst (land.ts).
  const spires = Array.from({ length: 17 }, (_, i) => { const at = on(-1.35 + i * 0.165 + 0.12 * roll(), 60 + 18 * roll()), all = 9 + 9 * roll() ** 1.6, tall = all * 0.56; return veiled([post(1.15, 1, tall, at, dark, 8), cone(1.5, all - tall, [at[0], at[1] + tall, at[2]], dark, 8)], at[1]); }).flat();
  const wall = Array.from({ length: 46 }, (_, i) => { const at = on((i / 45 - 0.5) * 2.9, 57.5), tall = 3.1 + 0.8 * (i % 6 === 0 ? 1 : 0); return veiled([box([4.4, tall, 1.4], [at[0], at[1] + tall / 2, at[2]], dark)], at[1]); }).flat();
  const gate = [-0.06, 0.06].flatMap((a) => { const at = on(a, 60), all = keep(at[1], at[2], 11), tall = all * 0.72; return [...veiled([post(1.9, 1.7, tall, at, dark, 10), cone(2.3, all - tall, [at[0], at[1] + tall, at[2]], dark, 8)], at[1]), pane([1.2, 1.9], [at[0], at[1] + tall * 0.7, at[2] + 2], 2.6)]; });
  // Der Pilgerweg: Laternen in lockerer Reihe, niemals im Gleichschritt
  const road = Array.from({ length: 34 }, (_, i) => { const k = i / 33, x = cx + 12 + 66 * k + 16 * Math.sin(k * 5), z = cz + 66 + 300 * k ** 1.15 + 5 * roll(); return dress(new IcosahedronGeometry(0.55 + 0.2 * roll(), 0).translate(x, heightAt(x, z) + 1.6, z), LIGHT.candle, SOLID, 2 + 0.9 * roll()); });
  return [...homes, ...spires, ...wall, ...gate, ...road];
}
export const distance = () => { const roll = dice(8); return join([...RIDGES.map(ridge), ...growth().flatMap(({ at, tall, slim }) => tree(at, tall, slim, roll, clamp(Math.hypot(at[0], at[2]) / 1700))), ...hedges(), ...town()]); };

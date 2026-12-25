// Ferne zwischen Platz und Incendium: Höhenzüge (ridges.ts), Bäume und Hecken (countryside.ts), Höfe (farms.ts), am Fuß des Steins
// die Pilgerstadt mit Mauer und Tor, davor die Lichter derer, die heute noch unterwegs sind. Unter dem Zitat liegt all das hinter
// der Kante des Kamms (`below`), denn dort soll das Incendium wie ein Kiesel wirken.
import { IcosahedronGeometry, type BufferGeometry } from "three/webgpu";
import { cone, house, LIGHT, pane, post } from "./academy/kit.ts";
import { countryside } from "./countryside.ts";
import { farms } from "./farms.ts";
import { clamp, heightAt, smooth, STONE, type V3 } from "./plan.ts";
import { below, ridges } from "./ridges.ts";
import { box, DISTANT, dress, join, SOLID } from "./shapes.ts";
import { dice } from "./soil/fields.ts";

export const TOWN = "#23151a";
/** Punkt am Boden rund um den Stein, `a`: Winkel ab der Seite zum Platz */
export function atStone(a: number, r: number): V3 {
  const [cx, , cz] = STONE.at, turn = Math.atan2(-cx, -cz) + a, x = cx + Math.sin(turn) * r, z = cz + Math.cos(turn) * r;
  return [x, heightAt(x, z) - 0.4, z];
}
/** Stellt fertige Teile in den Dunst: am Boden dicht, oben frei */
export function veiled(parts: BufferGeometry[], foot: number): BufferGeometry[] {
  for (const { attributes: { position, look } } of parts) for (let i = 0; i < position!.count; i++) look!.setXY(i, DISTANT, 0.62 - 0.54 * smooth(0, 7.5, position!.getY(i) - foot));
  return parts;
}
/** Häuser rund um den Stein, davor die Mauer mit dem Tor. Winkel um den Stein ab der Seite zum Platz. */
function town(): BufferGeometry[] {
  const roll = dice(511), [cx, , cz] = STONE.at, on = atStone;
  const keep = (y: number, z: number, want: number) => clamp(want, 1.5, below(z) - y), dark = TOWN;
  const homes = Array.from({ length: 130 }, () => {
    const a = (roll() - 0.5) * 3.2, at = on(a, 62 + 44 * roll() ** 1.6), wide = 3 + 4.5 * roll(), rise = 1.6 + 2.2 * roll(), tall = keep(at[1], at[2], 2.6 + 6.5 * roll() ** 2 + rise) - rise, lit = roll();
    return [...veiled(house([wide, tall, 4], at, rise, dark, roll() < 0.5 ? "x" : "z"), at[1]), ...(lit < 0.55 ? [pane([1.35, 1.6], [at[0] + (roll() - 0.5) * wide * 0.5, at[1] + tall * (0.4 + 0.3 * roll()), at[2] + 2.9], 1.7 + 1.3 * roll(), lit < 0.3 ? LIGHT.lamp : LIGHT.candle)] : [])];
  }).flat();
  const wall = Array.from({ length: 46 }, (_, i) => { const at = on((i / 45 - 0.5) * 2.9, 57.5), tall = 3.1 + 0.8 * (i % 6 === 0 ? 1 : 0); return veiled([box([4.4, tall, 1.4], [at[0], at[1] + tall / 2, at[2]], dark)], at[1]); }).flat();
  const gate = [-0.06, 0.06].flatMap((a) => { const at = on(a, 60), all = keep(at[1], at[2], 11), tall = all * 0.72; return [...veiled([post(1.9, 1.7, tall, at, dark, 10), cone(2.3, all - tall, [at[0], at[1] + tall, at[2]], dark, 8)], at[1]), pane([1.2, 1.9], [at[0], at[1] + tall * 0.7, at[2] + 2], 2.6)]; });
  // Der Pilgerweg: Laternen in lockerer Reihe, niemals im Gleichschritt
  const road = Array.from({ length: 34 }, (_, i) => { const k = i / 33, x = cx + 12 + 66 * k + 16 * Math.sin(k * 5), z = cz + 66 + 300 * k ** 1.15 + 5 * roll(); return dress(new IcosahedronGeometry(0.55 + 0.2 * roll(), 0).translate(x, heightAt(x, z) + 1.6, z), LIGHT.candle, SOLID, 2 + 0.9 * roll()); });
  return [...homes, ...wall, ...gate, ...road];
}
export const distance = () => join([...ridges(), countryside(), ...farms(), ...town()]);

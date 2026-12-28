// Ferne zwischen Platz und Incendium: Höhenzüge (ridges.ts), Bäume und Hecken (countryside.ts), Höfe (farms.ts), am Fuß des Steins
// die Pilgerstadt vor dem Ring (arena.ts), davor die Lichter derer, die heute noch unterwegs sind. Unter dem Zitat liegt all das hinter
// der Kante des Kamms (`below`), denn Häuser und Lichter verrieten dort schon die Größe des Steins.
import { IcosahedronGeometry, type BufferGeometry } from "three/webgpu";
import { house, LIGHT, pane } from "./academy/kit.ts";
import { ARENA } from "../../../assets-src/aussicht-korridor/arenaPlan.ts";
import { countryside } from "./countryside.ts";
import { farms } from "./farms.ts";
import { clamp, heightAt, smooth, STONE, type V3 } from "./plan.ts";
import { below, ridges } from "./ridges.ts";
import { DISTANT, dress, join, SOLID } from "./shapes.ts";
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
    const a = (roll() - 0.5) * 3.2, at = on(a, ARENA.radius + 9 + 46 * roll() ** 1.6), wide = 3 + 4.5 * roll(), rise = 1.6 + 2.2 * roll(), tall = keep(at[1], at[2], 2.6 + 6.5 * roll() ** 2 + rise) - rise, lit = roll();
    return [...veiled(house([wide, tall, 4], at, rise, dark, roll() < 0.5 ? "x" : "z"), at[1]), ...(lit < 0.55 ? [pane([1.35, 1.6], [at[0] + (roll() - 0.5) * wide * 0.5, at[1] + tall * (0.4 + 0.3 * roll()), at[2] + 2.9], 1.7 + 1.3 * roll(), lit < 0.3 ? LIGHT.lamp : LIGHT.candle)] : [])];
  }).flat();
  // Der Pilgerweg: Laternen in lockerer Reihe, niemals im Gleichschritt
  const road = Array.from({ length: 34 }, (_, i) => { const k = i / 33, x = cx - 40 + 118 * k + 16 * Math.sin(k * 5), z = cz + ARENA.radius + 6 + 284 * k ** 1.15 + 5 * roll(); return dress(new IcosahedronGeometry(0.55 + 0.2 * roll(), 0).translate(x, heightAt(x, z) + 1.6, z), LIGHT.candle, SOLID, 2 + 0.9 * roll()); });
  return [...homes, ...road];
}
export function* distance(): Generator<string, BufferGeometry> {
  const parts = yield* ridges();
  for (const make of [() => [countryside()], farms, town]) { parts.push(...make()); yield "Ferne"; }
  return join(parts);
}

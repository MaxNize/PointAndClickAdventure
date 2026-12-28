// Fußabdrücke des Gefährts: Jeder Schritt, den es auf dem Kamm tut, steht samt Uhrzeit in einer Karte. Der Boden zeigt ihn erst,
// wenn der Fuß aufgesetzt hat. Auch nach dem Überspringen liegt so die ganze Spur da, ohne dass im Spiel etwas neu entsteht.
import type { DataTexture } from "three/webgpu";
import type { Walker } from "../../../world/walk/walker.ts";
import { PATH_Z } from "../plan.ts";
import { tiled } from "./crumb.ts";
import { addDome, addNoise, BRIGHT, field, raking, relief, texel } from "./fields.ts";

export const LANE = { x: -47, z: PATH_Z - 1.57, width: 50.2, depth: 3.14, w: 4096, h: 256 } as const;
export type Print = { x: number; z: number; /** Sekunde, in der er entsteht */ at: number };

/** Lässt das Gefährt einmal in Gedanken laufen und merkt sich jeden Schritt. Danach steht es wieder, wo es war. */
export function stepsOf(cart: Pick<Walker, "time" | "arrival" | "legs" | "reset" | "update" | "seek">): Print[] {
  const now = cart.time, out: Print[] = [];
  cart.reset("start");
  while (cart.time < cart.arrival + 0.1) for (const foot of cart.update(1 / 30)) { const { x, z } = cart.legs[foot]!.sole; out.push({ x, z, at: cart.time }); }
  cart.seek(now);
  return out;
}

/** Rot Licht (durch BRIGHT), Grün Lage, Blau Uhrzeit (Anteil an `end`), Alpha Umriss */
export function* printMap(prints: readonly Print[], end: number): Generator<string, DataTexture> {
  const { w, h, width } = LANE, cell = width / w, ground = field(w, h, cell, false), data = new Uint8Array(w * h * 4), clock = new Float32Array(w * h), edge = new Float32Array(w * h);
  addNoise(ground, 900, 56, 0.0025, 9);
  yield "Spuren";
  for (const { x, z, at } of prints) {
    const i = (x - LANE.x) / cell, j = (z - LANE.z) / cell;
    if (i < -20 || i > w + 20) continue;
    // Schwerer Eisenschuh: glatte Mulde, aufgeworfener Rand, hinten ein kurzer Schleifer vom Abheben
    addDome(ground, i, j, 15, 0.019); addDome(ground, i, j, 10.5, -0.066); addDome(ground, i - 9, j, 5, -0.012, 1.5);
    for (let b = Math.max(0, Math.floor(j - 18)); b < Math.min(h, j + 30); b++) for (let a = Math.max(0, Math.floor(i - 20)); a < Math.min(w, i + 21); a++) {
      const d = Math.hypot((a - i) / 19, (b - j) / (b > j ? 28 : 17));
      if (d < 1) { clock[b * w + a] = at; edge[b * w + a] = Math.min(1, (1 - d) * 3); }
    }
  }
  yield "Spuren";
  const light = yield* raking(ground, 0.003), low = yield* relief(ground, 6, 0.045);
  for (let i = 0; i < w * h; i++) texel(data, i, (light[i]! / BRIGHT) * 255, low[i]! * 255, Math.min(1, clock[i]! / end) * 255, edge[i]! * 255);
  const map = tiled(data, w, h, false);
  return map;
}

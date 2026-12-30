// Das Anwesen der Gründerfamilie im Schnee: eine fast schwarze Front mit zwanzig gleichen Fenstern, davor Weg, Eiben und Torpfosten. Sie steht
// im Raum des Salons bei z = −30 und ist nur in der Sequenz `s3w20-fassade` zu sehen (Signal `aussen` in `dinge.json`). Alles ist `bild` mit
// fertig gerechnetem Licht (light.ts): Das Licht des Salons erreicht sie nicht, und das gebackene Licht des Salons kennt sie nicht.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { flakeClips, flakes } from "./flakes.ts";
import { front } from "./front.ts";
import { gate, ground, sky, yews } from "./garden.ts";
import { type Albedo, IRON, lightUp, NEEDLE, SILVER, SNOW, STONE } from "./light.ts";
import { FRONT, PANE, WINDOWS } from "./plan.ts";
import { pillow } from "./snow.ts";
import { frame, shine } from "./window.ts";

export default defineAsset({
  id: "anwesen-fassade",
  budget: { triangles: 85000, size: [48, 28, 30], tolerance: 1 },
  build(kit) {
    kit.ambient(false);
    const house = front(kit), posts = gate(kit), trees = yews(kit), { bars, stone } = frame(kit), light = shine(), sill = pillow(kit, [-0.74, 0.74], -PANE.tall, [0, 0.29], 0.07, 0.1), hood = pillow(kit, [-0.8, 0.8], PANE.tall + 0.25, [0, 0.28], 0.06, 0.13);
    const every = (g: BufferGeometry) => WINDOWS.map(([x, y]) => kit.place(g, { at: [x, y, FRONT.face] }));
    // Leichte Unterschiede von Stein zu Stein, sonst wäre die Mauer eine glatte Fläche
    const worn = ([a, b, c]: readonly [number, number, number]): Albedo => ([x, y, z]) => { const k = 0.7 + 0.6 * kit.noise(x * 1.4, y * 2.6, z * 2, 7); return [a * k, b * k, c * k]; };
    const paint = (list: BufferGeometry[], albedo: Albedo) => lightUp(kit.merge(list), albedo);
    const scene = [sky(kit), ground(kit), paint([...house.stone, ...every(stone)], worn(STONE)), paint([...house.snow, ...every(sill), ...every(hood)], SNOW), lightUp(kit.merge([...posts.snow, ...trees.snow]), SNOW, { warm: () => 0.15 }), paint([...house.iron, ...posts.iron, ...every(bars)], IRON), paint(house.silver, SILVER), paint(trees.needle, NEEDLE), kit.merge(every(light))];
    // Die anderen Farbwelten verlangt der Vertrag. Dort steht niemand vor dem Anwesen, deshalb sind sie leer.
    return kit.group(kit.marker("emit", "schnee", [0, 6, 10]), kit.part("anwesen-aussen", kit.palette("citrinitas", ...scene.map((g) => kit.mesh(g, "bild", { castShadow: false })), ...flakes(kit)), kit.palette("nigredo"), kit.palette("albedo")));
  },
  clips: () => flakeClips(),
});

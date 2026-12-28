// Blick aus dem großen Fenster des Festsaals, zweimal gemalt: Regen in Woche 6 und die Sommernacht am Ende des Jahres. Dieselbe Landschaft wie im Korridor,
// so gedreht, dass das Incendium auf der Achse des Saals liegt. Der Raum schaltet `part:aussicht-regen` und `part:aussicht-sommernacht`.
// Ursprung wie dort: Mitte der Rückwand auf dem Boden. Was die Laibung immer verdeckt, fehlt.
import type { BufferGeometry, Object3D } from "three";
import { bend, clamp, mix, Painting, rgb, scaleAt, SKY, STONE, type Tone } from "../aussicht-korridor/brush.ts";
import { view } from "../aussicht-korridor/land.ts";
import { DEPTH } from "../aussicht-korridor/ring.ts";
import { visible } from "../kit/hidden.ts";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { rain, rainClips } from "./rain.ts";

/** Winkel, unter dem der Stein im Korridor neben der Mitte liegt */
export const TURN = ((STONE[0] * scaleAt(DEPTH)) / DEPTH) * (180 / Math.PI);
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };
/** Die Kamera reicht 60 m weit und steht hier 15 m vor der Wand, weiter weg als im Korridor. Deshalb rückt alles um die Augenhöhe herum näher. */
const NEAR = 0.86, EYES = 1.65, nearer = (kit: Kit, g: BufferGeometry): BufferGeometry => kit.place(g, { at: [0, EYES * (1 - NEAR), 0], scale: [NEAR, NEAR, NEAR] });
const framed = (kit: Kit, g: BufferGeometry): BufferGeometry => visible(nearer(kit, g), ([x, y, z]) => Math.abs(x) < 3 - 0.62 * z && y > -9 && y < 6 - 0.95 * z);
const onAxis = (kit: Kit, g: BufferGeometry): BufferGeometry => framed(kit, kit.place(g, { rotate: [0, TURN, 0] }));
const land = (g: BufferGeometry): BufferGeometry => visible(g, ([x, , z]) => Math.hypot(x, z) < SKY - 1);
/** Jede Farbe neu, nach Ort und bisheriger Farbe */
function recolor(g: BufferGeometry, change: (tone: Tone, at: V3) => Tone): BufferGeometry {
  const color = g.attributes.color!, at = g.attributes.position!;
  for (let i = 0; i < color.count; i++) { const c = change([color.getX(i) * 255, color.getY(i) * 255, color.getZ(i) * 255], [at.getX(i), at.getY(i), at.getZ(i)]); color.setXYZ(i, c[0] / 255, c[1] / 255, c[2] / 255); }
  g.userData.painted = true;
  return g;
}
/** Himmel als Fläche mit Verlauf: `tone` nach Bogenlänge und Höhe */
function sky(tone: (s: number, y: number) => Tone, more?: (p: Painting) => void): BufferGeometry {
  const p = new Painting(), xs = Array.from({ length: 41 }, (_, i) => (i - 20) * 1.6), ys = Array.from({ length: 34 }, (_, i) => -8 + (i < 24 ? i * 0.9 : 21.6 + (i - 24) * 2.6));
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const corners = [[xs[i]!, ys[j]!], [xs[i + 1]!, ys[j]!], [xs[i + 1]!, ys[j + 1]!], [xs[i]!, ys[j + 1]!]] as const, spots = corners.map(([s, y]) => bend(s, y, SKY));
    p.poly(spots, (q) => tone(...corners[spots.indexOf(q)]!));
  }
  more?.(p);
  return p.done();
}
const BASE = 3.4;
const step = (stops: readonly (readonly [number, number])[], h: number): Tone => { const k = Math.max(1, stops.findIndex(([at]) => at > h)), [a, from] = stops[k < 1 ? 1 : k - 1]!, [b, to] = stops[k < 1 ? 1 : k]!; return mix(rgb(from), rgb(to), (h - a) / (b - a)); };
const NIGHT = [[-20, 0x5f86c4], [0, 0x5f86c4], [1.2, 0x4468b4], [4, 0x2a47a0], [10, 0x182f80], [20, 0x0e1d5c], [60, 0x0a1444]] as const;
const CLOUD = [[-20, 0x9fb0c8], [0, 0x9fb0c8], [3, 0x8a9cb8], [10, 0x74879f], [22, 0x62748e], [60, 0x586a84]] as const;
const nightSky = (kit: Kit): BufferGeometry => sky((s, y) => mix(step(NIGHT, y - BASE), rgb(0x86a8dc), 0.35 * clamp((kit.noise(s * 0.07, y * 0.5, 3) - 0.55) * 4) * clamp(1 - (y - BASE) / 7)), (p) => {
  const random = kit.rng("sterne-festsaal");
  for (let i = 0; i < 70; i++) { const s = (random() * 2 - 1) * 22, y = BASE + 4.5 + random() ** 0.8 * 24, r = 0.028 + random() ** 4 * 0.06, tone = mix(rgb(0x5a78c8), rgb(0xe6eeff), random() ** 2 * clamp((y - BASE - 3) / 9)); p.poly([[s - r, y], [s, y - r], [s + r, y], [s, y + r]].map(([a, b]) => bend(a!, b!, SKY - 0.3)), tone); }
});
const rainSky = (kit: Kit): BufferGeometry => sky((s, y) => mix(step(CLOUD, y - BASE), rgb(0x4e607c), 0.75 * clamp((kit.noise(s * 0.06 + 3, y * 0.13, 5) * 0.7 + kit.noise(s * 0.2, y * 0.5, 2) * 0.3 - 0.42) * 3)));
/** Im Regen verliert alles mit dem Abstand seine Farbe, vom Stein bleibt ein grauer Umriss. */
const VEIL = rgb(0x93a4be);
const soaked = (g: BufferGeometry): BufferGeometry => recolor(g, (tone, [x, , z]) => { const far = Math.hypot(x, z), grey = tone[0] * 0.3 + tone[1] * 0.55 + tone[2] * 0.15; return mix(mix(tone, [grey * 0.82, grey * 0.92, grey * 1.08], 0.8), VEIL, clamp(0.2 + (far / (SKY * NEAR)) ** 1.5 * 0.68)); });

export default defineAsset({
  id: "festsaal-aussicht",
  budget: { triangles: 60000, size: [48, 47, 38], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, day = view(kit, "silber"), night = view(kit, "silbernacht");
    return kit.group(
      kit.part("aussicht-regen", kit.mesh(framed(kit, rainSky(kit)), "bild", far), kit.mesh(soaked(onAxis(kit, land(day.painting))), "bild", far), ...rain(kit)),
      kit.part("aussicht-sommernacht", kit.mesh(framed(kit, nightSky(kit)), "bild", far), kit.mesh(onAxis(kit, land(night.painting)), "bild", far), glow(kit.mesh(nearer(kit, kit.place(kit.merge(night.cracks), { rotate: [0, TURN, 0] })), "leuchten-glut", far), 0.8)),
    );
  },
  clips: () => rainClips(),
});

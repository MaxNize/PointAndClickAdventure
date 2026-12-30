// Flocken vor der Front, gemalt wie alles hier. Der Schneefall der Engine (`effekte.json`) nimmt nur Raumlicht an und bleibt draußen vor dem
// Salon fast schwarz. Er füllt die Luft, gelesen wird diese Lage. Jede Schicht fällt gerade herunter und wiederholt sich nach ihrer Höhe,
// deshalb sieht man keinen Rücksprung. Geschaltet wird in `fassade.json`.
import { AnimationClip, type BufferGeometry, type Group, VectorKeyframeTrack } from "three";
import type { Kit } from "../kit/index.ts";
import { mix, type RGB, rgb } from "../kit/pinsel.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { smooth } from "../tore-schnee/drift.ts";

/** `high`: Höhe des Musters in Metern, `z` und `x` seine Tiefe und halbe Breite, `r` Radius, `fall` in m/s, `sides` Ecken */
type Layer = { count: number; high: number; x: number; z: V2; r: V2; fall: number; sides: number; /** heller Kern mit weichem Rand, nur vorn zu sehen */ core?: true; tone: RGB };
export const LAYERS: readonly Layer[] = [
  { count: 800, high: 13, x: 14, z: [1.8, 9], r: [0.013, 0.021], fall: 0.5, sides: 4, tone: rgb("#76849f") },
  { count: 360, high: 10, x: 8, z: [9, 16.4], r: [0.012, 0.021], fall: 0.62, sides: 6, tone: rgb("#97a5c0") },
  { count: 100, high: 8, x: 4, z: [17.6, 21.4], r: [0.009, 0.019], fall: 0.8, sides: 7, core: true, tone: rgb("#bac5da") },
];
const EDGE = rgb("#3a465e");

function layer(kit: Kit, l: Layer, k: number): BufferGeometry {
  const roll = kit.rng(`flocken-${k}`), points: V3[] = [], colors: number[] = [], index: number[] = [], put = (p: V3, c: RGB) => { points.push(p); colors.push(...c.map((v) => v / 255), 0); };
  for (let i = 0; i < l.count; i++) {
    const at: V3 = [(roll() * 2 - 1) * l.x, roll() * l.high, l.z[0] + (l.z[1] - l.z[0]) * roll()], r = l.r[0] + (l.r[1] - l.r[0]) * roll() ** 2, turn = roll() * Math.PI, tone = mix(l.tone, EDGE, 0.45 * roll());
    for (const lift of [0, l.high]) {
      if (l.core) put([at[0], at[1] + lift, at[2]], tone);
      const first = points.length;
      for (let s = 0; s < l.sides; s++) { const a = turn + (s / l.sides) * 2 * Math.PI; put([at[0] + Math.cos(a) * r, at[1] + lift + Math.sin(a) * r, at[2]], l.core ? mix(tone, EDGE, 0.6) : tone); }
      if (l.core) for (let s = 0; s < l.sides; s++) index.push(first - 1, first + s, first + ((s + 1) % l.sides));
      else for (let s = 1; s < l.sides - 1; s++) index.push(first, first + s, first + s + 1);
    }
  }
  const g = smooth(points, colors, index);
  g.userData.painted = true;
  return g;
}
export const flakes = (kit: Kit): Group[] => LAYERS.map((l, k) => { const g = kit.group(kit.mesh(layer(kit, l, k), "bild", { castShadow: false })); g.name = `flocken-${k}`; return g; });
export const flakeClips = (): AnimationClip[] => LAYERS.map(({ high, fall }, k) => new AnimationClip(`flocken-${k}`, high / fall, [new VectorKeyframeTrack(`flocken-${k}.position`, [0, high / fall], [0, 0, 0, 0, -high, 0])]));

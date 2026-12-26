// Regen vor dem Fenster des Lehrgangs: Perlen auf der Scheibe, Tropfen, die ruckend hinablaufen, dahinter fallende Fäden.
// Gemalt (`bild`): Ein Tropfen zeigt den Hof auf dem Kopf, oben dunkel wie der Boden, unten hell wie der Himmel.
import { AnimationClip, Group, Vector3, VectorKeyframeTrack, type BufferGeometry, type Object3D } from "three";
import type { V3 } from "../kit/solid.ts";
import { Foliage } from "../kit/tree.ts";
import type { Kit } from "../kit/types.ts";
import { WINDOW } from "../lehrgang-huelle/measures.ts";

type Rgb = readonly [number, number, number];
const SKY: Rgb = [214, 224, 240], GROUND: Rgb = [46, 52, 74], STREAK: Rgb = [150, 162, 188];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * Math.min(1, Math.max(0, t))) as unknown as Rgb;
const { half: R, sill: SILL, spring: SPRING, sash: SASH } = WINDOW, PANE = SASH + 0.012;
/** Knoten mit schlichtem Namen: Danach greift der Clip. */
export const mover = (name: string, ...parts: Object3D[]): Group => { const g = new Group(); g.name = name; g.add(...parts); return g; };

/** Tropfen, von innen gesehen: unten rund, oben spitzer, vom dunklen Rand zur hellen Unterseite */
function bead(out: Foliage, [x, y, z]: V3, r: number, tall = 1): void {
  const n = r > 0.008 ? 8 : 6, ring = (k: number, lift: number) => Array.from({ length: n }, (_, i) => { const t = (2 * Math.PI * i) / n, s = Math.sin(t); return new Vector3(x, y + lift * r + s * r * k * (s > 0 ? tall : 1), z + Math.cos(t) * r * k * (s > 0 ? 1 - 0.25 * (tall - 1) : 1)); });
  const outer = ring(1, 0), inner = ring(0.62, -0.18);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, low = (1 - Math.sin((2 * Math.PI * (i + 0.5)) / n)) / 2; out.face([outer[i], outer[j], inner[j], inner[i]], mix(GROUND, SKY, low * 0.75), 0); }
  out.face(inner, mix(GROUND, SKY, 0.62), 0);
}
/** Perlen: viele kleine, wenige große, unten dichter */
function beads(kit: Kit): BufferGeometry {
  const random = kit.rng("perlen"), out = new Foliage(true);
  for (let i = 0; i < 620; i++) bead(out, [PANE, SILL + 0.06 + random() ** 1.25 * (SPRING - SILL), (random() * 2 - 1) * (R - 0.07)], 0.0035 + random() ** 4 * 0.0085, 1.1 + random() * 0.4);
  return out.done();
}
type Runner = { name: string; z: number; from: number; to: number; start: number; seconds: number };
const LOOP = 11;
const runners = (kit: Kit): Runner[] => {
  const random = kit.rng("laeufer");
  return Array.from({ length: 16 }, (_, i) => ({ name: `laeufer-${i}`, z: -R + 0.1 + ((i + 0.2 + random() * 0.6) / 16) * (2 * R - 0.2), from: 1.5 + random() * 1.3, to: SILL + 0.05, start: random() * 6, seconds: 2.6 + random() * 2.2 }));
};
/** Ein Läufer mit seiner nassen Spur: Sie ist dünn und nur wenig heller als der Hof. */
function runner(kit: Kit, { name, z, from }: Runner): Object3D {
  const out = new Foliage(true), w = 0.0022, long = 0.34;
  bead(out, [0, 0, 0], 0.0105, 1.9);
  out.face([new Vector3(0.001, 0.012, -w), new Vector3(0.001, long, -w * 0.3), new Vector3(0.001, long, w * 0.3), new Vector3(0.001, 0.012, w)], mix(STREAK, SKY, 0.35), 0);
  const g = mover(name, kit.mesh(out.done(), "bild", { castShadow: false }));
  g.position.set(PANE - 0.002, from, z);
  return g;
}
/** Drei Vorhänge aus Fäden, jeder mit eigener Zeit. Das Muster wiederholt sich nach `fall`, dann springt er unsichtbar zurück. */
const CURTAINS = [{ x: 0.62, fall: 3.4, seconds: 0.56, count: 34, wide: 0.0024 }, { x: 1.35, fall: 3.6, seconds: 0.63, count: 60, wide: 0.0034 }, { x: 2.7, fall: 3.8, seconds: 0.71, count: 90, wide: 0.005 }] as const;
function curtain(kit: Kit, k: number): Object3D {
  const { x, fall, count, wide } = CURTAINS[k], random = kit.rng(`faeden-${k}`), out = new Foliage(true), low = -0.35;
  for (let i = 0; i < count; i++) {
    const at = random() * fall, z = Math.min(2.4, -1.65 + random() * (2.9 + x * 0.4)), long = 0.2 + random() * 0.3, tone = mix(STREAK, SKY, random() * 0.5), lean = 0.03;
    for (const y of [low + at, low + at + fall]) out.face([new Vector3(x, y, z - wide), new Vector3(x, y, z + wide), new Vector3(x, y + long, z + wide * 0.4 + lean * long), new Vector3(x, y + long, z - wide * 0.4 + lean * long)], tone, 0);
  }
  return mover(`faeden-${k}`, kit.mesh(out.done(), "bild", { castShadow: false }));
}
export const rain = (kit: Kit): Object3D => kit.part("regen", kit.mesh(beads(kit), "bild", { castShadow: false }), ...runners(kit).map((r) => runner(kit, r)), ...CURTAINS.map((_, k) => curtain(kit, k)));

/** Ruckend hinab: Er hängt, löst sich, bleibt wieder hängen. */
function slide({ name, z, from, to, start, seconds }: Runner): [VectorKeyframeTrack, VectorKeyframeTrack] {
  const stops = [[0, 0], [0.16, 0.05], [0.3, 0.3], [0.48, 0.36], [0.62, 0.68], [0.76, 0.72], [1, 1]] as const, x = PANE - 0.002, gone = [0.001, 0.001, 0.001], end = start + seconds;
  const track = new VectorKeyframeTrack(`${name}.position`, [0, ...stops.map(([t]) => start + 0.4 + t * seconds), LOOP], [x, from, z, ...stops.flatMap(([, k]) => [x, from + (to - from) * k, z]), x, to, z]);
  return [track, new VectorKeyframeTrack(`${name}.scale`, [0, start + 0.01, start + 0.4, end + 0.4, end + 0.45, LOOP], [...gone, ...gone, 1, 1, 1, 1, 1, 1, ...gone, ...gone])];
}
export const rainClips = (kit: Kit): AnimationClip[] => [
  new AnimationClip("laeufer", LOOP, runners(kit).flatMap(slide)),
  ...CURTAINS.map(({ fall, seconds }, k) => new AnimationClip(`faeden-${k}`, seconds, [new VectorKeyframeTrack(`faeden-${k}.position`, [0, seconds], [0, 0, 0, 0, -fall, 0])])),
];

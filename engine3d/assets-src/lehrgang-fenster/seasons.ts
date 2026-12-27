// Was die Jahreszeiten ans Fenster des Lehrgangs bringen: Eisblumen in den Scheiben, fallende Blütenblätter, Glühwürmchen.
import { AnimationClip, Euler, type Object3D, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import { Foliage } from "../kit/tree.ts";
import type { Kit } from "../kit/types.ts";
import { WINDOW } from "../lehrgang-huelle/measures.ts";
import { mover } from "./rain.ts";

const { half: R, sill: SILL, bar: BAR, sash: SASH } = WINDOW, ICE = SASH + 0.014, far = { castShadow: false };
type Frond = { y: number; z: number; angle: number; long: number };

/** Ein Farn aus Eis: gebogener Stiel, an beiden Seiten Fiedern, die zur Spitze kürzer werden */
function frond(out: Foliage, random: () => number, { y, z, angle, long }: Frond): void {
  const n = Math.round(long / 0.0125), bend = (random() - 0.5) * 1.3;
  let a = angle, py = y, pz = z;
  const spike = (dir: number, reach: number, w: number, tone: number) => {
    const uy = Math.sin(dir), uz = Math.cos(dir), at = (l: number, s: number) => new Vector3(ICE, py + uy * l - uz * s, pz + uz * l + uy * s);
    out.face([at(0, w), at(0, -w), at(reach, 0)], [168 + tone * 74, 188 + tone * 60, 226 + tone * 28], 0);
  };
  for (let i = 0; i < n; i++) {
    const t = i / n, reach = long * 0.36 * (1 - t) ** 0.8 * Math.min(1, 0.35 + t * 5) * (0.75 + random() * 0.5);
    spike(a, 0.02, 0.0016, 0.9);
    for (const s of [-1, 1]) spike(a + s * (0.95 + random() * 0.15), reach, 0.0034, random());
    a += bend / n; py += Math.sin(a) * 0.0125; pz += Math.cos(a) * 0.0125;
  }
}
/** Sie wachsen aus den unteren Ecken der Flügel und vom Querholz auf, die Mitte bleibt frei. */
export function frost(kit: Kit): Object3D {
  const random = kit.rng("eisblumen"), out = new Foliage(true), corners = [[SILL + 0.05, 8, 1], [BAR + 0.03, 6, 0.7]].flatMap(([y, n, size]) => [-1, 1].flatMap((s) => [[R - 0.05, -1], [0.036, 1]].map(([edge, inward]) => ({ y, n, size, s, edge, inward }))));
  for (const { y, n, size, s, edge, inward } of corners) for (let i = 0; i < n; i++) {
    const along = random() ** 1.6 * 0.3, up = random() < 0.4, lean = up ? 0.2 : 0.75;
    frond(out, random, { y: y + (up ? along * 0.7 : 0), z: s * (edge + inward * (up ? 0 : along)), angle: Math.PI / 2 - s * inward * lean * (0.4 + random()), long: size * (0.14 + 0.2 * random()) * (1 - along) });
  }
  return kit.mesh(out.done(), "bild", far);
}

const BLOOM = 14, PETALS = 14, FLIES = 24;
const all = <T>(n: number, one: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => one(i));
/** Blütenblätter treiben mit dem Wind von rechts oben am Fenster vorbei */
export const petals = (kit: Kit): Object3D => kit.part("bluetenfall", ...all(PETALS, (i) => {
  const out = new Foliage(), random = kit.rng(`bluetenblatt-${i}`);
  out.leaf([0, 0, 0], 0.036, random, [250, 226 + random() * 16, 238], 0);
  return mover(`blatt-${i}`, kit.mesh(out.done(), "bild", far));
}));
function drift(kit: Kit, i: number): (VectorKeyframeTrack | QuaternionKeyframeTrack)[] {
  const random = kit.rng(`trudeln-${i}`), start = 0.01 + (i / PETALS) * 7, seconds = 5 + random() * 1.5, from = new Vector3(0.5 + random() * 1.5, 3.1 + random() * 0.4, 0.2 + random() * 1.5), times = [0], at = [...from], turn = [0, 0, 0, 1], n = 12;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    times.push(start + 0.02 + t * seconds);
    at.push(from.x + 0.12 * Math.sin(t * 9 + i), from.y - 3.6 * t + 0.07 * Math.sin(t * 14), from.z - 1.7 * t + 0.2 * Math.sin(t * 7 + i));
    turn.push(...new Quaternion().setFromEuler(new Euler(t * 7 + i, t * 5, Math.sin(t * 9))).toArray());
  }
  const gone = [0.001, 0.001, 0.001], end = start + 0.02 + seconds;
  return [new VectorKeyframeTrack(`blatt-${i}.position`, [...times, BLOOM], [...at, ...at.slice(-3)]), new QuaternionKeyframeTrack(`blatt-${i}.quaternion`, times, turn), new VectorKeyframeTrack(`blatt-${i}.scale`, [0, start, start + 0.02, end, end + 0.02, BLOOM], [...gone, ...gone, 1, 1, 1, 1, 1, 1, ...gone, ...gone])];
}

/** Glühwürmchen im Hof: Punkte, die aufglimmen, ein Stück weiter wandern und verlöschen */
export const fireflies = (kit: Kit): Object3D => kit.part("gluehwuermchen", ...all(FLIES, (i) => {
  const out = new Foliage(true), r = 0.016 + 0.01 * kit.rng(`wurm-${i}`)();
  out.face(all(10, (k) => new Vector3(0, Math.sin((k * Math.PI) / 5) * r, Math.cos((k * Math.PI) / 5) * r)), [255, 250, 176], 0);
  return mover(`wurm-${i}`, kit.mesh(out.done(), "bild", far));
}));
function wander(kit: Kit, i: number): VectorKeyframeTrack[] {
  const random = kit.rng(`wandern-${i}`), x = 0.5 + random() * 2, z = -0.95 + random() * (1.9 + x * 0.3), y = 0.8 + random() ** 1.3 * 1.7, laps = 1 + (i % 2), n = 24, times = all(n + 1, (k) => (k / n) * BLOOM), own = random() * 6.28;
  const path = times.flatMap((t) => { const a = (t / BLOOM) * 2 * Math.PI * laps + own; return [x + 0.15 * Math.sin(a), y + 0.12 * Math.sin(2 * a + own), z + 0.3 * Math.cos(a)]; });
  const glow = times.flatMap((t) => { const a = Math.max(0.02, Math.sin((t / BLOOM) * 2 * Math.PI * (2 + (i % 3)) + own)) ** 0.7; return [a, a, a]; });
  return [new VectorKeyframeTrack(`wurm-${i}.position`, times, path), new VectorKeyframeTrack(`wurm-${i}.scale`, times, glow)];
}
export const seasonClips = (kit: Kit): AnimationClip[] => [
  new AnimationClip("bluetenfall", BLOOM, all(PETALS, (i) => drift(kit, i)).flat()), new AnimationClip("gluehwuermchen", BLOOM, all(FLIES, (i) => wander(kit, i)).flat()),
];

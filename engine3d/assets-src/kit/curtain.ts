// Vorhang, der sich bewegt: die Bahn aus drape.ts mit Gelenken je Falte und ein Clip zum Öffnen. Die Bewegung folgt der
// geschlossenen Lösung der hängenden Kette (Petit und Rouchon 2001): Kennt man den Weg des Saums, ist jeder Punkt darüber
// ein Zeitmittel davon, mit einem Fenster, das nach oben breiter wird. Oben zieht es an, der Saum kommt nach und kommt vor
// den Ringen an. Das gilt vorwärts wie rückwärts, und weil ein Mittel die Reihenfolge erhält, durchdringt sich keine Falte.
import { AnimationClip, Bone, Euler, Group, Matrix4, Quaternion, QuaternionKeyframeTrack, Skeleton, SkinnedMesh, Vector3, VectorKeyframeTrack, type BufferAttribute, type BufferGeometry, type KeyframeTrack } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { buildDrape, gathered, layout, smooth, waist, type DrapeSpec, type Layout } from "./drape.ts";
import { writeSkin, type Weights } from "./rig.ts";
import { merge } from "./solid.ts";
import type { Kit, KitExtension } from "./types.ts";

export type CurtainSpec = Omit<DrapeSpec, "open"> & {
  /** Anfang der Gelenknamen, je Bahn verschieden, z. B. `vorhang-links`. */ name: string;
  /** Beginnt so viel später (Sekunden), damit zwei Hälften nicht im Gleichschritt laufen. */ delay?: number;
};
export type CurtainMotion = {
  /** Um wie viel der Saum den Ringen nachläuft, in Sekunden. Mehr wirkt schwerer. */ lag?: number;
  /** Ausschlag beim Nachschwingen in Metern. */ swing?: number;
  /** Zeit zum Ausschwingen nach dem letzten Ring. */ settle?: number;
};
type Motion = Required<CurtainMotion> & { seconds: number };
type Node = { name: string; n: number; y: number; ring: boolean };
type Place = { x: number; y: number; z: number };

/** Gelenke: oben eins je Ring, darunter drei Reihen mit rund halb so vielen, an der losen Kante dichter. */
function nodes(l: Layout, name: string): Node[][] {
  const wide = Array.from({ length: l.folds }, (_, n) => n), few: number[] = [];
  for (let n = l.last, step = 1; n > 1; n -= step) { few.unshift(n); step = Math.min(3, step + (few.length % 2 ? 1 : 0)); }
  few.unshift(0);
  const mid = l.tie?.y ?? l.floor + l.height * 0.45, heights = [l.rail, (l.rail + mid) / 2, mid, l.floor];
  return heights.map((y, row) => (row ? few : wide).map((n) => ({ name: `${name}_${row}_${n}`, n, y, ring: !row })));
}

/** Wo eine Stelle der Bahn zur Zeit `t` steht. */
function motion(l: Layout, m: Motion, delay: number) {
  const travel = m.seconds - 2 * m.lag - m.settle - delay;
  if (travel < 0.3) throw new Error("Clip zu kurz: weniger lag oder settle, oder mehr seconds");
  const ease = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * t * (10 - 15 * t + 6 * t * t); };
  const open = (t: number) => ease((t - delay - m.lag) / travel), window = Array.from({ length: 16 }, (_, k) => Math.sin(((k + 0.5) / 16 - 0.5) * Math.PI));
  const end = delay + 2 * m.lag + travel, begin = end - 0.42, high = (y: number) => Math.min(1, Math.max(0, (y - l.floor) / (l.rail - l.floor)));
  const raw = (n: number, y: number, t: number) => { const wide = m.lag * Math.sqrt(high(y)); let sum = 0; for (const s of window) sum += gathered(l, n, open(t + wide * s)); return sum / window.length; };
  // Nachschwingen: erst nach außen, dann zurück, am Ende in Ruhe.
  const swing = (t: number) => { const u = (t - begin) / (m.seconds - begin); return u <= 0 || u >= 1 ? 0 : -m.swing * Math.sin(u * Math.PI * 2.5) * smooth(u * 5) * (1 - u) ** 1.6 * 1.7; };
  const reach = l.last * l.packed + 2 * l.edge, x = (n: number, y: number, t: number) => {
    const tied = l.tie ? smooth((open(t - 0.12) - 0.55) / 0.45) : 0, own = raw(n, y, t), pinch = tied ? 1 - tied * (1 - waist(l, y, reach)) : 1;
    return own * pinch + swing(t) * (1 - high(y)) ** 1.2 * (0.15 + (0.85 * n) / l.last);
  };
  const fastest = (l.pitch - l.packed) * l.last * (1.9 / travel);
  return (n: number, y: number, t: number): Place => {
    const h = high(y), lean = (x(n, l.rail, t) - x(n, y, t)) / Math.max(0.2, l.rail - y), speed = (x(n, y, t + 0.02) - x(n, y, t - 0.02)) / 0.04 / fastest;
    // Fahrtwind bauscht die Bahn nach vorn, Schräglage hebt den Saum ein wenig.
    return { x: l.fixed + l.side * x(n, y, t), y: y + 0.4 * (l.rail - y) * (lean * lean) / 2, z: l.middle + 0.05 * speed * speed * Math.sin(Math.PI * Math.min(1, h * 1.15 + 0.05)) };
  };
}

const DEFAULTS = { lag: 0.34, swing: 0.07, settle: 0.22 };
const lay = (spec: CurtainSpec): Layout => layout({ ...spec, open: 0 });
/** Bindelage: Falten gleichmäßig auf halbem Weg. So liegen Normalen und Verdeckung zwischen zu und offen. */
const bound = (l: Layout) => { const step = (l.pitch * 1.4 + l.packed) / 2.4; return (n: number) => l.edge + n * step; };
/** Drehpunkt oben ist die Schiene, sonst die Mitte der Falten. */
const depthOf = (l: Layout, node: Node, z: number) => (node.ring ? z - l.middle + (l.z ?? 0) : z);

/** Vorhangbahn mit Skelett. Ruhelage ist geschlossen. */
function buildCurtain(kit: Kit, spec: CurtainSpec): Group {
  const l = lay(spec), at = bound(l), rows = nodes(l, spec.name), all = rows.flat(), names = [spec.name, ...all.map((n) => n.name)];
  const { parts, rings, ringMaterial } = buildDrape({ ...l, tie: undefined }, at), group = new Group(), root = new Bone();
  root.name = spec.name;
  const bones = all.map((node) => { const b = new Bone(); b.name = node.name; b.position.set(l.fixed + l.side * at(node.n) , node.y, depthOf(l, node, l.middle)); root.add(b); return b; });
  group.add(root); root.updateMatrixWorld(true);
  const skeleton = new Skeleton([root, ...bones], [new Matrix4(), ...bones.map((b) => b.matrixWorld.clone().invert())]);
  all.forEach((node, i) => bones[i].position.setX(l.fixed + l.side * gathered(l, node.n, 0)));

  /** Zwei Spalten mal zwei Reihen. Quer gleichmäßig (Falten rücken wie sie sollen), senkrecht weich: Mit der Neigung der Gelenke wird die Bahn dadurch rund. */
  const span = (list: readonly number[], v: number): [number, number, number] => { let i = 0; while (i < list.length - 2 && v > list[i + 1]) i++; return [i, i + 1, Math.min(1, Math.max(0, (v - list[i]) / (list[i + 1] - list[i])))]; };
  const heights = rows.map((r) => -r[0].y), columns = rows.map((r) => r.map((node) => at(node.n)));
  const weigh = (p: Vector3): Weights => {
    const [a, b, f] = span(heights, -p.y), down = smooth(f), across = l.side * (p.x - l.fixed), row: Weights = {};
    for (const [r, w] of [[a, 1 - down], [b, down]] as const) { const [i, k, g] = span(columns[r], across); row[rows[r][i].name] = w * (1 - g); row[rows[r][k].name] = w * g; }
    return row;
  };
  const skinned = (g: BufferGeometry, own: (p: Vector3) => Weights) => { const position = g.attributes.position as BufferAttribute; return writeSkin(g, Array.from({ length: position.count }, (_, i) => own(new Vector3().fromBufferAttribute(position, i))), names); };
  const sets = new Map<MaterialName, BufferGeometry[]>(), add = (m: MaterialName, g: BufferGeometry) => sets.set(m, [...(sets.get(m) ?? []), g]);
  for (const [g, m] of parts) add(m, skinned(g, weigh));
  rings.forEach((g, n) => add(ringMaterial, skinned(g, () => ({ [rows[0][n].name]: 1 }))));
  for (const [material, list] of sets) {
    const plain = kit.mesh(merge(list), material), mesh = new SkinnedMesh(plain.geometry, plain.material);
    mesh.bind(skeleton, new Matrix4());
    group.add(mesh);
  }
  return group;
}

/** Clip zum Öffnen für eine oder mehrere Bahnen. Rückwärts gespielt schließt er. */
export function curtainClip(name: string, seconds: number, specs: readonly CurtainSpec[], options: CurtainMotion = {}): AnimationClip {
  const m: Motion = { ...DEFAULTS, ...options, seconds }, count = Math.round(seconds * 30) + 1, times = Array.from({ length: count }, (_, i) => (i / (count - 1)) * seconds), tracks: KeyframeTrack[] = [], round = (v: number) => Math.round(v * 1e5) / 1e5;
  for (const spec of specs) {
    const l = lay(spec), place = motion(l, m, spec.delay ?? 0), q = new Quaternion(), e = new Euler();
    for (const node of nodes(l, spec.name).flat()) {
      const move: number[] = [], turn: number[] = [];
      for (const t of times) {
        const p = place(node.n, node.y, t), step = 0.06, up = place(node.n, Math.min(l.rail, node.y + step), t), low = place(node.n, Math.max(l.floor, node.y - step), t), rise = Math.min(l.rail, node.y + step) - Math.max(l.floor, node.y - step);
        move.push(round(p.x), round(p.y), round(depthOf(l, node, p.z)));
        q.setFromEuler(e.set(Math.atan((up.z - low.z) / rise), 0, -Math.atan((up.x - low.x) / rise)));
        turn.push(...q.toArray().map(round));
      }
      tracks.push(new VectorKeyframeTrack(`${node.name}.position`, times, move), new QuaternionKeyframeTrack(`${node.name}.quaternion`, times, turn));
    }
  }
  return new AnimationClip(name, seconds, tracks).optimize();
}

declare module "./types.ts" {
  interface KitExtensions {
    /** Vorhangbahn mit einem Gelenk je Falte, Ruhelage zu. Dieselben Angaben wie `drape`, dazu `name`. */
    curtain(spec: CurtainSpec): Group;
    curtainClip: typeof curtainClip;
  }
}
export const extend: KitExtension = (kit) => ({ curtain: (spec) => buildCurtain(kit, spec), curtainClip });

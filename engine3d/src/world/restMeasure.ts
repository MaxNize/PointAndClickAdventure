// Maße einer Figur, die das Sitzen braucht, aus ihrem Netz gelesen: wie dick Schenkel und Becken sind, wo Ärmel und Hand enden
// und ob eine Hand etwas trägt. Je Netz einmal gerechnet, danach aus dem Speicher. Reine Rechnung ohne Browser.
import { Matrix4, Vector3, type BufferGeometry, type Object3D, type SkinnedMesh } from "three";

/** Punkt des Netzes im Bezug des Gelenks, an dem er vor allem hängt */
type Skin = { bone: string; at: Vector3 };
export type RestMeasures = {
  /** Halbe Dicke des Oberschenkels in der Entfernung `s` von der Hüfte: nach unten, nach oben, zur Seite */
  thigh(s: number): { under: number; over: number; side: number };
  /** So tief reicht das Becken unter die Schenkelgelenke, wenn es aufrecht steht */ pelvis: number;
  /** Halbe Dicke am Knie */ knee: number;
  /** Ärmel, Hand und Finger, ausgedünnt */ arm: Record<"l" | "r", readonly Skin[]>;
  /** So weit steht der Stoff an diesem Kettenglied über dessen Achse nach `outward` hinaus */ thick(bone: string, outward: Vector3, rest: Vector3): number;
  /** An dieser Hand hängt eine Requisite */ holds: Record<"l" | "r", boolean>;
};

type Raw = { bone: string; at: Vector3; cloth: boolean }[];
const cache = new WeakMap<BufferGeometry, Raw>();
const WANTED = /^(hips|thigh_[lr]|forearm_[lr]|hand_[lr]|prop_[lr]|(thumb|index|middle|ring|pinky)_[lr]_\d)$/;

/** Führendes Gelenk eines Punkts, sein Gewicht und der Anteil des Stoffs */
function leader({ geometry }: SkinnedMesh, i: number, names: readonly string[], chains: RegExp): { best: number; most: number; cloth: number } {
  const { skinIndex, skinWeight } = geometry.attributes, out = { best: -1, most: 0, cloth: 0 };
  for (let k = 0; k < 4; k++) { const j = skinIndex.getComponent(i, k), w = skinWeight.getComponent(i, k); if (w > out.most) { out.most = w; out.best = j; } if (w && chains.test(names[j]!)) out.cloth += w; }
  return out;
}

/** Jeder Punkt mit dem Gelenk, das ihn überwiegend führt. `cloth`: Eine Schwungkette führt mit, er gehört zum Stoff */
function read(mesh: SkinnedMesh, chains: RegExp): Raw {
  const known = cache.get(mesh.geometry);
  if (known) return known;
  const { position } = mesh.geometry.attributes, names = mesh.skeleton.bones.map((b) => b.name), out: Raw = [], v = new Vector3(), m = new Matrix4();
  for (let i = 0; i < position.count; i++) {
    const { best, most, cloth } = leader(mesh, i, names, chains);
    if (best < 0 || (!chains.test(names[best]!) && (most < 0.5 || !WANTED.test(names[best]!)))) continue;
    out.push({ bone: names[best]!, at: v.fromBufferAttribute(position, i).applyMatrix4(m.multiplyMatrices(mesh.skeleton.boneInverses[best]!, mesh.bindMatrix)).clone(), cloth: cloth > 0.02 });
  }
  cache.set(mesh.geometry, out);
  return out;
}

/** Punkte nach ihrem Gelenk sortiert: So rechnet, wer sie jedes Bild braucht, je Gelenk nur einmal */
export function byBone(list: readonly Skin[], bone: (name: string) => Object3D): { bone: Object3D; points: Vector3[] }[] {
  const all = new Map<string, Vector3[]>();
  for (const { bone: name, at } of list) { const points = all.get(name); if (points) points.push(at); else all.set(name, [at]); }
  return [...all].map(([name, points]) => ({ bone: bone(name), points }));
}

const BIN = 0.04, CHAIN = /^(?!(thumb|index|middle|ring|pinky)_).+_\d+_\d+$/;
export function measureForRest(root: Object3D, bone: (name: string) => Object3D): RestMeasures {
  const points: Raw = [], joint = bone("thigh_l").position.y;
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) points.push(...read(o as SkinnedMesh, CHAIN)); });
  const bins = new Map<number, { under: number; over: number; side: number }>();
  let pelvis = 0;
  const arm = { l: [] as Skin[], r: [] as Skin[] }, holds = { l: false, r: false };
  const sewn = new Map<string, Vector3[]>();
  const leg = (name: string, at: Vector3) => {
    const key = Math.max(0, Math.round(-at.y / BIN)), b = bins.get(key) ?? { under: 0, over: 0, side: 0 };
    b.under = Math.max(b.under, -at.z); b.over = Math.max(b.over, at.z); b.side = Math.max(b.side, name === "thigh_l" ? -at.x : at.x);
    bins.set(key, b);
  };
  for (const { bone: name, at, cloth } of points) {
    if (CHAIN.test(name)) { const list = sewn.get(name); if (list) list.push(at); else sewn.set(name, [at]); }
    else if (name.startsWith("prop_")) holds[name.at(-1) as "l" | "r"] = true;
    else if (/^(hips|thigh_)/.test(name)) { if (cloth) continue; if (name === "hips") pelvis = Math.max(pelvis, joint - at.y); else leg(name, at); }
    else arm[name.split("_")[1] as "l" | "r"].push({ bone: name, at });
  }
  const last = Math.max(0, ...bins.keys()), fallback = { under: 0.05, over: 0.05, side: 0.05 };
  // Der tiefste Punkt entscheidet je Glied, wo die Platte drückt: Je Gelenk und 2 cm Länge genügt der äußerste in acht Richtungen
  const thin = (list: Skin[]): Skin[] => {
    const best = new Map<string, { d: number; p: Skin }>();
    for (const p of list) for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, d = p.at.x * Math.cos(a) + p.at.z * Math.sin(a), key = `${p.bone}/${Math.round(p.at.y / 0.02)}/${k}`; if (d > (best.get(key)?.d ?? -Infinity)) best.set(key, { d, p }); }
    return [...new Set([...best.values()].map((b) => b.p))];
  };
  const thigh = (s: number) => bins.get(Math.min(last, Math.max(0, Math.round(s / BIN)))) ?? fallback;
  const thick = (name: string, outward: Vector3, rest: Vector3) => (sewn.get(name) ?? []).reduce((most, at) => Math.max(most, at.dot(outward) - rest.dot(outward) * Math.min(1, Math.max(0, at.dot(rest) / rest.lengthSq()))), 0);
  return { thick, thigh, pelvis, knee: thigh(bone("shin_l").position.length()).over, arm: { l: thin(arm.l), r: thin(arm.r) }, holds };
}

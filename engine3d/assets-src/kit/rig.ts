// Skelett einer Figur (docs/figuren-bauen.md). Gebaut und gedacht wird in der Ruhehaltung: Arme hängen, alle Gelenke stehen
// ungedreht. Gebunden wird das Netz mit abgespreizten Armen, sonst fiele die Schulter bei erhobenem Arm zusammen.
import type { BufferAttribute, BufferGeometry, Object3D } from "three";
import { Bone, Euler, Float32BufferAttribute, Group, Matrix4, Quaternion, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3 } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { cloth, strand, type Cloth } from "./cloth.ts";
import { merge, type V3 } from "./solid.ts";
import type { Kit, KitExtension } from "./types.ts";

export type Side = "l" | "r";
export type Weights = Record<string, number>;
/** Knochen, Gliedmaße (`arm_l`, `leg_r`, `spine`), feste Gewichte oder eine Funktion der Ruhelage. */
export type Skin = string | Weights | ((p: Vector3) => Weights | string);
export type Joint = { at: V3; parent?: string; /** Halbe Breite des Übergangs zum Elternknochen in Metern. */ soft?: number };
export type RigDef = {
  joints: Record<string, Joint>;
  /** Gliedmaßen: Knochen von innen nach außen. Entlang der Reihe gehen die Gewichte weich über. */
  limbs?: Record<string, readonly string[]>;
  /** Drehung beim Binden in Grad je Gelenk, wirkt auf alles, was daran hängt. */
  bind?: Record<string, V3>;
};
export type SkinnedPart = [geometry: BufferGeometry, material: MaterialName, options?: { glow?: number }];

export type Rig = {
  readonly bones: readonly string[];
  /** Ruhelage eines Gelenks. */
  at(bone: string): V3;
  parentOf(bone: string): string | undefined;
  /** Hängt eine Kette an, z. B. `chain("scarf_0", "chest", punkte)` → Gelenke `scarf_0_0`, `scarf_0_1`, … Der letzte Punkt ist die Spitze. */
  chain(name: string, parent: string, points: readonly V3[], soft?: number): string[];
  /** Bewegt eine Lage aus der Ruhehaltung in die Bindehaltung eines Knochens. */
  toBind(bone: string): Matrix4;
  weigh(skin: Skin, p: Vector3, space?: "rest" | "bind"): Weights;
  /** Gibt einer fertigen Form Gewichte, auch je Punkt. Sie ist in der Ruhehaltung gebaut und wird dort genau so stehen. */
  attach(geometry: BufferGeometry, skin: Skin | readonly Weights[]): BufferGeometry;
  /** Stoffbahn mit ihren eigenen Gewichten: Außenseite und Innenseite. */
  sew(cloth: Cloth): [outer: BufferGeometry, inner: BufferGeometry];
  /** Marker oder andere Knoten an ein Gelenk, Lage in Weltmaßen der Ruhehaltung. */
  hang(bone: string, ...objects: Object3D[]): void;
  /** Fertige Figur: Skelett und je Material ein Netz. */
  build(parts: readonly SkinnedPart[]): Group;
  /** Neue Knochen in Ruhe, für Clips. */
  skeleton(): Map<string, Bone>;
};

const RAD = Math.PI / 180, MAX_BONES = 60;
const step = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

/** Höchstens vier Gewichte je Punkt, Summe 1. Der Rest fällt nach Größe weg. */
export function writeSkin(g: BufferGeometry, rows: readonly Weights[], names: readonly string[]): BufferGeometry {
  const index = new Uint16Array(rows.length * 4), weight = new Float32Array(rows.length * 4), ids = new Map(names.map((n, i) => [n, i]));
  rows.forEach((row, i) => {
    const top = Object.entries(row).filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4), sum = top.reduce((s, [, w]) => s + w, 0);
    if (!top.length) throw new Error("Punkt ohne Gewicht");
    top.forEach(([name, w], k) => {
      const id = ids.get(name);
      if (id === undefined) throw new Error(`Kein Gelenk „${name}“`);
      index[i * 4 + k] = id; weight[i * 4 + k] = w / sum;
    });
  });
  g.setAttribute("skinIndex", new Uint16BufferAttribute(index, 4));
  g.setAttribute("skinWeight", new Float32BufferAttribute(weight, 4));
  return g;
}

export function createRig(def: RigDef): Rig {
  const joints = new Map(Object.entries(def.joints)), limbs = def.limbs ?? {}, hung: [string, Object3D[]][] = [];
  const joint = (name: string): Joint => { const j = joints.get(name); if (!j) throw new Error(`Kein Gelenk „${name}“. Es gibt: ${[...joints.keys()].join(", ")}`); return j; };
  for (const [name, j] of joints) if (j.parent !== undefined) joint(j.parent); else if (name !== "root") throw new Error(`Gelenk ${name} hängt an nichts`);

  const binds = new Map<string, Matrix4>();
  /** Lage des Gelenks in der Bindehaltung. */
  const bindOf = (name: string): Matrix4 => {
    let m = binds.get(name);
    if (m) return m;
    const j = joint(name), parent = j.parent === undefined ? null : joint(j.parent), turn = (def.bind?.[name] ?? [0, 0, 0]).map((v) => v * RAD) as [number, number, number];
    m = new Matrix4().compose(new Vector3(...j.at).sub(new Vector3(...(parent?.at ?? [0, 0, 0]))), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1));
    if (parent) m.premultiply(bindOf(j.parent!));
    binds.set(name, m);
    return m;
  };
  const toBind = (name: string) => bindOf(name).clone().multiply(new Matrix4().makeTranslation(...(joint(name).at.map((v) => -v) as [number, number, number])));

  const backs = new Map<string, Matrix4>();
  const back = (name: string) => { let m = backs.get(name); if (!m) backs.set(name, (m = toBind(name).invert())); return m; };

  type Plane = { bone: string; at: Vector3; normal: Vector3; soft: number };
  const planes = new Map<string, Plane[]>();
  /** Je Gelenk der Reihe eine Ebene quer zur Winkelhalbierenden: davor zählt der eine Knochen, dahinter der andere. */
  const planesOf = (limb: string, space: "rest" | "bind"): Plane[] => {
    const key = `${limb}/${space}`, known = planes.get(key);
    if (known) return known;
    const names = limbs[limb], at = names.map((n) => (space === "rest" ? new Vector3(...joint(n).at) : new Vector3().setFromMatrixPosition(bindOf(n))));
    const list = names.map((bone, i): Plane => {
      const into = i ? at[i].clone().sub(at[i - 1]) : at[1].clone().sub(at[0]), out = i < at.length - 1 ? at[i + 1].clone().sub(at[i]) : into.clone();
      return { bone, at: at[i], normal: into.normalize().add(out.normalize()).normalize(), soft: joint(bone).soft ?? 0.03 };
    });
    planes.set(key, list);
    return list;
  };
  const weigh = (skin: Skin, p: Vector3, space: "rest" | "bind" = "rest"): Weights => {
    if (typeof skin === "function") return weigh(skin(p), p, space);
    if (typeof skin !== "string") return skin;
    if (!limbs[skin]) return { [skin]: 1 };
    const row: Weights = {};
    let rest = 1;
    const list = planesOf(skin, space);
    for (let i = list.length - 1; i > 0 && rest > 1e-4; i--) {
      const { bone, at, normal, soft } = list[i], t = step(((p.x - at.x) * normal.x + (p.y - at.y) * normal.y + (p.z - at.z) * normal.z) / (2 * soft) + 0.5);
      row[bone] = rest * t;
      rest *= 1 - t;
    }
    row[list[0].bone] = rest;
    return row;
  };

  const skeleton = () => {
    const bones = new Map<string, Bone>();
    for (const [name, j] of joints) {
      const bone = new Bone();
      bone.name = name;
      bone.position.set(...j.at);
      if (j.parent !== undefined) { bone.position.sub(new Vector3(...joint(j.parent).at)); bones.get(j.parent)!.add(bone); }
      bones.set(name, bone);
    }
    return bones;
  };

  const rig: Rig = {
    get bones() { return [...joints.keys()]; },
    at: (name) => joint(name).at, parentOf: (name) => joint(name).parent, toBind, weigh, skeleton,
    chain(name, parent, points, soft = 0.04) {
      if (points.length < 2) throw new Error(`Kette ${name} braucht mindestens zwei Punkte`);
      let last = parent;
      const names = points.slice(0, -1).map((at, k) => { const id = `${name}_${k}`; joints.set(id, { at, parent: last, soft }); return (last = id); });
      tips.set(names[names.length - 1], points[points.length - 1]);
      limbs[name] = [parent, ...names];
      return names;
    },
    attach(geometry, skin) {
      const g = geometry.clone(), position = g.attributes.position as BufferAttribute, normal = g.attributes.normal as BufferAttribute, p = new Vector3(), n = new Vector3(), rows: Weights[] = [], names = rig.bones;
      g.userData = { ...geometry.userData };
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        const row = Array.isArray(skin) ? (skin as readonly Weights[])[i] : weigh(skin as Skin, p), total = Object.values(row).reduce((s, w) => s + w, 0), m = new Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        // Mischung der Rückwege aus der Bindehaltung umkehren: Dann steht der Punkt in Ruhe genau da, wo er gebaut wurde.
        for (const [bone, w] of Object.entries(row)) back(bone).elements.forEach((v, k) => { m.elements[k] += (v * w) / total; });
        m.invert();
        rows.push(row);
        p.applyMatrix4(m); position.setXYZ(i, p.x, p.y, p.z);
        n.fromBufferAttribute(normal, i).transformDirection(m); normal.setXYZ(i, n.x, n.y, n.z);
      }
      return writeSkin(g, rows, names);
    },
    sew: (c) => [rig.attach(c.outer, c.rows.outer), rig.attach(c.inner, c.rows.inner)],
    hang(bone, ...objects) { joint(bone); hung.push([bone, objects]); },
    build(parts) {
      const names = rig.bones, bones = skeleton(), group = new Group();
      if (names.length > MAX_BONES) throw new Error(`${names.length} Gelenke, erlaubt sind ${MAX_BONES}`);
      for (const [name, tip] of tips) { const bone = bones.get(name)!; bone.userData.tip = tip.map((v, i) => Math.round((v - joint(name).at[i]) * 1e5) / 1e5); }
      const root = bones.get("root")!;
      group.add(root);
      root.updateMatrixWorld(true);
      for (const [bone, objects] of hung) for (const o of objects) { o.position.sub(new Vector3(...joint(bone).at)); bones.get(bone)!.add(o); }
      const skin = new Skeleton([...bones.values()], names.map((n) => bindOf(n).clone().invert())), sets = new Map<string, SkinnedPart[]>();
      for (const part of parts) { const key = `${part[1]}|${part[2]?.glow ?? ""}`; sets.set(key, [...(sets.get(key) ?? []), part]); }
      for (const set of sets.values()) {
        const [, material, options] = set[0], geometry = merge(set.map((p) => { if (!p[0].attributes.skinIndex) throw new Error("Teil ohne Gewichte: erst rig.attach"); return p[0]; }));
        const plain = kitMesh(geometry, material), mesh = new SkinnedMesh(plain.geometry, plain.material);
        if (options?.glow !== undefined) mesh.userData.glow = options.glow;
        mesh.bind(skin, new Matrix4());
        group.add(mesh);
      }
      return group;
    },
  };
  const tips = new Map<string, V3>();
  return rig;
}
let kitMesh: Kit["mesh"];

export type Measures = {
  /** Höhen über dem Boden. */
  hips: number; knee: number; ankle: number; spine: number; chest: number; neck: number; head: number; jaw: V3;
  /** Halbe Breiten: Bein, Schlüsselbein, Schulter. */
  leg: number; collar: number; shoulder: number; shoulderHeight: number;
  /** Strecken vom Schultergelenk abwärts bis Ellbogen und Handgelenk. */
  elbow: number; wrist: number;
  /** Arme in Ruhe: Winkel nach außen und Beugung nach vorn in Grad. */
  spread?: number; bend?: number;
  /** Zehengelenk vor dem Knöchel und Höhe. */
  toe: number; toeHeight: number;
  /** Schulter vor oder hinter der Mitte. */
  shoulderZ?: number;
};

/** Alle Pflichtgelenke des Vertrags aus den Maßen. `_l` liegt bei −X. */
export function humanoid(m: Measures, extra: Record<string, Joint> = {}): RigDef {
  const joints: Record<string, Joint> = {
    root: { at: [0, 0, 0] }, hips: { at: [0, m.hips + 0.02, 0], parent: "root" }, spine: { at: [0, m.spine, 0], parent: "hips", soft: 0.05 }, chest: { at: [0, m.chest, 0], parent: "spine", soft: 0.06 },
    neck: { at: [0, m.neck, 0], parent: "chest", soft: 0.02 }, head: { at: [0, m.head, 0], parent: "neck", soft: 0.015 }, jaw: { at: m.jaw, parent: "head", soft: 0.012 },
  };
  const spread = (m.spread ?? 4) * RAD, bend = (m.bend ?? 8) * RAD, z = m.shoulderZ ?? 0;
  for (const [s, x] of [["l", -1], ["r", 1]] as const) {
    const top: V3 = [x * m.shoulder, m.shoulderHeight, z], elbow: V3 = [top[0] + x * Math.sin(spread) * m.elbow, top[1] - Math.cos(spread) * m.elbow, z], fore = m.wrist - m.elbow;
    const wrist: V3 = [elbow[0] + x * Math.sin(spread * 0.6) * fore, elbow[1] - Math.cos(bend) * fore, z + Math.sin(bend) * fore];
    Object.assign(joints, {
      [`shoulder_${s}`]: { at: [x * m.collar, m.shoulderHeight - 0.01, z], parent: "chest", soft: 0.04 }, [`upperarm_${s}`]: { at: top, parent: `shoulder_${s}`, soft: 0.05 },
      [`forearm_${s}`]: { at: elbow, parent: `upperarm_${s}`, soft: 0.035 }, [`hand_${s}`]: { at: wrist, parent: `forearm_${s}`, soft: 0.018 },
      [`thigh_${s}`]: { at: [x * m.leg, m.hips, 0], parent: "hips", soft: 0.05 }, [`shin_${s}`]: { at: [x * m.leg, m.knee, 0.004], parent: `thigh_${s}`, soft: 0.035 },
      [`foot_${s}`]: { at: [x * m.leg, m.ankle, 0], parent: `shin_${s}`, soft: 0.018 }, [`toe_${s}`]: { at: [x * m.leg, m.toeHeight, m.toe], parent: `foot_${s}`, soft: 0.012 },
    });
  }
  const limbs: Record<string, readonly string[]> = { spine: ["hips", "spine", "chest", "neck", "head"] }, bind: Record<string, V3> = {};
  for (const [s, x] of [["l", -1], ["r", 1]] as const) {
    limbs[`arm_${s}`] = ["chest", `shoulder_${s}`, `upperarm_${s}`, `forearm_${s}`, `hand_${s}`];
    limbs[`leg_${s}`] = ["hips", `thigh_${s}`, `shin_${s}`, `foot_${s}`, `toe_${s}`];
    bind[`upperarm_${s}`] = [0, 0, x * 48];
  }
  return { joints: { ...joints, ...extra }, limbs, bind };
}

declare module "./types.ts" {
  interface KitExtensions {
    /** Skelett aus `kit.humanoid(maße)` oder eigenen Gelenken. */
    rig(def: RigDef): Rig;
    humanoid: typeof humanoid;
    cloth: typeof cloth;
    strand: typeof strand;
  }
}
export const extend: KitExtension = (kit) => { kitMesh = kit.mesh; return { rig: createRig, humanoid, cloth, strand }; };

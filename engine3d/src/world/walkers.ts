// Bringt ein laufendes Ding aus `walkers` in die Szene: liest die Maße der Beine aus der GLB, rechnet mit walk/walker.ts und
// stellt die Knoten. Welche Knoten ein Bein hat, sagt die Namensregel in docs/vertrag/laufwerk.md. Fehlt das Modell noch
// oder fehlen Knoten, fährt nur das ganze Asset den Weg entlang.
import { Vector3, type Object3D } from "three";
import type { LoadedAsset } from "./assets.ts";
import type { Room3D } from "./schema.ts";
import { METERS_PER_UNIT, type RoomFrame } from "./roomFrame.ts";
import type { Ground } from "./walk/body.ts";
import { createWalker, type LegPose, type Walker, type WalkerLeg, type WalkerSpec } from "./walk/walker.ts";
import { WALKER_DEFAULTS, type WalkerDef, type WalkState } from "./walkerSchema.ts";

/** Teile eines Beins nach dem Namen des Beins. Stab und Feder sind freiwillig. */
const PARTS = { hip: "huefte", thigh: "schenkel", shin: "schiene", foot: "fuss" } as const, ROD = "stab", SPRING = "feder";
export const legNodes = (leg: string): string[] => [...Object.values(PARTS).map((p) => `pivot:${leg}-${p}`), `anchor:${leg}-sohle`];

type Find = (name: string) => Object3D | undefined;
/** `rest`: Höhe des Stabs in Ruhe, `coil`: Länge der Feder */
type LegNodes = Record<keyof typeof PARTS, Object3D> & { rod: Object3D | undefined; spring: Object3D | undefined; rest: number; coil: number; struts: [Object3D, Object3D][] };
type Leg = { nodes: LegNodes; build: WalkerLeg };

const place = (o: Object3D, under: Object3D): Vector3 => under.worldToLocal(o.getWorldPosition(new Vector3()));

/** Zylinder und Kolbenstangen eines Beins, der Reihe nach, bis eine Nummer fehlt */
function findStruts(name: string, find: Find): [Object3D, Object3D][] {
  const out: [Object3D, Object3D][] = [];
  for (let n = 1; ; n++) {
    const tube = find(`pivot:${name}-kolben-${n}`), rod = find(`pivot:${name}-stange-${n}`);
    if (!tube || !rod) return out;
    out.push([tube, rod]);
  }
}

function readLeg(name: string, phase: number, give: number, find: Find, root: Object3D, body: Object3D): Leg | undefined {
  const [hip, thigh, shin, foot, sole] = legNodes(name).map(find);
  if (!hip || !thigh || !shin || !foot || !sole) return undefined;
  const rod = find(`pivot:${name}-${ROD}`), spring = rod && find(`pivot:${name}-${SPRING}`), rest = rod ? rod.position.y : 0, stand = place(sole, root);
  return {
    nodes: { hip, thigh, shin, foot, rod, spring, rest, coil: spring ? Math.abs(rest - spring.position.y) : 1, struts: findStruts(name, find) },
    build: {
      hip: place(hip, body).toArray(), arm: [thigh.position.x, thigh.position.y], thigh: Math.hypot(shin.position.x, shin.position.y), shin: Math.abs(rest + foot.position.y),
      ankle: -sole.position.y, give: rod ? give : 0, x: stand.x, z: stand.z, phase,
    },
  };
}

/** Richtet +x eines Gelenks auf ein anderes, beide drehen um z: Zylinder und Kolbenstange */
function aim(a: Object3D, b: Object3D) {
  const to = a.parent!.worldToLocal(b.getWorldPosition(new Vector3()));
  a.rotation.z = Math.atan2(to.y - a.position.y, to.x - a.position.x);
}

function poseLeg({ hip, thigh, shin, foot, rod, spring, coil, rest, struts }: LegNodes, pose: LegPose) {
  hip.rotation.y = pose.hip; thigh.rotation.z = pose.thigh; shin.rotation.z = pose.shin;
  if (rod) rod.position.y = rest + pose.shorter;
  if (spring) spring.scale.y = 1 - pose.shorter / coil;
  foot.quaternion.copy(pose.foot);
  if (!struts.length) return;
  hip.updateWorldMatrix(true, true);
  for (const [a, b] of struts) { aim(a, b); aim(b, a); }
}

export type RoomWalker = Walker & { /** Stellt die Knoten nach dem jetzigen Stand */ apply(): void };

function createRoomWalker(def: WalkerDef, asset: LoadedAsset, ground: Ground): RoomWalker {
  const { root } = asset, o = { ...WALKER_DEFAULTS, ...def }, body = asset.node(def.body);
  root.updateWorldMatrix(true, true);
  const legs = Object.entries(def.legs).map(([name, phase]) => body && readLeg(name, phase, o.give, asset.node, root, body)).filter((l) => l !== undefined);
  const whole = body !== undefined && legs.length === Object.keys(def.legs).length;
  const swings = whole ? (def.swings ?? []).flatMap((s) => { const node = asset.node(s.node); return node ? [{ node, rest: node.quaternion.clone(), spec: { ...s, at: place(node, body).toArray() } }] : []; }) : [];
  // Ohne Beine im Modell laufen gedachte mit, damit Tempo und Ankunft gleich bleiben.
  const stand = Object.values(def.legs).map((phase, i, all): WalkerLeg => ({ hip: [0, 1, 0], arm: [0, 0], thigh: 9, shin: 9, ankle: 0, give: 0, phase, x: i % 2 ? 1 : -1, z: 1 - (2 * i) / (all.length - 1) }));
  const spec: WalkerSpec = { ...o, path: def.path.map(([x, y]) => [x * METERS_PER_UNIT, y * METERS_PER_UNIT] as const), height: body?.position.y ?? 0, legs: whole ? legs.map((l) => l.build) : stand, swings: swings.map((s) => s.spec) };
  const walker = createWalker(spec, ground), axis = new Vector3();
  const apply = () => {
    const pose = walker.body;
    root.position.set(pose.x, pose.ground, pose.z);
    root.rotation.set(0, pose.yaw, 0);
    if (!whole) { root.position.y += pose.offset.y - spec.height; return; }
    body.position.copy(pose.offset);
    body.quaternion.copy(pose.lean);
    legs.forEach((l, i) => poseLeg(l.nodes, walker.legs[i]!));
    swings.forEach((s, i) => {
      const angle = pose.swings[i]!, size = angle.length();
      s.node.quaternion.setFromAxisAngle(size > 1e-6 ? axis.copy(angle).divideScalar(size) : axis.set(0, 1, 0), size).multiply(s.rest);
    });
  };
  return Object.assign(Object.create(walker) as Walker, { apply });
}

export type Walkers = {
  readonly all: ReadonlyMap<string, RoomWalker>;
  /**
   * Gleicht mit den Raumteilen ab. `snap` stellt sofort ans Ende oder an den Anfang. `arrive` (Szene übersprungen) stellt ans
   * Ende, was ein Raumteil losgeschickt hat, und lässt alles andere laufen.
   */
  sync(wanted: ReadonlyMap<string, WalkState>, how: { snap?: boolean; arrive?: boolean }): void;
  update(dtSec: number): void;
  apply(): void;
};

/** Nennt es kein Raumteil, läuft es beim Betreten von vorn los. */
const LOOSE: WalkState = { on: true, kneel: false };

export function createWalkers(room: Room3D, frame: RoomFrame, asset: (id: string) => LoadedAsset | undefined): Walkers {
  const ground: Ground = (x, z) => frame.floorAt([x / METERS_PER_UNIT, z / METERS_PER_UNIT]);
  const all = new Map(Object.entries(room.walkers).flatMap(([name, def]) => { const built = asset(def.asset); return built ? [[name, createRoomWalker(def, built, ground)] as const] : []; }));
  const running = new Set<string>();
  return {
    all,
    sync(wanted, { snap, arrive }) {
      for (const [name, w] of all) {
        const { on, kneel } = wanted.get(name) ?? LOOSE, sent = on && wanted.has(name);
        if (snap || !on || (arrive && sent)) w.reset(sent ? "end" : "start", kneel);
        w.kneel(kneel);
        if (on) running.add(name); else running.delete(name);
      }
    },
    update(dtSec) { for (const name of running) all.get(name)!.update(dtSec); },
    apply() { for (const w of all.values()) w.apply(); },
  };
}

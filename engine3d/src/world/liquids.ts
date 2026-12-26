// Flüssigkeit in einem Gefäß: führt ihre Oberfläche der Bewegung nach (slosh.ts) und hält Füllstand, Mischung und Uhr für
// das Material (materials/liquid.ts). Zwei Formen: `kugel` dreht ein Gelenk, um das Netz und Glas dieselbe Kugel bilden
// (Vita). `schnitt` nimmt das ganze Innere eines Gefäßes als Netz, das Material lässt über einer Ebene alles weg.
// Angaben: `liquids` in world3d/<raum>/effekte.json und world3d/figuren/<id>.json. Anleitung: docs/fluessigkeit.md
import { Box3, type Matrix4, Quaternion, Vector3, type Mesh, type Object3D, type SkinnedMesh } from "three";
import { liquidState, type LiquidState } from "../materials/liquidState.ts";
import { GLOW_COLORS, type GlowName } from "../materials/names.ts";
import { setWorldQuaternion } from "./ik.ts";
import type { LiquidDef } from "./schema.ts";
import { createSlosh } from "./slosh.ts";
import { vesselRadius, widening } from "./vessel.ts";

export type LiquidChange = { fill?: number; /** Zweite Farbe. */ second?: GlowName; /** Ihr Anteil, 0 bis 1. */ mix?: number; /** Rühren, 0 bis 1: Schlieren laufen schneller. */ stir?: number; /** Leuchtstärke, 1 wie gebaut. */ glow?: number };
export type Liquid = {
  readonly mesh: Mesh;
  /** Einmal je Bild, nachdem das Gefäß an seinem Platz steht. `share` (nur `kugel`): 1 gerechnet, 0 wie im Clip, dazwischen gemischt. */ update(dt: number, share?: number): void;
  set(change: LiquidChange): void;
  /** Nach einem Ortswechsel: steht sofort still. */ reset(): void;
};

/** „Bewegung verringern“: schwappt halb so weit. Umschalten blendet in dieser Zeit (s). */
const CALM = 0.5, CALM_SEC = 0.4;
/** Weg nach unten für ein leeres Gefäß (m), mehr als jedes hoch ist */
const EMPTY = 10;
const UP = new Vector3(0, 1, 0), LEVEL = new Quaternion(), fullName = (o: Object3D) => (o.userData.name as string | undefined) ?? o.name;

function find(root: Object3D, name: string): Object3D {
  let found: Object3D | undefined;
  root.traverse((o) => { if (fullName(o) === name) found ??= o; });
  if (!found) throw new Error(`liquid.node-missing: „${name}“ gibt es nicht`);
  return found;
}

function meshUnder(node: Object3D): Mesh {
  const meshes: Mesh[] = [];
  node.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
  if (meshes.length !== 1) throw new Error(`liquid.mesh-unclear: Unter „${fullName(node)}“ liegen ${meshes.length} Netze, es muss genau eins sein`);
  return meshes[0];
}

/** Vom Netz in den Bezug von `node`, bei Figuren aus der Bindehaltung. */
function toNode(mesh: Mesh, node: Object3D): Matrix4 {
  const { skeleton, bindMatrix } = mesh as SkinnedMesh;
  if (!skeleton) { node.updateWorldMatrix(true, true); return node.matrixWorld.clone().invert().multiply(mesh.matrixWorld); }
  const at = skeleton.bones.indexOf(node as never);
  if (at < 0) throw new Error(`liquid.node-missing: Netz „${fullName(mesh)}“ hängt nicht an „${fullName(node)}“`);
  return bindMatrix.clone().premultiply(skeleton.boneInverses[at]);
}

/** Vor `stage.prepare` aufrufen: Die Bibliothek gibt dem Netz dann das Material für Flüssigkeiten (`userData.liquid`). */
export function createLiquid(root: Object3D, def: LiquidDef, { calm = () => false }: { /** „Bewegung verringern“, je Bild gefragt */ calm?: () => boolean } = {}): Liquid {
  const node = find(root, def.node), mesh = def.mesh === undefined ? meshUnder(node) : find(root, def.mesh) as Mesh, slosh = createSlosh(def.slosh), state: LiquidState = liquidState(mesh);
  mesh.userData.liquid = def.shape;
  const at = new Vector3(), up = new Vector3(), turn = new Quaternion(), upright = new Quaternion(), clip = new Quaternion(), lean = new Quaternion();
  let stir = 0, fill = def.fill ?? 1, still = calm() ? 1 : 0, pose: (dt: number, share: number) => void;
  const swing = (dt: number, spot: Vector3) => {
    still = Math.min(1, Math.max(0, still + (calm() ? dt : -dt) / CALM_SEC));
    return lean.slerpQuaternions(slosh.update(dt, spot), LEVEL, still * (1 - CALM));
  };
  if (def.second) state.second.set(GLOW_COLORS[def.second.slice(9) as keyof typeof GLOW_COLORS]);

  if (def.shape === "kugel") {
    // Oberkante im Bezug des Gelenks, daraus der Rand für das Material
    const matrix = toNode(mesh, node), e = matrix.elements, position = mesh.geometry.attributes.position, p = new Vector3();
    const around = (visit: () => void) => { for (let i = 0; i < position.count; i++) { p.fromBufferAttribute(position, i).applyMatrix4(matrix); visit(); } };
    let top = -Infinity, radius = 0, least = Infinity;
    around(() => { top = Math.max(top, p.y); radius = Math.max(radius, p.length()); });
    around(() => { if (p.y < top - 0.1 * radius) least = Math.min(least, p.length()); });
    if (least < radius * 0.97) throw new Error(`liquid.not-round: „${fullName(mesh)}“ ist keine Kugel um „${fullName(node)}“ (Abstand ${(least * 1000).toFixed(1)} bis ${(radius * 1000).toFixed(1)} mm)`);
    state.level.set(e[1], e[5], e[9], top - e[13]);
    pose = (dt, share) => {
      node.updateWorldMatrix(true, false);
      clip.copy(node.getWorldQuaternion(turn));
      // Neigung aus dem Clip heraus, dann das Pendel. Beides absolut gerechnet, es summiert sich nie etwas auf.
      upright.setFromUnitVectors(up.copy(UP).applyQuaternion(turn), UP).multiply(turn);
      // Das Pendel läuft auch weiter, während der Clip gilt. So gibt es in beide Richtungen keinen Sprung.
      turn.copy(swing(dt, node.getWorldPosition(at))).multiply(upright);
      if (share > 0) setWorldQuaternion(node, clip.slerp(turn, share));
    };
  } else {
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox ?? new Box3(), middle = box.getCenter(new Vector3()), wide = vesselRadius(mesh.geometry, [middle.x, middle.z]);
    pose = (dt) => {
      mesh.updateWorldMatrix(true, false);
      swing(dt, mesh.getWorldPosition(at));
      // Die Ebene dreht sich um die Mitte der Oberfläche. In einem aufrechten Gefäß bleibt die Menge dabei gleich.
      middle.y = box.min.y + (box.max.y - box.min.y) * fill;
      up.copy(UP).applyQuaternion(lean).applyQuaternion(mesh.getWorldQuaternion(turn).invert());
      // Leer: Die Ebene liegt weit unter dem Boden, sonst flimmerte er. Gezeichnet wird das Netz weiter, sein Programm ist dann übersetzt.
      state.level.set(up.x, up.y, up.z, up.dot(middle) - (fill > 0 ? 0 : EMPTY)); state.open.set(middle.x, middle.z, wide(middle.y), widening(wide, middle.y));
    };
  }
  return {
    mesh,
    reset() { slosh.reset(); },
    update(dt, share = 1) { state.time += dt * (1 + stir * 5); pose(dt, share); },
    set(change) {
      fill = change.fill ?? fill; stir = change.stir ?? stir;
      if (change.mix !== undefined) state.mix = change.mix;
      if (change.second) state.second.set(GLOW_COLORS[change.second.slice(9) as keyof typeof GLOW_COLORS]);
      if (change.glow !== undefined) mesh.userData.glow = change.glow;
    },
  };
}

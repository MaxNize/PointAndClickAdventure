// Nur für Tests: Wie nah kommt die Kamera einer Szene an Wände, Kästen und Figuren (FA-E-41)?
import { Matrix4, Triangle, Vector3, type BufferAttribute, type Mesh, type Object3D } from "three/webgpu";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { METERS_PER_UNIT } from "../../../world/roomFrame.ts";
import type { Scene } from "../../../world/sceneSchema.ts";
import type { StageRoom } from "../../../world/stageTypes.ts";
import { paces, rideOf } from "./checkCalm.ts";
import { flowsOf, markTime } from "./flow.ts";
import { poseOf } from "./glide.ts";
import { activeOf, placeAt } from "./plays/walk.ts";

/** So viel Luft (m) braucht die Kamera. Näher schnitte das Bild in die Fläche. */
export const CLEAR = 0.25;
/** Eine Figur zählt als Säule: Halbmesser und Höhe (m) */
const BODY = { radius: 0.25, height: 1.9 } as const;
export type Near = { what: string; off: number };

/** Alles, was im Raum steht und zu sehen ist, ohne Schrift und Klickkörper. `skip`: Figuren, sie zählen als Säulen */
export function solidsIn(root: Object3D, skip: ReadonlySet<Object3D> = new Set()): Mesh[] {
  const out: Mesh[] = [], collect = (o: Object3D) => {
    if (!o.visible || skip.has(o)) return;
    if ((o as Mesh).isMesh && o.userData.target === undefined && o.name !== "beschriftung") out.push(o as Mesh);
    o.children.forEach(collect);
  };
  root.updateWorldMatrix(true, true);
  collect(root);
  return out;
}
const nameOf = (o: Object3D | null): string => (o === null ? "etwas ohne Namen" : String(o.userData.name || o.name || nameOf(o.parent)));
const local = new Vector3(), inverse = new Matrix4(), hit = new Vector3(), normal = new Vector3(), side = new Vector3(), look = new Vector3(), face = new Triangle();
/** Eine Wand sieht man nur von innen. Durch die vordere fährt die Kamera deshalb herein: Von außen und hinter ihrem Rücken (Kosinus unter −0,5) zählt eine Fläche nicht. */
const seen = (p: Vector3, off: number, ahead: Vector3) => face.getNormal(normal).dot(side.subVectors(p, hit)) > 0 && -side.dot(ahead) >= -0.5 * off;
/** Abstand zur nächsten Fläche, `most`: Weiteres zählt nicht. In einem Kasten ist er 0. Alle Wände eines Raums sind ein Netz, sein Quader wäre der ganze Raum. */
function offMesh(at: Vector3, ahead: Vector3, { geometry, matrixWorld }: Mesh, most: number): number {
  if (geometry.boundingBox === null) geometry.computeBoundingBox();
  const p = local.copy(at).applyMatrix4(inverse.copy(matrixWorld).invert()), rough = geometry.boundingBox!.distanceToPoint(p), { index, attributes: { position } } = geometry;
  if (rough >= most || geometry.type === "BoxGeometry") return rough;
  let off = most;
  look.copy(ahead).transformDirection(inverse);
  const corner = (i: number) => (index ? index.getX(i) : i), points = position as BufferAttribute;
  for (let i = 0; i < (index?.count ?? points.count); i += 3) {
    face.setFromAttributeAndIndices(points, corner(i), corner(i + 1), corner(i + 2));
    const far = face.closestPointToPoint(p, hit).distanceTo(p);
    if (far < off && seen(p, far, look)) off = far;
  }
  return off;
}
/** Was einer Kamera bei `at` mit Blick nach `ahead` am nächsten ist, bis 1 m */
export function nearestSolid(at: Vector3, ahead: Vector3, solids: readonly Mesh[]): Near {
  let best: Near = { what: "nichts", off: 1 };
  for (const mesh of solids) { const off = offMesh(at, ahead, mesh, best.off); if (off < best.off) best = { what: nameOf(mesh), off }; }
  return best;
}
/** Abstand zu einer Figur, die auf `foot` steht */
export const offBody = (at: Vector3, foot: Vector3) => Math.hypot(Math.max(0, Math.hypot(at.x - foot.x, at.z - foot.z) - BODY.radius), Math.max(0, at.y - foot.y - BODY.height));

type Walker = { who: string; at(t: number): readonly [number, number, number][] };
/** Wer im Bild steht: aus der Szene, sonst am Platz im Inhalt. Wo die Spielfigur ohne eigenen Weg steht, weiß nur das laufende Spiel. */
function walkers(scene: Scene, id: string, room: string, content: ContentIndex): Walker[] {
  const plays = Map.groupBy((scene.plays ?? []).flatMap((p) => (p.do === "figure" ? [p] : [])), (p) => p.who), flow = scene.on === "cutscene" ? flowsOf(content, scene.on, id).find((f) => !f.open) : undefined;
  const led = [...plays].map(([who, mine]): Walker => ({ who, at(t) {
    if (!flow) return mine.flatMap((p) => p.points.map(([x, z, y = 0]): [number, number, number] => [x, y, z]));
    const since = (mark?: string) => { const from = markTime(scene, mark, flow); return from === undefined || from > t ? undefined : t - from; }, play = activeOf(mine, since), [x, z, y] = placeAt(play, since(play.mark) ?? -1);
    return [[x, y, z]];
  } }));
  const rest = (content.rooms.get(room)!.def.characters ?? []).filter((c) => !plays.has(c.character)).map((c): Walker => ({ who: c.character, at: () => [[c.x * METERS_PER_UNIT, 0, c.y * METERS_PER_UNIT]] }));
  return [...led, ...rest];
}

/** Engste Stelle einer Szene über alle Klicktempi, 20 Punkte je Sekunde */
export function closest(id: string, scene: Scene, room: StageRoom, solids: readonly Mesh[], content: ContentIndex): Near & { t: number } {
  const { frame, world } = room, people = walkers(scene, id, room.id, content), toWorld = (x: number, y: number, z: number) => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
  let best = { what: "nichts", off: Infinity, t: 0 };
  for (const { live } of paces(scene, flowsOf(content, scene.on, id))) {
    const { viewAt, done } = rideOf(scene, world, live);
    for (let t = 0; t <= done + 1; t += 0.05) {
      const { position, target } = poseOf(viewAt(t)), at = toWorld(...position), ahead = toWorld(...target).sub(at).normalize();
      for (const near of [nearestSolid(at, ahead, solids), ...people.flatMap(({ who, at: feet }) => feet(t).map((p) => ({ what: who, off: offBody(at, toWorld(...p)) })))]) if (near.off < best.off) best = { ...near, t };
    }
  }
  return best;
}

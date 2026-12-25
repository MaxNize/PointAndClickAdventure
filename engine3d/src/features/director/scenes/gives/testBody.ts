// Nur für Tests: nachgebaute Figur mit Armen und den Gelenken für Dinge in der Hand, ohne Bild (FA-E-41).
import { BoxGeometry, Mesh, Object3D, Quaternion, Vector3 } from "three/webgpu";
import type { ActorView } from "../../../../world/actorTypes.ts";
import { createCarrier } from "./carrier.ts";

const bone = (name: string, parent: Object3D, [x, y, z]: readonly [number, number, number]) => { const b = new Object3D(); b.name = name; b.position.set(x, y, z); parent.add(b); return b; };
/** Wo Clips den Kolben in Vitas Hand halten: rund 2 cm neben der Bindehaltung */
export const IN_CLIP = { at: new Vector3(-0.0136, -0.064, 0.0122), turn: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.3) };
/** Eine Figur bei `x`, Blick nach +X oder −X. `rest` stellt sie her, wie es im Spiel jedes Bild die Bewegung tut, mit `clip` den Kolben wie ein Clip. `limb`: Länge von Ober- und Unterarm */
export function actor(x: number, yaw: number, limb = 0.24) {
  const root = new Object3D(), spine = bone("spine", root, [0, 0.95, 0]);
  bone("hips", root, [0, 0.9, 0]);
  root.position.x = x; root.rotation.y = yaw;
  for (const [side, s] of [["l", -1], ["r", 1]] as const) {
    const hand = bone(`hand_${side}`, bone(`forearm_${side}`, bone(`upperarm_${side}`, spine, [s * 0.1, 0.4, 0]), [s * 0.027, -limb, 0]), [s * 0.018, -limb, 0.03]);
    bone(`prop_${side}`, hand, [0, -0.057, 0]);
    for (const [name, z] of [["index", 0.014], ["ring", -0.005]] as const) bone(`${name}_${side}_1`, bone(`${name}_${side}_0`, hand, [0, -0.046, z]), [0, -0.018, 0]);
  }
  const all: Object3D[] = [];
  root.traverse((o) => { if (o !== root) all.push(o); });
  const poses = all.map((o) => [o, o.position.clone(), o.quaternion.clone()] as const);
  return { root, lookAt() {}, rest(clip = false) {
    for (const [o, at, turn] of poses) { o.position.copy(at); o.quaternion.copy(turn); }
    if (clip) { const prop = root.getObjectByName("prop_r")!; prop.position.copy(IN_CLIP.at); prop.quaternion.copy(IN_CLIP.turn); }
  }, places: (...more: string[]) => ["hand_l", "hand_r", ...more].flatMap((n) => root.getObjectByName(n)!.getWorldPosition(new Vector3()).toArray()) };
}
export type Actor = ReturnType<typeof actor>;
export const view = (a: Actor) => a as unknown as ActorView, holder = (a: Actor) => ({ view: view(a), carrier: createCarrier(a.root) });
export const thing = (size: [number, number, number]) => { const o = new Object3D(), mesh = new Mesh(new BoxGeometry(...size)); mesh.position.y = size[1] / 2; o.add(mesh); return o; };

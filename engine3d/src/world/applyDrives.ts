// Überträgt die Zahlen aus drives.ts auf die Szene: Lage, Sichtbarkeit und Leuchten je Knoten. Knoten, die es noch
// nicht gibt (Asset fehlt), werden übergangen.
import type { Object3D } from "three";
import type { RoomDrives } from "./drives.ts";
import type { Room3D } from "./schema.ts";

type Rest = { position: [number, number, number]; rotation: [number, number, number]; scale: [number, number, number] };

/** Ab diesem Pegel zeigt sich ein Knoten, ab `FULL` verdeckt er in `covers` alles hinter sich. */
const SEEN = 0.01, FULL = 0.999;

/** Hinter der ersten Kulisse, die voll steht, sähe man nichts. Beginnt sie zu gehen, steht die nächste im selben Bild da. */
function cover(names: readonly string[], shown: RoomDrives["shown"], node: (name: string) => Object3D | undefined): void {
  let hidden = false;
  for (const name of names) {
    const o = node(name), level = shown.get(name) ?? 1;
    if (!o) continue;
    o.visible = !hidden && level > SEEN;
    hidden ||= level >= FULL;
  }
}

export function createDriveTarget(drives: RoomDrives, node: (name: string) => Object3D | undefined, covers: Room3D["covers"] = {}) {
  const rests = new Map<Object3D, Rest>();
  /** Ruhelage aus der GLB, gemerkt, bevor zum ersten Mal etwas bewegt wird. */
  const restOf = (o: Object3D): Rest => {
    let rest = rests.get(o);
    if (!rest) rests.set(o, (rest = { position: o.position.toArray(), rotation: [o.rotation.x, o.rotation.y, o.rotation.z], scale: o.scale.toArray() }));
    return rest;
  };
  return () => {
    for (const [name, d] of drives.offsets) {
      const o = node(name);
      if (!o) continue;
      const { position: p, rotation: r, scale: s } = restOf(o);
      o.position.set(p[0] + d.x, p[1] + d.y, p[2] + d.z);
      o.rotation.set(r[0] + d.rx, r[1] + d.ry, r[2] + d.rz);
      o.scale.set(s[0] * d.scale, s[1] * d.scale * d.sy, s[2] * d.scale);
    }
    for (const [name, level] of drives.shown) {
      const o = node(name);
      if (o) o.visible = level > SEEN;
    }
    for (const list of Object.values(covers)) cover(list, drives.shown, node);
    // Die Materialbibliothek liest die Stärke je Objekt aus `userData.glow`.
    for (const [name, value] of drives.glow) node(name)?.traverse((o) => { o.userData.glow = value; });
  };
}

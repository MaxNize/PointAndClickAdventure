// Rechnung zum Drehteller: Winkel über die Zeit, Größe eines Gegenstands im Fach, Drehen mit Maus und Tasten.
import { Box3, MathUtils, Vector3, type Mesh, type Object3D } from "three";
import { fullName } from "../../world/assets.ts";

/** Eine Umdrehung in Sekunden */
export const TURN_SEC = 11;
/** Neigung zum Betrachter, damit man auch auf die Oberseite sieht */
export const TILT = 0.24;

/** Winkel zur Zeit `t`. Von vorn und hinten gesehen dreht der Teller langsam, an der schmalen Kante schnell: Scheiben sind so kaum als Strich zu sehen. */
export function turnAngle(t: number, start = 0): number {
  const a = (t / TURN_SEC) * 2 * Math.PI + start;
  return a - 0.34 * Math.sin(2 * a);
}

/** Was nur im Raum gilt und nicht in die Tasche kommt: der Ständer unter dem Gegenstand und sein Klickkörper */
export function hideRoomParts(root: Object3D): void {
  root.traverse((o) => { const name = fullName(o); if (name === "part:halter" || name.startsWith("hotspot:")) o.visible = false; });
}

export type Fit = { center: Vector3; /** größter Abstand zur senkrechten Achse */ radius: number; halfHeight: number };

/** Maße der sichtbaren Netze um ihre Mitte. `root` muss ungedreht im Ursprung stehen. */
export function measureItem(root: Object3D): Fit {
  root.updateMatrixWorld(true);
  const box = new Box3(), meshes: Mesh[] = [], v = new Vector3();
  root.traverseVisible((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
  const each = (visit: () => void) => {
    for (const m of meshes) { const p = m.geometry.getAttribute("position"); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); visit(); } }
  };
  each(() => box.expandByPoint(v));
  if (box.isEmpty()) throw new Error("items.empty: Der Gegenstand hat keine sichtbaren Netze");
  const center = box.getCenter(new Vector3());
  let radius = 0;
  each(() => { radius = Math.max(radius, Math.hypot(v.x - center.x, v.z - center.z)); });
  return { center, radius, halfHeight: (box.max.y - box.min.y) / 2 };
}

/** Maßstab, mit dem der Gegenstand in jeder Drehung in ein Fach der Kantenlänge 1 passt */
export function fitScale({ radius, halfHeight }: Fit, tilt = TILT, fill = 0.98): number {
  const tall = halfHeight * Math.cos(tilt) + radius * Math.sin(tilt);
  return fill / 2 / Math.max(radius, tall);
}

export type Spin = { yaw: number; pitch: number; /** Schwung in Bogenmaß je Sekunde */ speed: number };
const MAX_PITCH = Math.PI / 2;
/** Unten und oben ist bei 90° Schluss, dann sieht man genau auf Boden oder Deckel. */
export const turned = (s: Spin, yaw: number, pitch: number): Spin => ({ ...s, yaw: s.yaw + yaw, pitch: MathUtils.clamp(s.pitch + pitch, -MAX_PITCH, MAX_PITCH) });
/** Schwung klingt nach dem Loslassen aus */
export const coasted = (s: Spin, dt: number): Spin => ({ ...s, yaw: s.yaw + s.speed * dt, speed: Math.abs(s.speed) < 0.02 ? 0 : s.speed * Math.exp(-dt * 2.6) });

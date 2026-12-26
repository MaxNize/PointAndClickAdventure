// Sitzende im Betrachter: Bank, Haltungen, Kameras. Schalter der Adresse stehen in scenes/figur.ts.
import { BoxGeometry, BufferAttribute, CylinderGeometry, Group, Mesh, MeshStandardNodeMaterial, TorusGeometry, Vector3, type BufferGeometry, type LightsNode, type Object3D, type PerspectiveCamera } from "three/webgpu";
import { LISTENING, type Posture, type Rest } from "../world/restPose.ts";
import { benchFor } from "../world/testBench.ts";
import { PLACE } from "./figureStage.ts";

/** Haltungen zum Ansehen. Fürs Spiel werden daraus Daten (Gesten, spätere Gruppe von FA-E-51) */
export const POSTURES: Record<string, Posture> = {
  zuhoeren: LISTENING,
  schreiben: { lean: 15, nod: 17, tilt: -3, l: { out: 0.13, in: 0.12, turn: 52, curl: 7 }, r: { out: 0.1, in: 0.1, turn: 26, roll: 48, curl: 36 }, feet: [-0.06, 0.02] },
  stuetzen: { lean: 26, nod: -3, tilt: -9, l: { out: 0.02, in: 0.1, turn: 70, curl: 10 }, r: "wange", feet: [0.05, -0.08] },
  zuruck: { lean: -2, nod: -2, tilt: 4, l: "schoss", r: { out: 0.13, in: 0.05, turn: 34, curl: 14 }, feet: [-0.04, 0.05] },
  wenden: { lean: 5, l: { out: 0.02, in: 0.07, turn: 66, curl: 10 }, r: { out: 0.17, in: 0.05, turn: 26, curl: 12 }, feet: [-0.05, 0.02] },
};

export type Sitter = { id: string; /** Meter neben der Mitte der Bank */ x: number; posture: Posture; rest: Rest; /** Blickziel ab der Mitte der Bank */ look?: Vector3 };
/** `sitz`, `platte`, `drehung`, `haltung`, `blick` (Grad zur Seite) für eine Figur, `reihe=figur,x,haltung,drehung,blick;…` für mehrere */
export function readSeats(query: URLSearchParams): Sitter[] | undefined {
  if (!query.has("sitz")) return undefined;
  const number = (key: string, or: number) => Number(query.get(key) ?? or), rest: Rest = { height: number("sitz", 0.56), clear: 0.57, desk: query.get("platte") === "0" ? undefined : { height: number("platte", 0.79), edge: 0.23 } };
  const list = query.get("reihe")?.split(";") ?? [[query.get("figur") ?? "unbekannte-person", 0, query.get("haltung") ?? "zuhoeren", number("drehung", 0), query.get("blick") ?? ""].join(",")];
  return list.map((entry): Sitter => {
    const [id, x, name, turn, look] = entry.split(","), posture = POSTURES[name!], angle = (Number(look) * Math.PI) / 180;
    if (!posture) throw new Error(`Keine Haltung „${name}“. Es gibt: ${Object.keys(POSTURES).join(", ")}`);
    return { id: id!, x: Number(x), posture, rest: { ...rest, turn: Number(turn) }, look: look ? new Vector3(Number(x) + Math.sin(angle) * 1.4, rest.height + 0.82, Math.cos(angle) * 1.4) : undefined };
  });
}

/** Bank aus einfachen Körpern mit den Maßen des Lehrsaals */
export function bench(rest: Rest, lights: LightsNode, half: number): Group {
  const out = new Group(), paint = (color: number, metalness: number, roughness: number) => { const m = new MeshStandardNodeMaterial({ color, metalness, roughness }); m.lightsNode = lights; return m; }, wood = paint(0x6b4632, 0, 0.62), iron = paint(0x2a2a30, 0.7, 0.5);
  const add = (g: BufferGeometry, m: MeshStandardNodeMaterial, x: number, y: number, z: number) => { const mesh = new Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; out.add(mesh); };
  const cheeks = half > 1 ? [-1.66, -0.553, 0.553, 1.66] : [-0.553, 0.553];
  for (const { min, max, iron: metal } of benchFor(rest, { half, cheeks })) {
    const size = max.map((v, i) => v - min[i]!), at = max.map((v, i) => (v + min[i]!) / 2) as [number, number, number];
    if (!metal) { add(new BoxGeometry(...(size as [number, number, number])), wood, ...at); continue; }
    // Durchbrochene Wange: zwei Säulen, Fuß, Ring
    for (const k of [-1, 1]) add(new BoxGeometry(0.026, size[1], 0.026), iron, at[0], at[1], at[2] + k * 0.1);
    add(new BoxGeometry(0.042, 0.024, 0.36), iron, at[0], 0.012, at[2]);
    const ring = new TorusGeometry(0.085, 0.009, 8, 32); ring.rotateY(Math.PI / 2); add(ring, iron, at[0], 0.4, at[2]);
  }
  for (const x of cheeks) { const leg = new CylinderGeometry(0.03, 0.04, rest.height - 0.038, 12); add(leg, wood, x * 0.98, (rest.height - 0.038) / 2, 0); }
  return out;
}

/** Abstand der Sitzmitte von der Mitte des Pults, wenn jemand sitzt. Im Bestand sind die Sitze zurückgeschoben, solange dahinter noch jemand steht */
const SITS = 0.44;
/** Echte Bank aus dem Bestand mit herangerückten Sitzen: Alles hinter dem Pult rückt vor */
export function realBench(root: Object3D, away: number): Group {
  const out = new Group(), v = new Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || String(mesh.userData.name ?? mesh.name).startsWith("hotspot")) return;
    const geometry = mesh.geometry.clone(), from = geometry.attributes.position!, at = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++) { v.fromBufferAttribute(from, i).applyMatrix4(mesh.matrixWorld); if (v.z > 0.4) v.z -= away - SITS; v.toArray(at, i * 3); }
    geometry.setAttribute("position", new BufferAttribute(at, 3));
    const copy = new Mesh(geometry, mesh.material); copy.castShadow = copy.receiveShadow = true; out.add(copy);
  });
  out.rotation.y = Math.PI; out.position.z = SITS;
  return out;
}

/** Kameras: Ort und Blickpunkt neben der Sitzmitte, Bildwinkel. `gespraech` steht wie im Spiel hinten im Gang */
const CAMERAS: Record<string, { from: [number, number, number]; to: [number, number, number]; fov: number; /** So weit dreht sich die Gruppe vor der Kamera, Grad: Hinter ihr steht eine Wand */ spin?: number }> = {
  vorn: { from: [0.75, 1.5, 3.6], to: [0, 0.8, 0.15], fov: 23 }, seite: { from: [3.9, 1.1, 0.35], to: [0, 0.74, 0.16], fov: 23 }, hinten: { from: [1.3, 1.45, 3.5], to: [0, 0.74, -0.05], fov: 23, spin: 180 },
  schraeg: { from: [2.6, 1.55, 2.5], to: [0, 0.76, 0.15], fov: 23 }, gespraech: { from: [1.95, 1.4, 1.75], to: [0.05, 0.98, 0], fov: 24, spin: 90 }, haende: { from: [1.0, 1.55, 1.3], to: [0, 0.86, 0.22], fov: 24 }, unten: { from: [2.4, 0.5, 1.1], to: [0, 0.5, 0.15], fov: 22 },
  reihe: { from: [1.7, 1.7, 4.3], to: [0, 0.92, 0.1], fov: 21 }, reihehinten: { from: [-2.4, 1.6, 3.9], to: [0, 0.8, -0.1], fov: 22, spin: 180 }, gang: { from: [1.7, 1.45, 3.1], to: [0.1, 0.9, -0.4], fov: 27, spin: 90 },
};
export const SEAT_VIEWS = Object.keys(CAMERAS);
export function aim(camera: PerspectiveCamera, view: string, group: Object3D): void {
  const c = CAMERAS[view];
  if (!c) return;
  group.rotation.y = -((c.spin ?? 0) * Math.PI) / 180;
  camera.fov = c.fov; camera.position.copy(PLACE).add(new Vector3(...c.from)); camera.lookAt(new Vector3(...c.to).add(PLACE)); camera.updateProjectionMatrix();
}

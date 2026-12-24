// Offenes Feld im Abendlicht für Dinge, die laufen: Himmel mit tief stehender Sonne, welliger Boden, zwei Umrisse in der
// Ferne für den Bildaufbau. Nur zum Ansehen im Betrachter, das Spiel hat seine eigene Kulisse.
import { BackSide, BoxGeometry, Color, ConeGeometry, DirectionalLight, Fog, Group, HemisphereLight, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Scene, SphereGeometry, Vector3 } from "three/webgpu";
import { color, mix, mx_fractal_noise_float, positionLocal, positionWorld, smoothstep, vec3 } from "three/tsl";
import type { Ground } from "../../world/walk/body.ts";

const SUN = new Vector3(Math.sin((-7.3 * Math.PI) / 180), 0, -Math.cos((-7.3 * Math.PI) / 180));
const rise = (deg: number) => SUN.clone().multiplyScalar(Math.cos((deg * Math.PI) / 180)).setY(Math.sin((deg * Math.PI) / 180));
const PALE = 0xffb066, HOT = 0xe8743c, DUSK = 0x57304a, NIGHT = 0x2a1a33;

export const fieldGround: Ground = (x, z) => 0.05 * Math.sin(x * 0.31 + 1) + 0.035 * Math.sin(x * 0.83) + 0.03 * Math.sin(z * 0.7 + x * 0.2) - 0.0007 * Math.max(0, Math.abs(z - 1.2) - 6) ** 1.55;

function sky() {
  const dir = positionLocal.normalize(), up = dir.y, near = dir.dot(vec3(...rise(1.35).toArray())), m = new MeshBasicNodeMaterial({ side: BackSide, fog: false });
  const bands = mix(mix(mix(color(PALE), color(HOT), smoothstep(0, 0.13, up)), color(DUSK), smoothstep(0.08, 0.36, up)), color(NIGHT), smoothstep(0.3, 0.8, up));
  m.colorNode = bands.add(color(0xffc27a).mul(smoothstep(0.9, 1, near).pow(3).mul(1.1))).add(color(0xfff0c8).mul(smoothstep(0.99975, 0.99985, near).mul(9)));
  return new Mesh(new SphereGeometry(1500, 48, 32), m);
}

function field() {
  const g = new PlaneGeometry(420, 420, 420, 420).rotateX(-Math.PI / 2), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setY(i, fieldGround(p.getX(i) - 40, p.getZ(i)));
  g.translate(-40, 0, 0); g.computeVertexNormals();
  const m = new MeshStandardNodeMaterial({ roughness: 0.95 }), grain = mx_fractal_noise_float(positionWorld.mul(9), 4), clods = mx_fractal_noise_float(positionWorld.mul(1.3), 3);
  m.colorNode = mix(color(0x3a2620), color(0x6a4430), smoothstep(-0.5, 0.6, grain.mul(0.6).add(clods.mul(0.6))));
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

/** Zwei Umrisse, wo später Kulisse steht: rechts hohe Türme, links ein runder Fels */
function distance() {
  const root = new Group(), dark = new MeshStandardNodeMaterial({ color: 0x2a1a1c, roughness: 1 }), lit = new MeshBasicNodeMaterial({ color: new Color(0xffc060).multiplyScalar(1.6) });
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: MeshStandardNodeMaterial | MeshBasicNodeMaterial = dark) => { const mesh = new Mesh(new BoxGeometry(w, h, d), m); mesh.position.set(x, y + h / 2, z); root.add(mesh); };
  box(70, -9, -172, 34, 26, 14);
  for (const [x, h, w] of [[52, 40, 9], [66, 32, 8], [78, 36, 8], [90, 29, 8]] as const) { box(x, -9, -168, w, h, w); const roof = new Mesh(new ConeGeometry(w * 0.78, w * 1.4, 4), dark); roof.position.set(x, h - 9 + w * 0.7, -168); roof.rotation.y = Math.PI / 4; root.add(roof); }
  for (const [x, y] of [[52, 18], [50, 8], [60, 5], [66, 14], [72, 3], [78, 17], [79, 8], [90, 10]] as const) box(x, y - 2, -163.4, 1.2, 2.4, 0.4, lit);
  const rock = new Mesh(new IcosahedronGeometry(50, 3), dark);
  rock.position.set(-148, -8, -885); rock.scale.set(1.25, 1, 1);
  root.add(rock);
  return root;
}

export type Field = { scene: Scene; sun: DirectionalLight; /** Schatten folgt dem Ding */ follow(at: Vector3): void };
export function createField(shadow: number): Field {
  const scene = new Scene(), sun = new DirectionalLight(0xff9a50, 5.5), fill = new HemisphereLight(0x8a5a78, 0x9a5a34, 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadow, shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 60 });
  scene.fog = new Fog(0xc8704a, 240, 2200);
  scene.add(sky(), field(), distance(), sun, sun.target, fill);
  return { scene, sun, follow(at) { sun.target.position.copy(at).setY(1); sun.position.copy(at).setY(1).addScaledVector(rise(7), 26); } };
}

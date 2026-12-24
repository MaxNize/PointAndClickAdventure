// Lastszene in den Maßen der Werkstatt (9,6 × 4,2 × 5,4 m, Rückwand bei z = 0). Zahl der Dreiecke und der
// Zeichenaufrufe im Hauptpass wird mit Kleinkram auf den Zielwert aufgefüllt.
import type { BufferGeometry} from "three/webgpu";
import { BoxGeometry, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, Object3D, Path, PlaneGeometry, CircleGeometry, Shape, SphereGeometry, TorusGeometry } from "three/webgpu";
import { createFigure, type Figure } from "./figure.ts";
import { bevelBox, gear, lathe, merge, pipe, plank, rng, shelf, triangleCount } from "./geometry.ts";
import { figureMaterial, type MaterialKey, type Materials } from "./materials.ts";

export type LoadTarget = { triangles: number; calls: number };
export type ProbeRoom = { root: Group; animated: Group; fixed: Object3D[]; pose(seconds: number): void; triangles: number; calls: number };

const WIDTH = 9.6, HEIGHT = 4.2, DEPTH = 5.4;

function backWall(): BufferGeometry {
  const s = new Shape();
  s.moveTo(-0.4, 0); s.lineTo(WIDTH + 0.4, 0); s.lineTo(WIDTH + 0.4, HEIGHT); s.lineTo(-0.4, HEIGHT); s.closePath();
  const hole = new Path();
  hole.moveTo(3.7, 1.15); hole.lineTo(5.9, 1.15); hole.lineTo(5.9, 2.5);
  hole.absarc(4.8, 2.5, 1.1, 0, Math.PI, false);
  hole.closePath();
  s.holes.push(hole);
  return new ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, -0.4);
}

function windowBars(): BufferGeometry {
  const bars: BufferGeometry[] = [];
  for (const x of [4.25, 4.8, 5.35]) bars.push(plank(0.05, 2.4, 0.06).translate(x, 2.3, -0.2));
  for (const y of [1.6, 2.05, 2.5]) bars.push(plank(2.2, 0.05, 0.06).translate(4.8, y, -0.2));
  bars.push(new TorusGeometry(1.08, 0.05, 8, 40, Math.PI).toNonIndexed().translate(4.8, 2.5, -0.2));
  return merge(bars);
}

const BOTTLE: [number, number][] = [[0, 0], [0.05, 0], [0.06, 0.02], [0.06, 0.1], [0.045, 0.14], [0.018, 0.17], [0.018, 0.22], [0.024, 0.225], [0.02, 0.23]];
const BOILER: [number, number][] = [[0, 0], [0.5, 0], [0.55, 0.06], [0.55, 0.14], [0.5, 0.18], [0.5, 1.1], [0.55, 1.14], [0.55, 1.22], [0.5, 1.26], [0.42, 1.5], [0.2, 1.68], [0.14, 1.7], [0.14, 2.1], [0, 2.1]];
const BARREL: [number, number][] = [[0, 0], [0.24, 0], [0.27, 0.12], [0.285, 0.13], [0.285, 0.17], [0.28, 0.18], [0.3, 0.4], [0.28, 0.62], [0.285, 0.63], [0.285, 0.67], [0.27, 0.68], [0.24, 0.8], [0, 0.8]];

export function createRoom(mats: Materials, target: LoadTarget): ProbeRoom {
  const root = new Group(), animated = new Group();
  const fixed: Object3D[] = [];
  const random = rng(7);
  let triangles = 0, calls = 0;
  const count = (g: BufferGeometry, instances = 1) => { triangles += triangleCount(g) * instances; calls++; };
  const add = (g: BufferGeometry, m: MaterialKey, at: [number, number, number] = [0, 0, 0], moving = false) => {
    const mesh = new Mesh(g, mats[m]);
    mesh.position.set(...at);
    mesh.castShadow = m !== "glass" && m !== "sky" && m !== "glow";
    mesh.receiveShadow = true;
    if (moving) animated.add(mesh); else fixed.push(mesh);
    count(g);
    return mesh;
  };

  // Hülle
  add(backWall(), "brick");
  add(new BoxGeometry(0.4, HEIGHT, DEPTH), "brick", [-0.2, HEIGHT / 2, DEPTH / 2]);
  add(new BoxGeometry(0.4, HEIGHT, DEPTH), "brick", [WIDTH + 0.2, HEIGHT / 2, DEPTH / 2]);
  add(new BoxGeometry(WIDTH, 0.2, DEPTH), "floor", [WIDTH / 2, -0.1, DEPTH / 2]);
  add(new BoxGeometry(WIDTH + 0.8, 0.2, DEPTH), "beam", [WIDTH / 2, HEIGHT + 0.1, DEPTH / 2]).castShadow = false;
  for (let i = 0; i < 5; i++) add(bevelBox(0.22, 0.26, DEPTH), "beam", [1 + i * 1.9, HEIGHT - 0.13, DEPTH / 2]);
  add(windowBars(), "iron");
  add(new PlaneGeometry(7, 6), "sky", [4.8, 2.4, -2.2]).castShadow = false;
  add(new CircleGeometry(0.6, 40).scale(1.3, 0.6, 1).rotateX(-Math.PI / 2), "oil", [6.1, 0.004, 3.6]).castShadow = false;

  // Zahnradwerk links und rechts vom Fenster
  const wheels: { mesh: Mesh; speed: number }[] = [];
  const sizes = [gear(36, 0.16, 6), gear(24, 0.2, 5), gear(16, 0.22, 0)];
  const metal: MaterialKey[] = ["brass", "copper", "steel", "iron"];
  for (let i = 0; i < 46; i++) {
    const kind = i % 3, radius = [0.42, 0.27, 0.15][kind] * (0.8 + random() * 0.4);
    const left = i % 2 === 0, col = Math.floor(i / 2) % 6, line = Math.floor(i / 12);
    const mesh = add(sizes[kind], metal[i % 4], [(left ? 0.5 : 6.4) + col * 0.52 + random() * 0.1, 0.75 + line * 0.86 + random() * 0.25, 0.14 + (i % 4) * 0.09], true);
    mesh.scale.set(radius, radius, 0.4);
    wheels.push({ mesh, speed: (left ? 1 : -1) * (0.35 / radius) * (kind % 2 ? 1 : -1) });
  }

  // Kessel, Fässer, Rohre
  add(lathe(BOILER, 96), "copper", [8.5, 0, 1.1]);
  add(lathe(BOILER, 96).scale(0.7, 0.75, 0.7), "paint", [7.3, 0, 0.85]);
  for (let i = 0; i < 7; i++) add(lathe(BARREL, 56), i % 2 ? "beam" : "leather", [0.45 + (i % 3) * 0.62, i > 5 ? 0.8 : 0, 2.2 + Math.floor(i / 3) * 0.75]);
  for (let i = 0; i < 12; i++) {
    const y = 3.0 + (i % 4) * 0.22, x = i < 6 ? 0.3 + i * 0.25 : 9.3 - (i - 6) * 0.25;
    add(pipe([[x, 0.1, 0.16], [x, y, 0.16], [x + (i < 6 ? 1.5 : -1.5), y, 0.16], [x + (i < 6 ? 1.5 : -1.5), y, 2.4 + (i % 3) * 0.6]], 0.045 + (i % 3) * 0.018), i % 3 ? "copper" : "brass");
  }
  // Werkbank und Regale
  add(bevelBox(2.6, 0.09, 0.85), "beam", [3.9, 0.92, 1.5]);
  for (const [x, z] of [[2.75, 1.2], [5.05, 1.2], [2.75, 1.8], [5.05, 1.8]]) add(bevelBox(0.11, 0.9, 0.11), "beam", [x, 0.45, z]);
  add(shelf(1.9, 2.2, 0.36, 5), "beam", [9.25, 0.1, 3.4]).rotation.y = -Math.PI / 2;
  add(shelf(1.9, 2.2, 0.36, 5), "beam", [0.35, 0.8, 4.0]).rotation.y = Math.PI / 2;
  // Lampen
  for (const [x, y, z] of [[3.2, 3.1, 2.2], [7.0, 3.0, 2.6], [8.5, 0.75, 1.68]]) add(new SphereGeometry(0.09, 32, 20), "glow", [x, y, z]);

  // Instanzen: Nieten stehen, Kettenglieder laufen
  const matrix = new Matrix4(), dummy = new Object3D();
  const rivet = new SphereGeometry(0.016, 8, 5), rivets = new InstancedMesh(rivet, mats.brass, 900);
  for (let i = 0; i < 900; i++) rivets.setMatrixAt(i, matrix.makeTranslation(0.1 + (i % 150) * 0.063, 0.25 + Math.floor(i / 150) * 0.03 + (i % 2) * 0.01, 0.015));
  const link = new TorusGeometry(0.045, 0.014, 8, 14), chain = new InstancedMesh(link, mats.steel, 120);
  chain.name = "Kette";
  for (const mesh of [rivets, chain]) { mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; count(mesh.geometry, mesh.count); }
  fixed.push(rivets);
  animated.add(chain);

  // Figuren: eine läuft quer durch den Raum, eine steht und arbeitet
  const material = figureMaterial();
  const figures: Figure[] = [createFigure(material, mats.glow), createFigure(material, mats.glow)];
  for (const figure of figures) figure.root.traverse((o) => { if (o instanceof Mesh) count(o.geometry); });
  figures[1].root.position.set(6.6, 0, 2.2);
  figures[1].root.rotation.y = -0.7;
  animated.add(...figures.map((f) => f.root));

  // Kleinkram füllt auf den Zielwert auf: Flaschen und Kästen auf Bank, Boden und Regalen
  const missing = Math.max(0, target.calls - calls), perItem = Math.max(80, (target.triangles - triangles) / Math.max(1, missing));
  const bottle = lathe(BOTTLE, Math.max(6, Math.round(perItem / ((BOTTLE.length - 1) * 2)))), crate = bevelBox(0.2, 0.16, 0.18);
  const boxes = Math.floor(missing * 0.15);
  const pot = lathe(BOTTLE.map(([r, y]): [number, number] => [r * 1.5, y * 0.8]), Math.round(((perItem * missing - boxes * triangleCount(crate)) / Math.max(1, missing - boxes)) / ((BOTTLE.length - 1) * 2)));
  for (let i = 0; i < missing; i++) {
    const isBox = i < boxes, place = i % 3;
    const at: [number, number, number] = place === 0 ? [2.8 + random() * 2.2, 0.965, 1.2 + random() * 0.6]
      : place === 1 ? [9.25, 0.14 + (i % 4) * 0.55, 2.55 + random() * 1.7] : [0.35, 0.84 + (i % 4) * 0.55, 3.15 + random() * 1.7];
    if (isBox) at[1] += 0.08;
    const key: MaterialKey = isBox ? (i % 2 ? "paint" : "leather") : i % 5 === 0 ? "glass" : metal[i % 4];
    const mesh = add(isBox ? crate : key === "glass" ? bottle : pot, key, at);
    mesh.rotation.y = random() * 6;
  }

  // Alles wird gezeichnet, auch was am Bildrand liegt: Die Last soll in jeder Ansicht gleich sein.
  for (const object of [...fixed, animated]) object.traverse((o) => { o.frustumCulled = false; });

  root.add(animated);
  const pose = (t: number) => {
    for (const { mesh, speed } of wheels) mesh.rotation.z = t * speed;
    for (let i = 0; i < chain.count; i++) {
      const y = ((i * 0.062 + t * 0.6) % (chain.count * 0.031));
      const up = i % 2 === 0;
      dummy.position.set(up ? 2.35 : 2.62, up ? 4 - y : 0.3 + y, 0.75);
      dummy.rotation.set(0, i % 4 < 2 ? 0 : Math.PI / 2, 0);
      dummy.scale.set(0.8, 1.2, 0.8);
      dummy.updateMatrix();
      chain.setMatrixAt(i, dummy.matrix);
    }
    chain.instanceMatrix.needsUpdate = true;
    // Hin und her mit 1,4 m/s zwischen x = 2 und x = 7,6
    const span = 5.6, way = (t * 1.4) % (2 * span), forward = way < span;
    figures[0].root.position.set(2 + (forward ? way : 2 * span - way), 0, 3.3);
    figures[0].root.rotation.y = forward ? Math.PI / 2 : -Math.PI / 2;
    figures[0].pose(t);
    figures[1].pose(t * 0.35);
  };
  pose(0);
  return { root, animated, fixed, pose, triangles: Math.round(triangles), calls };
}

// Boden, Wände und Decke von Werkstatt und Maschinenraum im Graukasten, raumlokal. Alle anderen Räume: greyOutline.ts. Wandflächen zeigen nur nach innen, von außen sieht man hindurch
// (grundriss.md, „Verdeckende Wände“). Schatten werfen sie trotzdem. Die Vorderwand fehlt, dort liegen Schnittkanten.
import { DoubleSide, Group, Mesh, MeshBasicNodeMaterial, Path, PlaneGeometry, Shape, ShapeGeometry, CanvasTexture, RepeatWrapping, SRGBColorSpace, MeshStandardNodeMaterial, type BufferGeometry, type Material } from "three/webgpu";
import type { GreyKit } from "./greyKit.ts";
import { ROOM_SIZE } from "./roomSize.ts";


const { width: W, depth: D } = ROOM_SIZE;
/** Öffnungen aus dem Grundriss: Tür in der rechten Wand (z, Höhe), Fenster in der Rückwand der Werkstatt (x, Höhe) */
export const DOOR_OPENING = { from: 0.95, to: 2.05, height: 2.35 } as const;
const WINDOW = { from: 3.5, to: 6.1, bottom: 2.45, top: 3.85 } as const;

/** Wand in der xy-Ebene, blickt nach +Z, mit rechteckigen Löchern. */
function wall(width: number, height: number, holes: [x0: number, x1: number, y0: number, y1: number][]): BufferGeometry {
  const shape = new Shape().moveTo(0, 0).lineTo(width, 0).lineTo(width, height).lineTo(0, height).closePath();
  for (const [x0, x1, y0, y1] of holes) shape.holes.push(new Path().moveTo(x0, y0).lineTo(x0, y1).lineTo(x1, y1).lineTo(x1, y0).closePath());
  return new ShapeGeometry(shape);
}

/** Fugen im Meterraster, damit man Maße und Bewegung schätzen kann. */
export function planks(rows: number, columns: number): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = "rgb(0 0 0 / 0.16)";
  for (let i = 0; i < rows; i++) c.fillRect(0, (i * 256) / rows, 256, 2);
  for (let r = 0; r < rows; r++) for (let i = 0; i < columns; i++) c.fillRect(((i + (r % 2) / 2) * 256) / columns, (r * 256) / rows, 2, 256 / rows);
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildGreyShell(k: GreyKit, room: string, height: number): Group {
  const root = new Group();
  const surface = (color: number, map: CanvasTexture) => {
    const m = new MeshStandardNodeMaterial({ color, map, roughness: 0.92 });
    m.shadowSide = DoubleSide;
    return m;
  };
  const steel = room === "maschinenraum";
  const walls = surface(steel ? 0x6d6163 : 0x86706a, planks(steel ? 1 : 8, steel ? 1 : 3));
  const floor = surface(steel ? 0x54474a : 0x64493d, planks(steel ? 2 : 5, 1));
  const add = (geometry: BufferGeometry, material: Material, at: [number, number, number], rotation: [number, number, number] = [0, 0, 0]) => {
    const o = new Mesh(geometry, material);
    o.position.set(...at);
    o.rotation.set(...rotation);
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    return o;
  };
  const h = Math.PI / 2, { from, to } = DOOR_OPENING;
  // ShapeGeometry und die Ebenen tragen UV in Metern, eine Kachel ist 1 m groß.
  add(wall(W, height, steel ? [] : [[WINDOW.from, WINDOW.to, WINDOW.bottom, WINDOW.top]]), walls, [0, 0, 0]);
  add(wall(D, height, []), walls, [0, 0, D], [0, h, 0]);
  add(wall(D, height, [[from, to, 0, DOOR_OPENING.height]]), walls, [W, 0, 0], [0, -h, 0]);
  add(wall(W, D, []), floor, [0, 0, D], [-h, 0, 0]);
  add(wall(W, D, []), walls, [0, height, 0], [h, 0, 0]);

  if (!steel) {
    // Laibung und Abendhimmel, vor dem die Sprossen stehen.
    const { from: x0, to: x1, bottom, top } = WINDOW, w = x1 - x0, t = top - bottom, mid = (x0 + x1) / 2;
    add(new PlaneGeometry(w, 0.4), walls, [mid, bottom, -0.2], [-h, 0, 0]);
    add(new PlaneGeometry(w, 0.4), walls, [mid, top, -0.2], [h, 0, 0]);
    add(new PlaneGeometry(0.4, t), walls, [x0, (bottom + top) / 2, -0.2], [0, h, 0]);
    add(new PlaneGeometry(0.4, t), walls, [x1, (bottom + top) / 2, -0.2], [0, -h, 0]);
    const sky = add(new PlaneGeometry(w + 1.4, t + 1), new MeshBasicNodeMaterial({ color: 0xe8894a }), [mid, (bottom + top) / 2, -0.7]);
    sky.castShadow = false;
    for (const x of [1, 2, 3]) root.add(k.box([0.05, t, 0.05], [x0 + (x * w) / 4, (bottom + top) / 2, -0.3], "dark"));
    root.add(k.box([w, 0.05, 0.05], [mid, bottom + t * 0.55, -0.3], "dark"));
  }
  // Schnittkanten zur Kamera
  const cut = new MeshBasicNodeMaterial({ color: 0x140e10 });
  const edge = (w: number, tall: number, x: number, y: number) => { const o = add(new PlaneGeometry(w, tall), cut, [x, y, D]); o.castShadow = o.receiveShadow = false; };
  edge(W + 0.8, 3, W / 2, -1.5);
  edge(W + 0.8, 3, W / 2, height + 1.5);
  edge(0.4, height, -0.2, height / 2);
  edge(0.4, height, W + 0.2, height / 2);
  return root;
}

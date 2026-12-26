// Zeichnet einen Gegenstand als Holzschnitt, allein aus seinem 3D-Modell: Umriss des Ganzen, Umrisse von Kork und Beschlag, Schraffur
// im Schatten und, wenn welche da ist, die Flüssigkeit. So braucht kein Rezept eine eigene Zeichnung (NF-W-01). Gerechnet wird ohne
// Grafikkarte in einem kleinen Raster, deshalb ist das Bild überall gleich.
import { Box3, Matrix4, Vector3, type Mesh, type Object3D } from "three/webgpu";
import { BOXES } from "@engine/render/RecipeBook/layout.ts";
import { byHand, type Loose, type P } from "./marks.ts";
import { outlines } from "./outlines.ts";

/** Feinheit: Rasterpunkte je Maß der Doppelseite */
const FINE = 2;
const SOLID = 1, LIQUID = 2, GLASS = 3;
/** Blick leicht von oben, dann sieht man Rand und Flüssigkeit als Ellipse */
const LOOK = 0.2;
const LIGHT = new Vector3(-0.62, 0.55, 0.56).normalize();
export type Frame = { w: number; h: number; /** Höhe der Tischkante, darauf steht das Gefäß */ table: number };
type Raster = { w: number; h: number; kind: Uint8Array; glass: Uint8Array; normal: Float32Array };

const kindOf = (mesh: Mesh) => { const name = (mesh.material as { name: string }).name.replace("mat:", ""); return /^(leuchten|wasser)/.test(name) ? LIQUID : /^glas/.test(name) ? GLASS : SOLID; };

/** Malt alle Dreiecke in das Raster. Glas verdeckt nichts, es zählt nur für den Umriss und die Schraffur. */
function raster(root: Object3D, { w, h, table }: Frame): Raster {
  root.updateMatrixWorld(true);
  const meshes: Mesh[] = [], look = new Matrix4().makeRotationX(LOOK), box = new Box3();
  root.traverseVisible((o) => { if ((o as Mesh).isMesh && !o.name.startsWith("hotspot")) meshes.push(o as Mesh); });
  for (const m of meshes) box.expandByObject(m);
  const size = box.getSize(new Vector3()), mid = box.getCenter(new Vector3()), scale = Math.min((table - 38) / size.y, (w * 0.64) / Math.max(size.x, 0.001));
  const W = w * FINE, H = h * FINE, out: Raster = { w: W, h: H, kind: new Uint8Array(W * H), glass: new Uint8Array(W * H), normal: new Float32Array(W * H * 3) };
  const depth = new Float32Array(W * H).fill(-Infinity), skin = new Float32Array(W * H).fill(-Infinity), n = new Vector3();
  const corner = [new Vector3(), new Vector3(), new Vector3()] as const, foot = (table + 16 - (size.y * scale) / 2) * FINE;
  const put = (kind: number, i: number, z: number) => {
    if (kind === GLASS) out.glass[i] = 1; else if (z > depth[i]!) { depth[i] = z; out.kind[i] = kind; }
    if (z > skin[i]!) { skin[i] = z; out.normal.set([n.x, -n.y, n.z], i * 3); }
  };
  const plot = (kind: number) => {
    const [a, b, c] = corner, area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(area) < 1e-9) return;
    n.subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize();
    if (n.z < 0) n.negate();
    const x1 = Math.min(W - 1, Math.max(a.x, b.x, c.x)), y1 = Math.min(H - 1, Math.max(a.y, b.y, c.y));
    for (let y = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))); y <= y1; y++) for (let x = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))); x <= x1; x++) {
      const v = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / area, t = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / area;
      if (v < 0 || t < 0 || v + t > 1) continue;
      const i = y * W + x, z = a.z + v * (b.z - a.z) + t * (c.z - a.z);
      put(kind, i, z);
    }
  };
  for (const mesh of meshes) {
    const { position } = mesh.geometry.attributes, index = mesh.geometry.index, count = index?.count ?? position!.count, kind = kindOf(mesh);
    for (let i = 0; i < count; i += 3) {
      for (const k of [0, 1, 2] as const) {
        const v = corner[k].fromBufferAttribute(position!, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld).sub(mid).applyMatrix4(look).multiplyScalar(scale * FINE);
        v.set(v.x + W / 2, foot - v.y, v.z);
      }
      plot(kind);
    }
  }
  return out;
}

/** Schnittlinien im Schatten. Sie folgen der Rundung, und je dunkler es ist, desto dichter und kräftiger stehen sie. */
function hatching({ w, h, kind, glass, normal }: Raster, color: string): Loose[] {
  const out: Loose[] = [], gap = 4.6 * FINE;
  for (let row = 0; row * gap < h; row++) {
    let run: P[] = [], dark = 0;
    const flush = () => { if (run.length > 5) out.push({ kind: "line", points: run, width: 1.1 + (1.9 * dark) / run.length, color }); run = []; dark = 0; };
    for (let x = 0; x < w; x += FINE) {
      const base = Math.round(row * gap), at = base * w + x, y = Math.min(h - 1, Math.round(base + 5 * FINE * (normal[at * 3 + 2]! || 0))), i = y * w + x, solid = kind[i] === SOLID;
      const lit = normal[i * 3]! * LIGHT.x + normal[i * 3 + 1]! * LIGHT.y + normal[i * 3 + 2]! * LIGHT.z, shade = 1 - lit + (solid ? 0.22 : 0);
      if ((solid || glass[i]) && shade > [0.62, 0.95, 0.76, 1.1][row % 4]!) { run.push(byHand([x / FINE, y / FINE], 0.5)); dark += Math.min(1, shade - 0.4); } else flush();
    }
    flush();
  }
  return out;
}

/** Lichtkante am Glas und ein paar Blasen, wie sie der Holzschnitt der Doppelseite auch hat. Orte aus der Fläche der Flüssigkeit. */
function sparkle({ w, h, kind }: Raster, { ink, paper }: VesselInk): Loose[] {
  const rows = Array.from({ length: h }, (_, y) => { let a = -1, b = -1; for (let x = 0; x < w; x++) if (kind[y * w + x] === LIQUID) { if (a < 0) a = x; b = x; } return [a, b] as const; }), full = rows.flatMap(([a], y) => (a < 0 ? [] : [y]));
  const top = full[0], low = full.at(-1);
  if (top === undefined || low === undefined || low - top < 40 * FINE) return [];
  const at = (up: number, over: number): P => { const y = Math.round(low - up * (low - top)), [a, b] = rows[y]!; return [(a + over * (b - a)) / FINE, y / FINE]; };
  const ring = ([x, y]: P, r: number): P[] => Array.from({ length: 13 }, (_, i) => byHand([x + r * Math.cos(i * 0.5236), y + r * Math.sin(i * 0.5236)], 0.4));
  const bubbles = ([[0.24, 0.52, 5], [0.42, 0.66, 3.6], [0.55, 0.45, 2.8]] as const).map(([up, over, r]) => ring(at(up, over), r));
  const edge = Array.from({ length: 9 }, (_, i) => byHand(at(0.14 + i * 0.045, 0.13), 0.5));
  return [{ kind: "line", points: edge, width: 3.2, color: paper }, ...bubbles.flatMap((points): Loose[] => [{ kind: "fill", points, color: paper }, { kind: "line", points, width: 1.8, color: ink }])];
}
export type VesselInk = { ink: string; paper: string; fill: string };
/** Striche des Gefäßes in der Reihenfolge, in der man es zeichnet. `full`: mit Flüssigkeit */
export function drawVessel(root: Object3D, frame: Frame, { ink, paper, fill }: VesselInk, full: boolean): Loose[] {
  const picture = raster(root, frame), { w, h, kind, glass } = picture;
  const around = (test: (i: number) => boolean) => outlines((x, y) => test(y * w + x), w, h).map((line) => line.map(([x, y]): P => byHand([x / FINE, y / FINE], 0.9)));
  const whole = around((i) => kind[i]! > 0 || glass[i]! > 0), solid = around((i) => kind[i] === SOLID), liquid = full ? around((i) => kind[i] === LIQUID) : [];
  const lines = (list: P[][], width: number): Loose[] => list.map((points) => ({ kind: "line", points, width, color: ink }));
  const fills = (list: P[][], color: string, edge = 0): Loose[] => list.map((points) => ({ kind: "fill", points, color, edge }));
  const rise = (list: Loose[]) => list.map((m): Loose => ({ ...m, rise: true }));
  return [...fills(whole.slice(0, 1), paper, 13), ...rise(fills(liquid.slice(0, 1), fill)), ...lines(whole.slice(0, 3), 5.4), ...rise(lines(liquid.slice(0, 2), 3)), ...(full ? rise(sparkle(picture, { ink, paper, fill })) : []), ...lines(solid.slice(0, 8), 2.8), ...hatching(picture, ink)];
}

/** Rahmen der Doppelseite, die Tischkante liegt wie dort (RecipeBook/Vessel.tsx) */
const PICTURE: Frame = { w: BOXES.picture.w, h: BOXES.picture.h, table: 262 };
/** Fertige Zeichnungen je Modell, mit Namen statt Farben: Das Raster kostet rund 100 ms, darauf soll beim Aufschlagen und Herstellen niemand warten. */
const drawn = new WeakMap<Object3D, Partial<Record<"full" | "empty", readonly Loose[]>>>();
export function vesselOf(root: Object3D, inks: VesselInk, full: boolean): Loose[] {
  const known = drawn.get(root) ?? {};
  drawn.set(root, known);
  const list = (known[full ? "full" : "empty"] ??= drawVessel(root, PICTURE, { ink: "ink", paper: "paper", fill: "fill" }, full));
  return list.map((m) => ({ ...m, color: inks[m.color as keyof VesselInk] }) as Loose);
}
/** Zeichnet beides vor, in ruhigen Augenblicken (ui/book/warm.ts). */
export async function sketch(root: Object3D, turn: () => Promise<void>): Promise<void> {
  for (const full of [false, true]) { await turn(); vesselOf(root, { ink: "", paper: "", fill: "" }, full); }
}

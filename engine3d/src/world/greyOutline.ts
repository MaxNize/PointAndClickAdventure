// Schale eines Raums mit beliebigem Umriss im Graukasten, raumlokal: eine Wand je Kante mit Türöffnungen, Boden, Podeste,
// Rampen und Decke. Ein offener Raum (`frame.open`) hat keine Decke und nur die genannten Wände. Wandflächen zeigen nur nach innen, von außen sieht man hindurch.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardNodeMaterial, ShapeUtils, Vector2, type CanvasTexture } from "three/webgpu";
import type { Point } from "@engine/core/schema/index.ts";
import { DOOR_SIZE } from "./doors.ts";
import { planks } from "./greyShell.ts";
import { DEFAULT_OUTLINE, floorHeight, signedArea, wallsOf } from "./roomShape.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { Room3D, Vec3 } from "./schema.ts";

type Corner = { p: Vec3; uv: [number, number] };
/** Farben von Wand und Boden */
const COLORS: Record<string, [wall: number, floor: number]> = { foyer: [0xa8705a, 0x6a4038], galerie: [0x7a4a4c, 0x5e3a3e], buehne: [0x6a3438, 0x5a3a2e] };

function surface(triangles: Corner[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(triangles.flatMap((c) => c.p), 3));
  g.setAttribute("uv", new Float32BufferAttribute(triangles.flatMap((c) => c.uv), 2));
  g.computeVertexNormals();
  return g;
}

/** Waagerechtes oder geneigtes Vieleck über dem Grundriss, eine Kachel ist 1 m groß. `up`: Oberseite sichtbar */
function plate(ring: readonly Point[], height: (p: Point) => number, up: boolean): Corner[] {
  const faces = ShapeUtils.triangulateShape(ring.map(([x, y]) => new Vector2(x, y)), []), corner = (p: Point): Corner => ({ p: [p[0] * U, height(p), p[1] * U], uv: [p[0] * U, p[1] * U] });
  return faces.flatMap((f) => {
    const t = f.map((i) => ring[i!]!), down = signedArea(t) > 0;
    return (down === up ? [...t].reverse() : t).map(corner);
  });
}

/** Senkrechte Fläche über der Strecke a–b, sichtbar von der Seite, auf der `inside` liegt */
function wall(a: Point, b: Point, inside: Point, [a0, a1]: [number, number], [b0, b1]: [number, number]): Corner[] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) * U, at = (p: Point, h: number, u: number): Corner => ({ p: [p[0] * U, h, p[1] * U], uv: [u, h] });
  const [q0, q1, q2, q3] = [at(a, a0, 0), at(b, b0, length), at(b, b1, length), at(a, a1, 0)];
  const left = (b[0] - a[0]) * (inside[1] - a[1]) - (b[1] - a[1]) * (inside[0] - a[0]) > 0;
  return left ? [q0, q1, q2, q0, q2, q3] : [q0, q2, q1, q0, q3, q2];
}

const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const centerOf = (ring: readonly Point[]): Point => [0, 1].map((k) => ring.reduce((s, p) => s + p[k]!, 0) / ring.length) as [number, number];

/** Türöffnungen in der Wand a–b als Anteile ihrer Länge, von a nach b. Was sich überschneidet, ist eine Öffnung. */
function holesIn(a: Point, b: Point, doors: readonly Point[]): [from: number, to: number][] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), [dx, dy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], half = DOOR_SIZE.width / 2 / U, holes: [number, number][] = [];
  for (const [px, py] of doors) {
    const [x, y] = [px - a[0], py - a[1]], t = x * dx + y * dy, from = Math.max(0, (t - half) / length), to = Math.min(1, (t + half) / length);
    if (Math.abs(x * dy - y * dx) * U < 0.5 && to > from) holes.push([from, to]);
  }
  return holes.sort((p, q) => p[0] - q[0]).reduce<[number, number][]>((out, [from, to]) => {
    const last = out.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to); else out.push([from, to]);
    return out;
  }, []);
}

export function buildGreyOutline({ id, frame, doors, assets }: Room3D): Group {
  const root = new Group(), { height: H, floor = [] } = frame, ring = frame.outline ?? DEFAULT_OUTLINE, middle = centerOf(ring), ground = (p: Point) => floorHeight(floor, p);
  const [wallColor, floorColor] = COLORS[id] ?? [0x86706a, 0x64493d];
  const add = (triangles: Corner[], color: number, map: CanvasTexture, shadow = true) => {
    if (!triangles.length) return;
    const m = new MeshStandardNodeMaterial({ color, map, roughness: 0.92 }), o = new Mesh(surface(triangles), m);
    m.shadowSide = DoubleSide;
    o.castShadow = shadow;
    o.receiveShadow = true;
    root.add(o);
  };
  const openings = Object.values(doors).map((d) => assets.find((a) => a.id === d.asset)?.at).filter((p) => p !== undefined);
  const walls = wallsOf(frame).flatMap(([a, b]) => {
    const full = (t0: number, t1: number, from: number): Corner[] => (t1 - t0 < 1e-6 ? [] : wall(mix(a, b, t0), mix(a, b, t1), middle, [from, H], [from, H]));
    const holes = holesIn(a, b, openings), starts = [0, ...holes.map(([, to]) => to)], ends = [...holes.map(([from]) => from), 1];
    return [...starts.flatMap((from, i) => full(from, ends[i]!, 0)), ...holes.flatMap(([t0, t1]) => full(t0, t1, DOOR_SIZE.height))];
  });
  add(walls, wallColor, planks(3, 1));
  if (!frame.open) add(plate(ring, () => H, false), wallColor, planks(1, 1));
  // Podeste und Rampen stehen als Körper auf dem Boden, Stufen zeichnet der Graukasten als Treppe.
  const raised = floor.flatMap((f) => {
    if (!f.area) return [];
    if (f.from && f.to && f.steps) {
      const { from, to, steps } = f, xs = f.area.map((p) => p[0]), [x0, x1] = [Math.min(...xs), Math.max(...xs)];
      return Array.from({ length: steps }, (_, i) => {
        const [y0, y1] = [i, i + 1].map((k) => from.y + ((to.y - from.y) * k) / steps), h = from.h + ((to.h - from.h) * (i + 0.5)) / steps, area: Point[] = [[x0, y0!], [x1, y0!], [x1, y1!], [x0, y1!]];
        return block(area, () => h);
      }).flat();
    }
    return block(f.area, ground);
  });
  add(floor.length && floor.every((f) => f.area === undefined) ? plate(ring, ground, true) : plate(ring, () => 0, true), floorColor, planks(2, 2));
  add(raised, floorColor, planks(5, 1));
  return root;
}

/** Oberseite und Seiten einer erhöhten Fläche bis zum Boden */
function block(area: readonly Point[], height: (p: Point) => number): Corner[] {
  const c = centerOf(area), inset = (p: Point) => height(mix(p, c, 0.001));
  return [...plate(area, inset, true), ...area.flatMap((a, i) => {
    const b = area[(i + 1) % area.length]!, outside: Point = [a[0] + b[0] - c[0], a[1] + b[1] - c[1]];
    return wall(a, b, outside, [0, inset(a)], [0, inset(b)]);
  })];
}

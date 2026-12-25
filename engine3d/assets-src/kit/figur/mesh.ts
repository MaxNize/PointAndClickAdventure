// Baut Teile einer Figur: Flächen aus einer Formel, Stoff mit Dicke und runder Kante, Schnüre. Alles entsteht in der Bindehaltung
// in Metern, UV und Normalen inbegriffen. Gewichte kommen von den nächsten Punkten der Vorlage, Skelett und Bewegungen gelten weiter.
import type { Vector3 } from "three";
import type { SourcePart } from "../import/read.ts";
import { clamp, smooth, v3, type FreshPart, type RGB, type Surface } from "./shape.ts";
import { borrow, weighted, type Skin } from "./weights.ts";

type GridLook = { /** u läuft rundum */ closed?: boolean; /** Von der anderen Seite sichtbar */ flip?: boolean; /** Verschiebung entlang der Normalen */ offset?: number; wear?: (u: number, v: number) => number; id?: number; color?: RGB };
type Sheet = { p: Vector3[]; n: Vector3[] };
/** Zwei Dreiecke je Feld eines Rasters mit `cols` Punkten je Zeile ab `base` */
function faces(index: number[], base: number, [nu, nv]: readonly [number, number], cols: number, flip = false): void {
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * cols + i, b = a + 1, c = a + cols, d = c + 1; index.push(...(flip ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); }
}
/** Punkte und Normalen eines Rasters. Rundum geschlossen hat die Naht auf beiden Seiten dieselbe Normale. */
function sheet(nu: number, nv: number, at: Surface, closed: boolean): Sheet {
  const cols = nu + 1, p: Vector3[] = [], n: Vector3[] = [], column = (i: number) => (closed ? ((i % nu) + nu) % nu : clamp(i, 0, nu)), get = (i: number, j: number) => p[clamp(j, 0, nv) * cols + column(i)]!;
  const each = (f: (i: number, j: number) => void) => { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) f(i, j); };
  each((i, j) => { p.push(at(i / nu, j / nv)); });
  each((i, j) => { const m = get(i, j + 1).clone().sub(get(i, j - 1)).cross(get(i + 1, j).clone().sub(get(i - 1, j))); n.push(m.lengthSq() > 1e-18 ? m.normalize() : (n.at(-1)?.clone() ?? v3(0, 1, 0))); });
  return { p, n };
}
/** Strecke entlang einer Reihe von Punkten */
function run(line: readonly Vector3[]): number[] { const out = [0]; for (let i = 1; i < line.length; i++) out.push(out[i - 1]! + line[i]!.distanceTo(line[i - 1]!)); return out; }
type Cloth = { thick: number; closed?: boolean; inside?: Net; /** Welche Kanten offen sind: o oben, u unten, s Seiten */ open?: string; id?: number };
/** Offene Kanten nutzen sich ab: unten, und wo die Bahn seitlich endet */
const frayed = (open: string, closed: boolean) => (u: number, v: number): number => Math.max(open.includes("u") ? smooth(0.96, 1, v) : 0, closed ? 0 : smooth(0.97, 1, Math.abs(u - 0.5) * 2));
type Cord = { fibre?: boolean; id?: number; up?: Vector3; length?: number; taper?: boolean };
/** Sammelt Punkte und Dreiecke eines Teils. */
export class Net {
  readonly position: number[] = []; readonly normal: number[] = []; readonly uv: number[] = []; readonly color: number[] = []; readonly second: number[] = []; readonly along: number[] = []; readonly index: number[] = [];
  readonly name: string; readonly paint: RGB;
  constructor(name: string, paint: RGB) { this.name = name; this.paint = paint; }
  get count(): number { return this.position.length / 3; }
  point(p: Vector3, n: Vector3, [u, v]: readonly [number, number], [wear, id]: readonly [number, number] = [0, 0.5], color: RGB = this.paint): number {
    this.position.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.uv.push(u, v); this.second.push(wear, id); this.color.push(...color);
    return this.count - 1;
  }
  /** Raster aus `nu` mal `nv` Feldern. Von außen gesehen läuft u nach rechts und v nach unten. Gibt Punkte und Normalen zurück. */
  grid(nu: number, nv: number, at: Surface, { closed = false, flip = false, offset = 0, wear = () => 0, id = 0.5, color }: GridLook = {}): Sheet {
    const cols = nu + 1, { p, n } = sheet(nu, nv, at, closed), base = this.count, half = Math.floor(nv / 2) * cols;
    const across = run(p.slice(half, half + cols)), down = run(Array.from({ length: nv + 1 }, (_, j) => p[j * cols]!));
    p.forEach((q, k) => { const i = k % cols, j = Math.floor(k / cols), m = n[k]!; this.point(q.clone().addScaledVector(m, offset), flip ? m.clone().negate() : m, [across[i]!, down[j]!], [wear(i / nu, j / nv), id], color); });
    faces(this.index, base, [nu, nv], cols, flip);
    return { p, n };
  }
  /** Runde Kante der Dicke `thick` entlang der Punkte `ids`, `away`: Schritt zum Nachbarn auf der Fläche */
  private rim({ p, n }: Sheet, ids: readonly number[], away: number, { thick, id, flip }: { thick: number; id: number; flip: boolean }): void {
    const rows = 4, base = this.count;
    for (let r = 0; r <= rows; r++) { const a = (r / rows) * Math.PI; ids.forEach((k, i) => { const m = n[k]!, q = m.clone().multiplyScalar(Math.cos(a)).addScaledVector(p[k]!.clone().sub(p[k + away]!).normalize(), Math.sin(a)); this.point(p[k]!.clone().addScaledVector(m, -thick / 2).addScaledVector(q, thick / 2), q, [i * 0.003, r * 0.001], [0.7, id]); }); }
    faces(this.index, base, [ids.length - 1, rows], ids.length, flip);
  }
  /** Innenseite eines Stoffs. Liegt sie in einem eigenen Netz, genügt sie gröber. */
  private lining(nu: number, nv: number, at: Surface, { thick, closed, inside, id }: Cloth & { closed: boolean; id: number }): void {
    if (inside) inside.grid(closed ? nu : Math.ceil(nu / 2), Math.ceil(nv / 2.5), at, { closed, flip: true, offset: -thick, id });
    else this.grid(nu, nv, at, { closed, flip: true, offset: -thick, id });
  }
  /** Stoff mit Dicke: außen, innen (in `inside`, sonst hier) und runde Kanten an den offenen Seiten. */
  cloth(nu: number, nv: number, at: Surface, { thick, closed = false, inside, open = "uv", id = 0.5 }: Cloth): void {
    const face = this.grid(nu, nv, at, { closed, id, wear: frayed(open, closed) }), cols = nu + 1;
    this.lining(nu, nv, at, { thick, closed, id, ...(inside ? { inside } : {}) });
    const row = (j: number) => Array.from({ length: cols }, (_, i) => j * cols + i), col = (i: number) => Array.from({ length: nv + 1 }, (_, j) => j * cols + i);
    const edges: readonly (readonly [side: string, ids: readonly number[], away: number, flip: boolean])[] = [["u", row(nv), -cols, false], ["o", row(0), cols, true], ["s", col(0), 1, false], ["s", col(nu), -1, true]];
    for (const [side, ids, away, flip] of edges) if (open.includes(side) && !(closed && side === "s")) this.rim(face, ids, away, { thick, id, flip });
  }
  /** Schnur mit `sides` Kanten entlang einer Kurve. `radius` je Stelle und Winkel. */
  tube(steps: number, sides: number, path: (t: number) => Vector3, radius: (t: number, a: number) => number, { fibre = false, id = 0.5, up = v3(0, 1, 0), length = 1, taper = false }: Cord = {}): void {
    const base = this.count, e = 0.5 / steps, along = (t: number) => (taper ? t : fibre ? 0.7 : 0);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, c = path(t), w = path(Math.min(1, t + e)).sub(path(Math.max(0, t - e))).normalize(), x = up.clone().cross(w).normalize(), y = w.clone().cross(x);
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2, r = radius(t, a), turn = (radius(t, a + 0.05) - radius(t, a - 0.05)) / 0.1, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)), side = x.clone().multiplyScalar(-Math.sin(a)).addScaledVector(y, Math.cos(a));
        this.point(c.clone().addScaledVector(n, r), n.multiplyScalar(r).addScaledVector(side, -turn).normalize(), [t * length, a * 0.005], [along(t), id]);
        if (fibre) this.along.push(w.x, w.y, w.z, 1);
      }
    }
    faces(this.index, base, [sides, steps], sides + 1, true);
  }
  /** Fertiges Teil. Gewichte: `skin` je Punkt oder die nächsten Punkte von `from`. */
  part(from: readonly SourcePart[], skin?: Skin): FreshPart {
    const f = (list: number[]) => Float32Array.from(list), position = f(this.position), bound = skin ? weighted(position, skin) : borrow(from, position);
    return { name: this.name, position, normal: f(this.normal), uv: f(this.uv), color: f(this.color), second: f(this.second), index: Uint32Array.from(this.index), ...bound, ...(this.along.length ? { along: f(this.along) } : {}) };
  }
}

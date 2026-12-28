// Trümmer als Körper aus ebenen Flächen: ein Vieleck wird dick gezogen und dann mit schrägen Ebenen beschnitten. So bricht Stein: große
// glatte Flächen, scharfe Kanten, keine zwei gleich. `Heap` sammelt sie und teilt große Flächen, damit gerechnetes Licht darauf verlaufen kann.
import { BufferAttribute, BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Look } from "../platz-ring/masonry.ts";
import { refine } from "../platz-stein/facets.ts";

export type Skin = Look & { /** 0 glatt, 1 körnig, für `bild-fels` */ rough?: number };
const byte = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v)));
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Body {
  readonly faces: V3[][];
  constructor(faces: V3[][]) { this.faces = faces; }
  /** Vieleck in x und z, gegen den Uhrzeiger von oben gesehen, von `low` bis `high` */
  static prism(poly: readonly V2[], low: number, high: number): Body {
    const top = poly.map(([x, z]): V3 => [x, high, z]), bottom = poly.map(([x, z]): V3 => [x, low, z]).reverse();
    return new Body([top, bottom, ...poly.map(([x, z], i): V3[] => { const [u, w] = poly[(i + 1) % poly.length]!; return [[x, low, z], [u, low, w], [u, high, w], [x, high, z]]; })]).turned();
  }
  static box(x: number, y: number, z: number): Body { return Body.prism([[-x, z], [x, z], [x, -z], [-x, -z]], -y, y); }
  /** Dreht jede Fläche so, dass ihre Normale nach außen zeigt */
  private turned(): Body {
    const all = this.faces.flat(), mid = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k]!, 0) / all.length) as unknown as V3;
    return new Body(this.faces.map((f) => { const n = normalOf(f), out: V3 = [f[0]![0] - mid[0], f[0]![1] - mid[1], f[0]![2] - mid[2]]; return dot(n, out) < 0 ? [...f].reverse() : f; }));
  }
  /** Schneidet weg, was in Richtung `way` weiter als `far` liegt, und schließt den Schnitt */
  cut(way: V3, far: number): Body {
    const n = unit(way), rim: V3[] = [], faces: V3[][] = [];
    for (const f of this.faces) {
      const over = f.map((p) => dot(p, n) - far), next: V3[] = [];
      f.forEach((a, i) => {
        const j = (i + 1) % f.length, b = f[j]!;
        if (over[i]! <= 0) next.push(a);
        if (over[i]! > 0 !== over[j]! > 0) { const t = over[i]! / (over[i]! - over[j]!), p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; next.push(p); rim.push(p); }
      });
      if (next.length > 2) faces.push(next);
    }
    if (rim.length < 3) return faces.length ? new Body(faces) : this;
    const mid: V3 = [0, 1, 2].map((k) => rim.reduce((s, p) => s + p[k]!, 0) / rim.length) as unknown as V3, side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0])), up = cross(n, side), angle = (p: V3) => { const d: V3 = [p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]]; return Math.atan2(dot(d, up), dot(d, side)); };
    const cap = rim.sort((a, b) => angle(a) - angle(b)).filter((p, i, all) => { const q = all[(i + 1) % all.length]!; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-4; });
    return new Body(cap.length > 2 ? [...faces, cap] : faces);
  }
  /** Bricht Ecken und Kanten ab. `size`: halbe Ausdehnung, `share`: wie viel höchstens fehlt */
  chipped(roll: () => number, size: V3, many: number, share: number): Body {
    let out = new Body(this.faces);
    for (let i = 0; i < many; i++) { const way = unit([roll() - 0.5, (roll() - 0.35) * 0.9, roll() - 0.5]); out = out.cut(way, (Math.abs(way[0]) * size[0] + Math.abs(way[1]) * size[1] + Math.abs(way[2]) * size[2]) * (1 - share * (0.25 + 0.75 * roll()))); }
    return out;
  }
}
const normalOf = (f: readonly V3[]): V3 => { let n: V3 = [0, 0, 0]; for (let i = 1; i < f.length - 1; i++) { const [a, b, c] = [f[0]!, f[i]!, f[i + 1]!], k = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]); n = [n[0] + k[0], n[1] + k[1], n[2] + k[2]]; } return unit(n); };

/** Richtet einen Körper so aus, dass sein Oben entlang `up` zeigt, davor um die Hochachse gedreht */
export const leaning = (at: V3, spin: number, up: V3): Matrix4 => { const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...up).normalize()).multiply(new Quaternion().setFromEuler(new Euler(0, spin, 0))); return new Matrix4().compose(new Vector3(...at), q, new Vector3(1, 1, 1)); };

export class Heap {
  private readonly at: number[] = [];
  private readonly out: number[] = [];
  private readonly color: number[] = [];
  private readonly rough: number[] = [];
  private readonly index: number[] = [];
  /** Eine Ecke mit eigener Normalen und eigenem Aussehen */
  corner(p: V3, n: V3, { tone = 0, dirt = 0, wear = 0, rough = 0.5 }: Skin): number { this.at.push(...p); this.out.push(...n); this.color.push(255, byte(wear), byte(dirt), byte(tone * 0.5 + 0.502)); this.rough.push(rough); return this.at.length / 3 - 1; }
  triangle(a: number, b: number, c: number): void { this.index.push(a, b, c); }
  /** Setzt einen Körper ab. `step`: längste Kante im Netz, `lie`: was darunter im Boden steckt, fällt weg */
  put(body: Body, where: Matrix4, skin: Skin, step: number, lie: (x: number, z: number) => number): void {
    const v = new Vector3(), move = (p: V3): V3 => { v.set(...p).applyMatrix4(where); return [v.x, v.y, v.z]; };
    for (const face of body.faces) {
      const f = face.map(move), n = normalOf(f);
      if (n[1] < -0.55 || f.every(([x, y, z]) => y < lie(x, z) - 0.02)) continue;
      const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0])), up = cross(n, side), o = f[0]!, flat = f.map((p): V2 => { const d: V3 = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; return [dot(d, side), dot(d, up)]; }), { points, triangles } = refine(flat, () => step), first = this.at.length / 3;
      for (const [s, t] of points) this.corner([o[0] + side[0] * s + up[0] * t, o[1] + side[1] * s + up[1] * t, o[2] + side[2] * s + up[2] * t], n, skin);
      for (const i of triangles) this.index.push(first + i);
    }
  }
  done(): BufferGeometry {
    const g = new BufferGeometry(), many = this.at.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(this.at), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from(this.out), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(many * 2), 2));
    g.setAttribute("color", new BufferAttribute(Uint8Array.from(this.color), 4, true));
    g.setIndex(this.index);
    g.userData.rough = this.rough;
    return g;
  }
}

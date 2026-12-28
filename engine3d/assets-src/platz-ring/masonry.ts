// Mauerwerk aus einzelnen Quadern: Jeder hat eine gefaste Vorderseite und eigenen Ton. Rückseiten fehlen, niemand geht um die Mauer herum.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import type { V2, V3 } from "../kit/solid.ts";

/** Rahmen: quer, Höhe, nach vorn */
export type Frame = (u: number, v: number, w: number) => V3;
export type Look = { tone?: number; dirt?: number; wear?: number };
export type Shape = { from: number; to: number; edge?: number; /** auch die Rückseite */ back?: boolean; /** ohne die vordere Fläche, sie kommt aus feineren Maschen */ open?: boolean; /** wie viel heller die gefaste Kante ist */ rub?: number } & Look;
const byte = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v)));

export class Masonry {
  private readonly at: number[] = [];
  private readonly out: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];
  private readonly n = new Vector3();
  private readonly s = new Vector3();
  private readonly t = new Vector3();

  /** Viereck mit eigener Normalen, `away` zeigt grob nach außen */
  quad(corners: readonly [V3, V3, V3, V3], away: V3, { tone = 0, dirt = 0, wear = 0 }: Look = {}): void {
    const [a, b, c, d] = corners, { n, s, t } = this;
    n.crossVectors(s.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]), t.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]));
    if (n.lengthSq() < 1e-10) return;
    const turned = n.normalize().dot(s.set(...away)) < 0, k = this.at.length / 3;
    if (turned) n.negate();
    for (const p of turned ? [d, c, b, a] : [a, b, c, d]) { this.at.push(...p); this.out.push(n.x, n.y, n.z); this.color.push(255, byte(wear), byte(dirt), byte(tone * 0.5 + 0.502)); }
    this.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  /** Waagerechtes Viereck, jede Ecke mit eigenem Aussehen */
  sheet(corners: readonly V3[], looks: readonly Look[]): void {
    const k = this.at.length / 3;
    corners.forEach((p, i) => { const { tone = 0, dirt = 0, wear = 0 } = looks[i]!; this.at.push(...p); this.out.push(0, 1, 0); this.color.push(255, byte(wear), byte(dirt), byte(tone * 0.5 + 0.502)); });
    this.index.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }

  /** Vieleck in der Ebene (quer, Höhe), nach vorn gezogen, die vordere Kante gefast */
  prism(f: Frame, face: readonly V2[], { from, to, edge = 0.035, back = false, open = false, rub = 0.35, ...look }: Shape): void {
    const mid: V2 = [face.reduce((s, p) => s + p[0], 0) / face.length, face.reduce((s, p) => s + p[1], 0) / face.length], o = f(0, 0, 0), way = (u: number, v: number, w: number) => f(u, v, w).map((x, i) => x - o[i]!) as unknown as V3;
    const inner = face.map(([u, v]): V2 => { const du = mid[0] - u, dv = mid[1] - v; return [u + Math.sign(du) * Math.min(edge, Math.abs(du)), v + Math.sign(dv) * Math.min(edge, Math.abs(dv))]; });
    const put = ([u, v]: V2, w: number) => f(u, v, w);
    if (inner.length === 4 && !open) this.quad(inner.map((p) => put(p, to)) as unknown as [V3, V3, V3, V3], way(0, 0, 1), look);
    face.forEach((p, i) => {
      const j = (i + 1) % face.length, q = face[j]!, away = way((p[0] + q[0]) / 2 - mid[0], (p[1] + q[1]) / 2 - mid[1], 0), slant = away.map((x, k) => x / (Math.hypot(...away) || 1) + way(0, 0, 1)[k]!) as unknown as V3;
      this.quad([put(p, to - edge), put(q, to - edge), put(inner[j]!, to), put(inner[i]!, to)], slant, { ...look, wear: (look.wear ?? 0) + rub });
      this.quad([put(p, from), put(q, from), put(q, to - edge), put(p, to - edge)], away, look);
    });
    if (back && face.length === 4) this.quad(face.map((p) => put(p, from)) as unknown as [V3, V3, V3, V3], way(0, 0, -1), look);
  }
  block(f: Frame, [u0, u1]: V2, [v0, v1]: V2, shape: Shape): void { if (u1 - u0 > 0.05 && v1 - v0 > 0.05) this.prism(f, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], shape); }

  done(): BufferGeometry {
    const g = new BufferGeometry(), many = this.at.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(this.at), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from(this.out), 3));
    g.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: many * 2 }, (_, i) => (i % 2 ? this.at[(i >> 1) * 3 + 1]! : this.at[(i >> 1) * 3]! + this.at[(i >> 1) * 3 + 2]!)), 2));
    g.setAttribute("color", new BufferAttribute(Uint8Array.from(this.color), 4, true));
    g.setIndex(this.index);
    return g;
  }
}

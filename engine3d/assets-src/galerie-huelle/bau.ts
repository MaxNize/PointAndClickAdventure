// Kleine Bauhilfen der Hülle: Profil um einen Pfeiler, Blattform, polierter Stein, Flächen nur nach innen.
import { BufferAttribute, type BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, merge, pick, toSoup, type V2, type V3 } from "../kit/solid.ts";

export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
export const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Kantenlänge, mit der `fliese` ohne Fuge bleibt: Der ganze Saal liegt in einer einzigen Platte. So wird daraus polierter Stein ohne Adern. */
export const SLAB = 40;
/** Polierter dunkler Stein, Tönung −1 (fast schwarz) bis 0 (rotbraun). Gehört auf ein Mesh mit `userData.tile = SLAB`. */
export const polished = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => kit.paint(kit.uv(own(g), "wall", { offset: [SLAB / 2, SLAB / 2] }), { tone });
export function stone(kit: Kit, parts: readonly BufferGeometry[]) {
  const mesh = kit.mesh(kit.merge(...parts), "fliese");
  mesh.userData.tile = SLAB;
  return mesh;
}

/** Profil [Höhe, Ausladung] um drei Seiten eines Pfeilers, der `out` vor der Wand steht. Auf Gehrung, hinten offen. */
export function collar(w: number, out: number, profile: readonly V2[], split = 1): BufferGeometry {
  const points: number[] = [], index: number[] = [], plan = (e: number): V2[] => {
    const a = w / 2 + e, b = out + e;
    return [[-a, 0], [-a, b], ...Array.from({ length: split - 1 }, (_, i): V2 => [-a + (2 * a * (i + 1)) / split, b]), [a, b], [a, 0]];
  };
  const n = split + 3;
  for (const [y, e] of profile) for (const [x, z] of plan(e)) points.push(x, y, z);
  for (let r = 0; r < profile.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i; index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
  return finish({ points, index }, { crease: 38 });
}

/** Blatt als flaches Dach: Umriss aus Mittellinie und halber Breite je Stelle, der Grat liegt `height` über der Fläche. */
export function leaf(spine: readonly V2[], half: readonly number[], height: number, base = 0): BufferGeometry {
  const points: number[] = [], n = spine.length;
  spine.forEach(([x, y], i) => {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u: V2 = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], w = half[i];
    points.push(x + u[0] * w, y + u[1] * w, base, x, y, base + (w > 0 ? height : 0), x - u[0] * w, y - u[1] * w, base);
  });
  // Beide Hälften für sich: entlang des Blatts weich schattiert, der Grat bleibt scharf
  return merge(...[0, 1].map((k) => finish({ points, index: Array.from({ length: n - 1 }, (_, i) => i * 3 + k).flatMap((a) => [a, a + 1, a + 4, a, a + 4, a + 3]) }, { crease: 70 })));
}

/** Doppelt so viele Stützstellen, dazwischen gebogen statt gerade. Für Blätter, die nah vor der Kamera stehen. */
export function bent(spine: readonly V2[], half: readonly number[]): [V2[], number[]] {
  const at = <T>(list: readonly T[], i: number) => list[Math.max(0, Math.min(list.length - 1, i))]!, mid = (a: number, b: number, c: number, d: number) => (9 * (b + c) - a - d) / 16;
  const n = 2 * spine.length - 1, between = (i: number, of: (k: number) => number) => (i % 2 ? mid(of(i / 2 - 1.5), of(i / 2 - 0.5), of(i / 2 + 0.5), of(i / 2 + 1.5)) : of(i / 2));
  return [Array.from({ length: n }, (_, i): V2 => [between(i, (k) => at(spine, k)[0]), between(i, (k) => at(spine, k)[1])]), Array.from({ length: n }, (_, i) => Math.max(0, between(i, (k) => at(half, k))))];
}

/** Scheibe aus Ringen [Radius, Tiefe], sichtbar von +Z, hinten offen. `wave` zieht jede zweite Ecke ein (Blütenrand). */
export function disc(rings: readonly V2[], segments: number, wave = 0): BufferGeometry {
  const points: number[] = [], index: number[] = [], n = rings.length;
  rings.forEach(([r, z], k) => { for (let i = 0; i < segments; i++) { const a = (i / segments) * Math.PI * 2, q = r * (i % 2 && k > 0 ? 1 - wave : 1); points.push(Math.cos(a) * q, Math.sin(a) * q, z); } });
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < segments; i++) { const j = (i + 1) % segments, a = k * segments + i, b = k * segments + j; index.push(a, a + segments, b + segments, a, b + segments, b); }
  return finish({ points, index }, { crease: 30 });
}

/** Lässt nur Dreiecke stehen, die höchstens `degrees` von `toward` abweichen. Körper an der Vorderwand sind so von draußen unsichtbar. */
export function facing(g: BufferGeometry, toward: V3, degrees: number): BufferGeometry {
  const { points, index } = toSoup(g), limit = Math.cos((degrees * Math.PI) / 180), kept: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => points.slice(index[i + k] * 3, index[i + k] * 3 + 3)), u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    if ((n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2]) / l >= limit) kept.push(index[i], index[i + 1], index[i + 2]);
  }
  return finish({ points, index: kept });
}

/**
 * Langes, grob geteiltes Stück (Gesims, Leiste): Verdeckung nur aus dem eigenen Profil, sonst zögen dunkle Enden in den
 * Raumecken Zacken über die ganze Länge.
 */
export function long(kit: Kit, g: BufferGeometry): BufferGeometry {
  const next = kit.paintAO(g, { detail: 0, distance: 0.25 });
  next.userData.long = true;
  return next;
}

/**
 * Verdeckung für das Relief, alle Materialien gegeneinander. Große Wand-, Boden- und Deckenflächen kommen hier nicht hinein
 * (`kit.ambient(false)`): Ihre Ecken liegen zu weit auseinander, dort macht die Bildkette den Schatten.
 */
export function occlude<K extends string>(kit: Kit, groups: Record<K, readonly BufferGeometry[]>): Record<K, BufferGeometry> {
  const names = Object.keys(groups) as K[], fine = names.flatMap((name, i) => groups[name].filter((g) => !g.userData.long).map((source) => {
    const g = source.clone();
    return g.setAttribute("part", new BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));
  }));
  const all = kit.paintAO(kit.merge(...fine), { distance: 0.22, detail: 0.12, growth: 0.01 }), part = all.attributes.part, index = all.index!.array;
  return Object.fromEntries(names.map((name, i) => {
    const known = new Map<number, number>(), from: number[] = [], out: number[] = [];
    for (let k = 0; k < index.length; k += 3) if (Math.round(part.getX(index[k])) === i) for (const v of [index[k], index[k + 1], index[k + 2]]) { let at = known.get(v); if (at === undefined) { known.set(v, (at = from.length)); from.push(v); } out.push(at); }
    const rest = groups[name].filter((g) => g.userData.long), baked = from.length ? [pick(all, from, out).deleteAttribute("part")] : [];
    return [name, own(kit.merge(...baked, ...rest))];
  })) as Record<K, BufferGeometry>;
}

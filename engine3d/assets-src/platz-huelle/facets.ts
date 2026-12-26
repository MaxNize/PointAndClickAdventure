// Bruchflächen: eine Fläche zerfällt in Zellen, jede ist ein flacher, geneigter Abschlag. Wo zwei sich treffen, steht ein scharfer Grat.
// Die Höhe ist das Kleinste aller Abschläge, die Zellen haben deshalb gerade Ränder und lassen sich genau ausschneiden.
type P2 = readonly [x: number, y: number];
export type Flake = { x: number; y: number; h: number; sx: number; sy: number; /** eigener Ton, 0 bis 1 */ own: number; slope(x: number, y: number): readonly [number, number] };
/** Höhlung als quadratische Form: xx, xy, yy (1/m). Wo sie klein ist, laufen die Abschläge lang. */
export type Hollow = readonly [number, number, number];
export type Cells = { flakes: readonly Flake[]; box: readonly [number, number, number, number]; hollow: Hollow; /** Höhe an einer Stelle */ at(x: number, y: number): number; /** Zellen, deren Rand hier liegen kann */ close(x: number, y: number, r: number): readonly Flake[]; size: number };

/** Höhlung `deep` quer zu einer Richtung, längs davon nur ein Teil */
export const along = (deep: number, [dx, dy]: P2, share: number): Hollow => { const l = Math.hypot(dx, dy), [c, s] = [dx / l, dy / l], low = deep * share; return [low * c * c + deep * s * s, (low - deep) * c * s, low * s * s + deep * c * c]; };
const value = (f: Flake, [a, b, c]: Hollow, x: number, y: number) => { const [dx, dy] = [x - f.x, y - f.y]; return f.h + f.sx * dx + f.sy * dy + a * dx * dx + 2 * b * dx * dy + c * dy * dy; };

/** Zellen von rund `size` Metern im Rechteck, Neigung bis `slope`, `uneven`: wie verschieden hoch sie liegen (m), daraus kommen große und kleine nebeneinander */
export function cells(roll: () => number, box: Cells["box"], size: number, slope: number, uneven: number, hollow: Hollow): Cells {
  const [x0, y0, x1, y1] = box, wide = Math.ceil((x1 - x0) / size) + 4, tall = Math.ceil((y1 - y0) / size) + 4, grid: Flake[] = [];
  for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) {
    const x = x0 + (i - 2 + 0.95 * roll()) * size, y = y0 + (j - 2 + 0.95 * roll()) * size, sx = (roll() - 0.5) * 2 * slope, sy = (roll() - 0.5) * 2 * slope;
    grid.push({ x, y, h: (roll() - 0.5) * uneven, sx, sy, own: roll(), slope: (px, py) => [sx + 2 * (hollow[0] * (px - x) + hollow[1] * (py - y)), sy + 2 * (hollow[1] * (px - x) + hollow[2] * (py - y))] });
  }
  // Eine geneigte Zelle rückt um Neigung / (2 · Höhlung) zur Seite, so weit muss die Suche reichen.
  const least = (hollow[0] + hollow[2]) / 2 - Math.hypot((hollow[0] - hollow[2]) / 2, hollow[1]), reach = Math.ceil((slope / (2 * least) + size * 1.6) / size);
  const close = (x: number, y: number, r: number) => {
    const ci = Math.floor((x - x0) / size) + 2, cj = Math.floor((y - y0) / size) + 2, n = reach + Math.ceil(r / size), out: Flake[] = [];
    for (let j = Math.max(0, cj - n); j <= Math.min(tall - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(wide - 1, ci + n); i++) out.push(grid[j * wide + i]);
    return out;
  };
  return { flakes: grid, box, hollow, size, close, at: (x, y) => { let low = Infinity; for (const f of close(x, y, 0)) low = Math.min(low, value(f, hollow, x, y)); return low; } };
}

/** Schneidet vom Vieleck ab, wo `other` tiefer liegt als `own`. Der Unterschied ist linear, weil sich das Quadrat aufhebt. */
function clip(corners: readonly P2[], own: Flake, other: Flake, k: Hollow): P2[] {
  const over = corners.map(([x, y]) => value(other, k, x, y) - value(own, k, x, y)), out: P2[] = [];
  corners.forEach((a, i) => {
    const j = (i + 1) % corners.length, b = corners[j];
    if (over[i] >= 0) out.push(a);
    if (over[i] >= 0 !== over[j] >= 0) { const t = over[i] / (over[i] - over[j]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return out;
}
const middle = (c: readonly P2[]): P2 => [c.reduce((s, p) => s + p[0], 0) / c.length, c.reduce((s, p) => s + p[1], 0) / c.length];
const span = (c: readonly P2[], [x, y]: P2) => Math.max(...c.map((p) => Math.hypot(p[0] - x, p[1] - y)));
/** Zerlegt ein Vieleck in die Zellen, die es berühren */
function split(corners: readonly P2[], all: Cells): { corners: P2[]; flake: Flake }[] {
  const at = middle(corners), near = all.close(at[0], at[1], span(corners, at));
  return near.flatMap((flake) => { let c: P2[] = [...corners]; for (const other of near) if (other !== flake && c.length > 2) c = clip(c, flake, other, all.hollow); return c.length > 2 ? [{ corners: c, flake }] : []; });
}
/** Jede kleine Zelle in jeder großen: Vielecke mit geraden Kanten, auf denen beide Höhen glatt sind */
export function overlay(big: Cells, small: Cells): { corners: P2[]; one: Flake; two: Flake }[] {
  const [x0, y0, x1, y1] = big.box, side = 8, out: { corners: P2[]; one: Flake; two: Flake }[] = [];
  for (let y = y0; y < y1; y += side) for (let x = x0; x < x1; x += side) for (const a of split([[x, y], [x + side, y], [x + side, y + side], [x, y + side]], big)) for (const b of split(a.corners, small)) out.push({ corners: b.corners, one: a.flake, two: b.flake });
  return out;
}

/**
 * Teilt ein Vieleck in Dreiecke, bis keine Kante länger ist, als `size` an ihrer Mitte erlaubt. Ob eine Kante geteilt wird, hängt nur von
 * ihr ab: Nachbarn teilen sie genauso, es entstehen keine Löcher.
 */
export function refine(corners: readonly P2[], size: (x: number, y: number) => number): { points: P2[]; triangles: number[] } {
  const points: P2[] = [...corners], known = new Map<string, number>(), done: number[] = [];
  const cut = (a: number, b: number): number => {
    const key = a < b ? `${a},${b}` : `${b},${a}`, old = known.get(key);
    if (old !== undefined) return old;
    const [p, q] = [points[a], points[b]], m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], long = Math.hypot(p[0] - q[0], p[1] - q[1]) > size(m[0], m[1]), at = long ? points.push(m) - 1 : -1;
    known.set(key, at);
    return at;
  };
  let open: [number, number, number][] = [];
  for (let i = 1; i < corners.length - 1; i++) open.push([0, i, i + 1]);
  while (open.length) {
    const next: typeof open = [];
    for (const [a, b, c] of open) {
      const ab = cut(a, b), bc = cut(b, c), ca = cut(c, a), many = Number(ab >= 0) + Number(bc >= 0) + Number(ca >= 0);
      if (!many) done.push(a, b, c);
      else if (many === 3) next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else {
        // So drehen, dass die Kante a–b geteilt und, bei zweien, c–a ganz ist
        const [p, q, r, pq, qr] = ab >= 0 && ca < 0 ? [a, b, c, ab, bc] : bc >= 0 && ab < 0 ? [b, c, a, bc, ca] : [c, a, b, ca, ab];
        if (many === 1) next.push([p, pq, r], [pq, q, r]); else next.push([p, pq, r], [pq, qr, r], [pq, q, qr]);
      }
    }
    open = next;
  }
  return { points, triangles: done };
}

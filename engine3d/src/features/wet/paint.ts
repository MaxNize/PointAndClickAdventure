// Nässekarte eines Bodens: wo der Film steht, den der Mopp gelegt hat, und wo Füße ihn weggedrückt haben. 255 ist ganz nass und sieht
// aus wie der polierte Boden ohne Karte, 0 trocken (render/floorMap.ts). Reine Rechnung ohne three und ohne Browser.
import { awayFrom, createGrid, distances, noiseField, rectAround, smooth, whole, xOf, zOf, type Rect, type Spot } from "./grid.ts";
import { footprint, mopReach, mopStroke, PRINT_REACH, seam, type Print } from "./stamps.ts";

export type WetMap = { readonly data: Uint8Array; readonly width: number; readonly height: number; readonly area: readonly [x: number, z: number, w: number, d: number] };
/** `nass`: alles. `insel`: alles bis auf `dry`. `trocken`: nichts */
export type WetState = "nass" | "insel" | "trocken";
/** `ring`: konvexer Umriss des Bodens. `dry`: konvexes Stück, das noch niemand gewischt hat. `prints`: So lange steht ein Abdruck, s */
export type WetFloor = { ring: readonly Spot[]; dry?: readonly Spot[] | undefined; prints?: number | undefined };

/** Sekunden, bis sich der Film schließt und bis der Boden trocken ist */
export const CLOSE_TIME = 6, DRY_TIME = 20;
/** So viele Abdrücke stehen zugleich, der älteste fällt weg. */
export const MOST_PRINTS = 160;
/** Sekunden, in denen der Rand der Nässe über einen Punkt zieht: beim Schließen, beim Trocknen */
const CLOSE_EDGE = 0.7, DRY_EDGE = 5;
/** Öfter ändert sich die Karte nicht, s */
const TICK = 1 / 30;
/** So viele Bildpunkte rechnet ein Schritt höchstens. Größere Flächen teilen sich ihre Zeilen auf mehrere Schritte auf. */
const AT_ONCE = 24_000;
/** Kürzester Abstand, in dem ein alternder Abdruck neu gerechnet wird, s */
const PRINT_TICK = 0.25;
/** So viele alternde Abdrücke rechnet ein Bild höchstens neu. */
const PRINTS_AT_ONCE = 4;
/** Anteil des Rauschens an der Reihenfolge, in der sich der Film schließt */
const CREEP = 0.35;
/** So weit schwankt der Rand des trockenen Stücks, m. Aus Augenhöhe liegt der Boden flach, kleinere Wellen sähen wie eine Kante aus. */
const WAVES = 0.4;

/** `order`: Wann ein Punkt aus `rect` an der Reihe ist, s. Unendlich: gar nicht. `parts`: Zeile `n` gehört zu Schritt `n % parts`. */
type Change = { to: "nass" | "trocken"; rect: Rect; order: Float32Array; length: number; edge: number; parts: number; clock: number; since: number; step: number };
type Mark = Print & { born: number; drawn: number; rect: Rect };

export type WetPaint = {
  readonly map: WetMap;
  /** Sofort, ohne Übergang und ohne Abdrücke */
  reset(state: WetState): void;
  /** Zug von einem Ort zum nächsten, löscht die Abdrücke darunter. `width` in m */
  mop(from: Spot, to: Spot, width: number): void;
  print(p: Print): void;
  /** `wet`: Der Boden soll nass sein. `island`: bis auf `dry`. Zurück kommt, ob sich die Karte geändert hat, höchstens 30-mal je Sekunde */
  update(dt: number, want: { wet: boolean; island: boolean }): boolean;
};

export function createWetPaint({ ring, dry, prints: life = 0 }: WetFloor): WetPaint {
  const grid = createGrid(ring), { width, height } = grid, size = width * height, data = new Uint8Array(size);
  const film = new Float32Array(size), pressed = new Float32Array(size), mopped = new Float32Array(size).fill(-1);
  const ragged = noiseField(grid, [0.6, 0.22, 0.09]), patches = noiseField(grid, [0.7, 0.2]), outside = dry && awayFrom(dry);
  let marks: Mark[] = [], now = 0, change: Change | undefined, dirty = true, since = TICK, goal: WetState = "nass";

  const each = ({ x0, z0, x1, z1 }: Rect, act: (i: number, x: number, z: number) => void) => {
    for (let k = z0; k < z1; k++) { const z = zOf(grid, k), row = k * width; for (let c = x0; c < x1; c++) act(row + c, xOf(grid, c), z); }
  };
  const show = (rect: Rect) => { each(rect, (i) => { data[i] = Math.round(255 * film[i]! * (1 - pressed[i]!)); }); dirty = true; };
  /** 0 auf dem trockenen Stück, 1 daneben, mit ausgefranstem Rand */
  const beside = (i: number, x: number, z: number) => (outside ? seam(-outside(x, z) + WAVES * (ragged[i]! - 0.5)) : 1);

  function press(rect: Rect) {
    each(rect, (i) => { pressed[i] = 0; });
    for (const m of marks) {
      const { rect: own } = m;
      if (own.x0 >= rect.x1 || rect.x0 >= own.x1 || own.z0 >= rect.z1 || rect.z0 >= own.z1) continue;
      const both = { x0: Math.max(own.x0, rect.x0), x1: Math.min(own.x1, rect.x1), z0: Math.max(own.z0, rect.z0), z1: Math.min(own.z1, rect.z1) };
      const depth = footprint(m, Math.min(1, (now - m.born) / life));
      each(both, (i, x, z) => { if (mopped[i]! < m.born) pressed[i] = Math.max(pressed[i]!, depth(x, z)); });
    }
    show(rect);
  }
  const redraw = (m: Mark) => { m.drawn = now; press(m.rect); };

  function agePrints() {
    const gone = marks.filter((m) => now - m.born >= life), step = Math.max(PRINT_TICK, life / 60);
    if (gone.length) marks = marks.filter((m) => !gone.includes(m));
    for (const m of gone) redraw(m);
    for (const m of marks.filter((p) => now - p.drawn >= step).sort((a, b) => a.drawn - b.drawn).slice(0, PRINTS_AT_ONCE)) redraw(m);
  }

  const begin = (to: Change["to"], rect: Rect, order: Float32Array): Change => {
    const [length, edge] = to === "nass" ? [CLOSE_TIME, CLOSE_EDGE] : [DRY_TIME, DRY_EDGE];
    return { to, rect, order, length, edge, parts: Math.max(1, Math.ceil(order.length / AT_ONCE)), clock: 0, since: 0, step: 0 };
  };
  /** Kleinstes Rechteck um alles, was noch nicht ganz nass ist */
  function dryRect(): Rect | undefined {
    const r = { x0: width, x1: 0, z0: height, z1: 0 };
    for (let i = 0; i < size; i++) if (film[i]! < 1) { const c = i % width, k = (i - c) / width; r.x0 = Math.min(r.x0, c); r.x1 = Math.max(r.x1, c + 1); r.z0 = Math.min(r.z0, k); r.z1 = k + 1; }
    return r.x1 > r.x0 ? r : undefined;
  }
  /** Der Film kriecht vom Nassen her zu. Ist nichts nass, fließt er aus vielen Flecken zusammen. */
  function closing(island: boolean): Change | undefined {
    const tight = dryRect();
    if (!tight) return undefined;
    const rect = { x0: Math.max(0, tight.x0 - 1), z0: Math.max(0, tight.z0 - 1), x1: Math.min(width, tight.x1 + 1), z1: Math.min(height, tight.z1 + 1) }, wide = rect.x1 - rect.x0, cells = wide * (rect.z1 - rect.z0);
    const home = (n: number) => rect.x0 + (n % wide) + (rect.z0 + Math.floor(n / wide)) * width, from = distances({ width: wide, height: rect.z1 - rect.z0 }, (n) => film[home(n)]! > 0.5);
    const far = from.reduce((most, d) => (d < Infinity ? Math.max(most, d) : most), 0), last = CLOSE_TIME - CLOSE_EDGE, order = new Float32Array(cells).fill(Infinity);
    let n = 0;
    each(rect, (i, x, z) => {
      const d = from[n]!, blot = patches[i]!;
      if (film[i]! < 1 && !(island && beside(i, x, z) < 1)) order[n] = last * (far ? (1 - CREEP) * (d / far) + CREEP * blot * Math.min(1, d / 4) : blot);
      n++;
    });
    return begin("nass", rect, order);
  }
  /** Trocknet in Flecken, die Pfützen dazwischen halten sich am längsten. */
  const drying = () => begin("trocken", whole(grid), patches.map((v) => v * (DRY_TIME - DRY_EDGE)));

  function aim(want: WetState) {
    if (want === goal) return;
    // Von selbst wird nichts wieder zur Insel: Was gewischt ist, bleibt nass, das Schließen hält nur an.
    goal = want;
    change = want === "trocken" ? drying() : closing(want === "insel");
  }

  /** Eine Zeile aus `c.rect` auf den Stand der Uhr */
  function advance({ to, rect, order, clock, edge }: Change, row: number, done: boolean) {
    const wide = rect.x1 - rect.x0, home = (rect.z0 + row) * width + rect.x0;
    for (let k = 0; k < wide; k++) {
      const t = order[row * wide + k]!, i = home + k;
      if (t === Infinity || clock <= t) continue;
      const v = done ? 1 : smooth(0, edge, clock - t);
      film[i] = to === "nass" ? Math.max(film[i]!, v) : Math.min(film[i]!, 1 - v);
      data[i] = Math.round(255 * film[i]! * (1 - pressed[i]!));
    }
  }
  function run(c: Change, dt: number) {
    c.clock += dt; c.since += dt;
    const done = c.clock >= c.length, rows = c.rect.z1 - c.rect.z0;
    if (!done && c.since < TICK - 1e-6) return;
    c.since = 0;
    for (let row = done ? 0 : c.step++ % c.parts; row < rows; row += done ? 1 : c.parts) advance(c, row, done);
    dirty = true;
    if (done) change = undefined;
  }

  const paint: WetPaint = {
    map: { data, width, height, area: grid.area },
    reset(state) {
      goal = state; change = undefined; marks = [];
      pressed.fill(0);
      each(whole(grid), (i, x, z) => { film[i] = state === "insel" ? beside(i, x, z) : state === "nass" ? 1 : 0; });
      show(whole(grid));
    },
    mop(from, to, wide) {
      const wetAt = mopStroke(from, to, wide), rect = rectAround(grid, [from, to], mopReach(wide));
      each(rect, (i, x, z) => {
        const v = wetAt(x, z, ragged[i]!);
        if (v <= 0) return;
        film[i] = Math.max(film[i]!, v);
        if (v > 0.5) { mopped[i] = now; pressed[i] = 0; }
      });
      show(rect);
    },
    print(p) {
      if (!life) return;
      const m: Mark = { ...p, born: now, drawn: now, rect: rectAround(grid, [p.at], PRINT_REACH) }, oldest = marks.length >= MOST_PRINTS ? marks.shift() : undefined;
      marks.push(m);
      if (oldest) redraw(oldest);
      redraw(m);
    },
    update(dt, { wet, island }) {
      now += dt; since += dt;
      aim(!wet ? "trocken" : island ? "insel" : "nass");
      if (change) run(change, dt);
      if (life) agePrints();
      if (!dirty || since < TICK - 1e-6) return false;
      dirty = false; since = 0;
      return true;
    },
  };
  paint.reset("nass");
  return paint;
}

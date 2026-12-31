// Nässekarte eines Bodens: wo der Film steht, den der Mopp gelegt hat, und wo Füße ihn weggedrückt haben. 255 ist ganz nass und sieht
// aus wie der polierte Boden ohne Karte, 0 trocken (render/floorMap.ts). Reine Rechnung ohne three und ohne Browser.
import { finish } from "../../world/steps.ts";
import { AT_ONCE, createFront, sortCells, TICK, type Draw, type Front, type Order } from "./front.ts";
import { awayFrom, createGrid, noiseField, rectAround, spread, whole, xOf, zOf, type Rect, type Spot } from "./grid.ts";
import { footprint, mopReach, mopStroke, PRINT_REACH, seam, type Print } from "./stamps.ts";

/** `data`: je Bildpunkt zwei Werte, wie nass er ist und wie sehr ein Fuß ihn gedrückt hat. Zusammen nie mehr als 255 */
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
/** Kürzester Abstand, in dem ein alternder Abdruck neu gerechnet wird, s */
const PRINT_TICK = 0.25;
/** So viele alternde Abdrücke rechnet ein Bild höchstens neu. */
const PRINTS_AT_ONCE = 2;
/** Anteil des Rauschens an der Reihenfolge, in der sich der Film schließt */
const CREEP = 0.35;
/** So weit schwankt der Rand des trockenen Stücks, m. Aus Augenhöhe liegt der Boden flach, kleinere Wellen sähen wie eine Kante aus. */
const WAVES = 0.4;
const NOTHING = sortCells(new Uint32Array(0), new Float32Array(0));

/** `draw`: ein Schritt der Front, `nass` oder `trocken` */
type Change = { front: Front; draw: Draw };
/** `turn`: laufende Nummer unter Zügen und Abdrücken. Im selben Bild haben beide dieselbe Zeit, dann zählt, was später kam. */
type Mark = Print & { turn: number; born: number; drawn: number; rect: Rect };

export type WetPaint = {
  readonly map: WetMap;
  /** Sofort, ohne Übergang und ohne Abdrücke. Das nächste `update` meldet es, auch wenn die letzte Änderung eben erst war. */
  reset(state: WetState): void;
  /** Zug von einem Ort zum nächsten, löscht die Abdrücke darunter. `width` in m */
  mop(from: Spot, to: Spot, width: number): void;
  /** Neben der Karte passiert nichts, zum Beispiel im Nachbarraum. */
  print(p: Print): void;
  /** `wet`: Der Boden soll nass sein. `island`: bis auf `dry`. Zurück kommt, ob sich die Karte geändert hat, höchstens 30-mal je Sekunde */
  update(dt: number, want: { wet: boolean; island: boolean }): boolean;
};

/** Dasselbe wie `creatingWetPaint` in einem Zug */
export const createWetPaint = (floor: WetFloor): WetPaint => finish(creatingWetPaint(floor));

/** Rauschen und Reihenfolge über die ganze Karte dauern, deshalb in Schritten. Vorher steht nirgends etwas davon. */
export function* creatingWetPaint({ ring, dry, prints: life = 0 }: WetFloor): Generator<string, WetPaint> {
  const grid = createGrid(ring), { width, height } = grid, size = width * height, data = new Uint8Array(2 * size);
  const film = new Float32Array(size), pressed = new Float32Array(size), mopped = new Uint32Array(size);
  const ragged = noiseField(grid, [0.6, 0.22, 0.09]);
  yield "Nässe: Rand";
  const patches = noiseField(grid, [0.7, 0.2]), outside = dry && awayFrom(dry);
  yield "Nässe: Flecken";
  const blotches = sortCells(Uint32Array.from({ length: size }, (_, i) => i), patches);
  yield "Nässe: Reihenfolge";
  let marks: Mark[] = [], now = 0, turn = 0, change: Change | undefined, dirty = true, since = TICK, goal: WetState = "nass";

  const each = ({ x0, z0, x1, z1 }: Rect, act: (i: number, x: number, z: number) => void) => {
    for (let k = z0; k < z1; k++) { const z = zOf(grid, k), row = k * width; for (let c = x0; c < x1; c++) act(row + c, xOf(grid, c), z); }
  };
  const draw = (i: number, wet: number) => { const v = 255 * wet, gone = v * pressed[i]!; data[2 * i] = v - gone + 0.5; data[2 * i + 1] = gone + 0.5; };
  const show = (rect: Rect) => { each(rect, (i) => { draw(i, film[i]!); }); dirty = true; };
  /** 0 auf dem trockenen Stück, 1 daneben, mit ausgefranstem Rand */
  const beside = (i: number, x: number, z: number) => (outside ? seam(-outside(x, z) + WAVES * (ragged[i]! - 0.5)) : 1);

  function press(rect: Rect) {
    each(rect, (i) => { pressed[i] = 0; });
    for (const m of marks) {
      const { rect: own } = m;
      if (own.x0 >= rect.x1 || rect.x0 >= own.x1 || own.z0 >= rect.z1 || rect.z0 >= own.z1) continue;
      const both = { x0: Math.max(own.x0, rect.x0), x1: Math.min(own.x1, rect.x1), z0: Math.max(own.z0, rect.z0), z1: Math.min(own.z1, rect.z1) };
      const depth = footprint(m, Math.min(1, (now - m.born) / life));
      each(both, (i, x, z) => { if (mopped[i]! < m.turn) pressed[i] = Math.max(pressed[i]!, depth(x, z)); });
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

  /** Kleinstes Rechteck um alles, was noch nicht ganz nass ist */
  function dryRect(): Rect | undefined {
    const r = { x0: width, x1: 0, z0: height, z1: 0 };
    for (let i = 0; i < size; i++) if (film[i]! < 1) { const c = i % width, k = (i - c) / width; r.x0 = Math.min(r.x0, c); r.x1 = Math.max(r.x1, c + 1); r.z0 = Math.min(r.z0, k); r.z1 = k + 1; }
    return r.x1 > r.x0 ? r : undefined;
  }
  /** Der Film kriecht vom Nassen her zu. Ist nichts nass, fließt er aus vielen Flecken zusammen. Jedes `yield` ist ein Bild Pause. */
  function* closing(island: boolean): Generator<void, Order> {
    const tight = dryRect();
    if (!tight) return NOTHING;
    const rect = { x0: Math.max(0, tight.x0 - 1), z0: Math.max(0, tight.z0 - 1), x1: Math.min(width, tight.x1 + 1), z1: Math.min(height, tight.z1 + 1) };
    yield;
    const wide = rect.x1 - rect.x0 + 2, from = new Float32Array(wide * (rect.z1 - rect.z0 + 2)).fill(Infinity);
    const near = (i: number) => (Math.floor(i / width) - rect.z0 + 1) * wide + (i % width) - rect.x0 + 1;
    let wet = 0, far = 0, n = 0;
    each(rect, (i) => { if (film[i]! > 0.5) { from[near(i)] = 0; wet++; } });
    if (!wet && !island) return blotches;
    yield;
    spread(from, wide, 1);
    yield;
    spread(from, wide, -1);
    for (const d of from) if (d > far && d < Infinity) far = d;
    const cells = new Uint32Array(from.length), rank = new Float32Array(from.length), rows = Math.ceil(AT_ONCE / wide);
    for (let z0 = rect.z0; z0 < rect.z1; z0 += rows) {
      yield;
      each({ ...rect, z0, z1: Math.min(rect.z1, z0 + rows) }, (i, x, z) => {
        if (film[i]! >= 1 || (island && beside(i, x, z) < 1)) return;
        const d = from[near(i)]!, blot = patches[i]!;
        rank[n] = far ? (1 - CREEP) * (d / far) + CREEP * blot * Math.min(1, d / 4) : blot;
        cells[n++] = i;
      });
    }
    yield;
    return sortCells(cells.subarray(0, n), rank);
  }
  /** Trocknet in Flecken, die Pfützen dazwischen halten sich am längsten. */
  function* drying(): Generator<void, Order> { return blotches; }

  /** Rechnet Bildpunkte neu, über die der Rand zieht: nässer oder trockener, aber nie zurück */
  const drawing = (wets: boolean): Draw => (cells, from, to, share) => {
    const least = wets ? share : 0, most = wets ? 1 : 1 - share;
    for (let n = from; n < to; n++) {
      const i = cells[n]!, was = film[i]!, f = was < least ? least : was > most ? most : was;
      film[i] = f; draw(i, f);
    }
    dirty = true;
  };
  const wetter = drawing(true), drier = drawing(false);

  function aim(want: WetState) {
    if (want === goal) return;
    // Von selbst wird nichts wieder zur Insel: Was gewischt ist, bleibt nass, das Schließen hält nur an.
    goal = want;
    change = want === "trocken" ? { front: createFront(drying(), { length: DRY_TIME, edge: DRY_EDGE }), draw: drier } : { front: createFront(closing(want === "insel"), { length: CLOSE_TIME, edge: CLOSE_EDGE }), draw: wetter };
  }

  const paint: WetPaint = {
    map: { data, width, height, area: grid.area },
    reset(state) {
      goal = state; change = undefined; marks = []; since = TICK;
      pressed.fill(0);
      each(whole(grid), (i, x, z) => { film[i] = state === "insel" ? beside(i, x, z) : state === "nass" ? 1 : 0; });
      show(whole(grid));
    },
    mop(from, to, wide) {
      const wetAt = mopStroke(from, to, wide), rect = rectAround(grid, [from, to], mopReach(wide));
      turn++;
      each(rect, (i, x, z) => {
        const v = wetAt(x, z, ragged[i]!);
        if (v <= 0) return;
        film[i] = Math.max(film[i]!, v);
        if (v > 0.5) { mopped[i] = turn; pressed[i] = 0; }
      });
      show(rect);
    },
    print(p) {
      const rect = rectAround(grid, [p.at], PRINT_REACH);
      if (!life || rect.x0 >= rect.x1 || rect.z0 >= rect.z1) return;
      const m: Mark = { ...p, turn: ++turn, born: now, drawn: now, rect }, oldest = marks.length >= MOST_PRINTS ? marks.shift() : undefined;
      marks.push(m);
      if (oldest) redraw(oldest);
      redraw(m);
    },
    update(dt, { wet, island }) {
      now += dt; since += dt;
      aim(!wet ? "trocken" : island ? "insel" : "nass");
      if (change && !change.front.step(dt, change.draw)) change = undefined;
      if (life) agePrints();
      if (!dirty || since < TICK - 1e-6) return false;
      dirty = false; since = 0;
      return true;
    },
  };
  paint.reset("nass");
  return paint;
}

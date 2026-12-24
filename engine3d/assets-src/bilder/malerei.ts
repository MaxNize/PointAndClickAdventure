// Vier Ölbilder aus den Umrissen der Zeichnung (galerie/room.svg, Zeilen 172 bis 259), gemalt mit den Pinselstrichen des großen
// Gemäldes: Grund aus Strichen, davor dunkle Umrisse mit Lichtsaum von links oben. Dunkler als im Original, weil `bild` nicht
// vom Raumlicht abgedunkelt wird.
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { outlines } from "../kit/path.ts";
import { Canvas, clamp, mix, ramp, rgb, shade, type RGB } from "../kit/pinsel.ts";

/** Wohin ein Bildpunkt kommt: x, y ab Bildmitte, `lift` vor der Leinwand. */
export type Hang = (x: number, y: number, lift: number) => V3;
type Map = (x: number, y: number) => V2;
const INK = rgb("#25151a"), GOLD = rgb("#ffcf6b"), COPPER = rgb("#c9824a"), GROUND: [number, string][] = [[0, "#c08050"], [0.4, "#94543f"], [0.75, "#5f3036"], [1, "#371f29"]];
/** Lagen: Striche des Grunds teilen sich 14 Ebenen, davor kommen die Umrisse. */
const LAYER = 0.0004, FRONT = 0.0062;

class Oil {
  readonly canvas = new Canvas();
  private readonly random: () => number;
  private readonly hang: Hang;
  constructor(kit: Kit, seed: string, hang: Hang) { this.random = kit.rng(`bilder/${seed}`); this.hang = hang; }
  spread(by: number): number { return (this.random() - 0.5) * 2 * by; }
  private at(lift: number) { return (x: number, y: number) => this.hang(x, y, lift); }

  /** Grund: weicher Schein um `glow`, Striche laufen im Bogen darum herum. */
  ground(w: number, h: number, glow: V2, count: number, colors = GROUND): void {
    const tone = (x: number, y: number) => ramp(colors, Math.min(1, Math.hypot((x - glow[0]) / w, (y - glow[1]) / h) / 0.78)), steps = (a: number, n: number) => Array.from({ length: n + 1 }, (_, i) => -a / 2 + (a * i) / n);
    this.canvas.grid(steps(w, 8), steps(h, 8), this.at(0), tone);
    const long = Math.min(w, h) * 0.17, room = long * 0.55;
    for (let i = 0; i < count; i++) {
      const x = this.spread(w / 2 - room), y = this.spread(h / 2 - room), turn = Math.atan2(y - glow[1], x - glow[0]) + Math.PI / 2;
      this.canvas.stroke([x, y], long * (0.6 + this.random() * 0.4), long * (0.16 + this.random() * 0.14), turn + this.spread(0.35), this.at(LAYER * (1 + (i % 14))), shade(tone(x, y), this.spread(0.13)), this.spread(0.12));
    }
  }

  /** Dunkle Form mit Lichtsaum: Wo die Kante nach links oben zeigt, liegt ein heller Strich. `lay` hebt spätere Formen über frühere. */
  form(points: readonly V2[], tone: RGB, { lay = 0, rim = COPPER, light = 0.75, width = 0.0055 }: { lay?: number; rim?: RGB; light?: number; width?: number } = {}): void {
    const lift = FRONT + lay * LAYER, area = points.reduce((s, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return s + x * v - u * y; }, 0), side = Math.sign(area), low = Math.min(...points.map((p) => p[1])), high = Math.max(...points.map((p) => p[1]));
    this.canvas.shape(points, this.at(lift), (_, y) => shade(tone, 0.13 * (y - low) / (high - low || 1) - 0.05));
    points.forEach(([x, y], i) => {
      const [u, v] = points[(i + 1) % points.length], long = Math.hypot(u - x, v - y), n: V2 = [(side * (v - y)) / long, (-side * (u - x)) / long], lit = n[0] * -0.78 + n[1] * 0.62;
      if (long < 0.002 || lit < 0.3) return;
      const thick = width * (0.55 + 0.7 * lit);
      this.canvas.stroke([(x + u) / 2 - n[0] * thick * 0.5, (y + v) / 2 - n[1] * thick * 0.5], long * 1.45, thick, Math.atan2(v - y, u - x), this.at(lift + LAYER * (0.4 + (i % 2) * 0.3)), mix(tone, rim, light * lit), 0, 0.03);
    });
  }

  line(a: V2, b: V2, width: number, tone: RGB, lay: number): void {
    this.canvas.stroke([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.hypot(b[0] - a[0], b[1] - a[1]), width, Math.atan2(b[1] - a[1], b[0] - a[0]), this.at(FRONT + lay * LAYER), tone);
  }
  geometry() { return this.canvas.geometry(); }
}

const mapped = (d: string, map: Map, steps = 4) => outlines(d, { steps }).map((ring) => ring.map(([x, y]) => map(x, y)));

/** Die Gründerin. Im Original hängt sie in der Wandflucht, hier wird das Trapez zurück ins Rechteck gerechnet. */
export const portraitMap = (w: number, h: number): Map => (x, y) => { const u = (x - 389) / 126, top = 270 + 27 * u, bottom = 465 - 16 * u; return [(u - 0.5) * w, (0.5 - (y - top) / (bottom - top)) * h]; };
export function portrait(kit: Kit, w: number, h: number, hang: Hang) {
  const oil = new Oil(kit, "gruenderin", hang), map = portraitMap(w, h);
  oil.ground(w, h, [-0.03, 0.1], 260);
  // Schultern, dahinter Kopf mit Hals, dann das Haar und der Kragen
  const [body, hair, collar] = mapped("M389,465 C391,442 408,429 428,424 L440,418 L442,405 C428,400 418,383 418,361 C418,333 432,317 451,320 C469,322 480,340 480,365 C480,384 473,399 461,405 L462,417 L473,421 C489,423 502,432 504,450 Z M414,368 C409,338 422,312 442,308 C438,298 442,286 451,288 C460,290 465,303 461,312 C478,320 488,346 483,371 C481,348 472,332 460,327 C455,324 448,323 442,324 C429,327 418,343 414,368 Z M429,424 L434,409 L438,418 L443,404 L448,415 L451,403 L455,415 L460,404 L464,416 L468,408 L472,421 Z", map);
  oil.form(body, rgb("#2a181d"), { width: 0.008 });
  oil.form(hair, rgb("#33202a"), { lay: 3, width: 0.007, light: 0.95 });
  for (const [x, y, u, v] of [[424, 336, 440, 318], [431, 331, 448, 316], [462, 316, 477, 340], [457, 315, 470, 328], [446, 304, 450, 292], [453, 306, 457, 294]]) oil.line(map(x, y), map(u, v), 0.006, rgb("#8a5138"), 5.4);
  oil.form(collar, rgb("#6b3f3a"), { lay: 3, width: 0.005, light: 0.9 });
  for (const [x, y] of [[409, 446], [421, 440], [479, 440], [491, 447], [464, 446], [438, 447]]) oil.line(map(x - 2, y + 14), map(x + 2, y - 8), 0.014, rgb("#432730"), 3.5);
  oil.line(map(427, 284), map(475, 324), 0.015, GOLD, 6.6); oil.line(map(426, 283), map(432, 288), 0.017, rgb("#c8443a"), 7.4); oil.line(map(472, 321), map(477, 326), 0.008, rgb("#140e10"), 7.4);
  oil.form(Array.from({ length: 10 }, (_, i): V2 => { const [x, y] = map(451, 433), a = (i / 10) * Math.PI * 2; return [x + Math.cos(a) * 0.015, y + Math.sin(a) * 0.018]; }), COPPER, { lay: 5.4, rim: GOLD });
  return oil.geometry();
}

/** Stillleben: Ölkanne, Apfel, Zahnrad auf einem Tisch, in die Breite gestellt. */
export function stillLife(kit: Kit, w: number, h: number, hang: Hang) {
  const oil = new Oil(kit, "stillleben", hang), k = (0.62 * h) / 90, map: Map = (x, y) => [(x - 1466) * k * 1.32, (416 - y + (x - 1466) * 0.055) * k - 0.2 * h], table = -0.17 * h;
  oil.ground(w, h, [-0.16 * w, 0.12 * h], 300);
  oil.form([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, table], [-w / 2, table]], rgb("#432730"), { rim: rgb("#b5665a") });
  for (let i = 0; i < 70; i++) oil.line([-w * 0.46 + (i / 70) * w * 0.8, table - 0.03 - ((i * 0.618) % 1) * (h * 0.29)], [-w * 0.46 + (i / 70) * w * 0.8 + 0.1 + oil.spread(0.03), table - 0.03 - ((i * 0.618) % 1) * (h * 0.29) + oil.spread(0.004)], 0.012, shade(rgb("#4f2f33"), oil.spread(0.16)), 1.2 + (i % 6) * 0.5);
  const shadow = (x: number, wide: number) => oil.form(Array.from({ length: 14 }, (_, i): V2 => { const a = (i / 14) * Math.PI * 2; return [x + wide * 0.35 + Math.cos(a) * wide, table - 0.035 + Math.sin(a) * 0.022]; }), rgb("#1e1216"), { lay: 5, light: 0 });
  shadow(-0.17 * w, 0.17); shadow(0.31 * w, 0.14); shadow(-0.36 * w, 0.1);
  const [can, spout, foot, neck, cap, knob] = mapped("M1443,370 C1438,373 1433,386 1432,398 C1432,407 1434,412 1439,413 L1463,414 C1468,414 1471,408 1471,399 C1470,397 1470,395 1470,394 Q1468,392 1469,389 C1467,379 1463,371 1459,369 Z M1462,374 Q1473,356 1482,332 L1484,333 Q1476,360 1467,381 Z M1436,412 L1466,414 L1468,416 L1468,419 L1435,417 L1435,415 Z M1444,364 L1458,363 L1458,369 L1443,370 Z M1445,364 L1445,356 Q1445,350 1451,348 Q1456,349 1456,355 L1456,363 Z M1448,349 L1448,345 L1453,344 L1453,349 Z", map);
  const handle = outlines("M1441,374 C1433,370 1427,379 1428,390 C1428,400 1431,406 1435,406", { steps: 9 })[0].map(([x, y]) => map(x, y));
  handle.slice(1).forEach(([u, v], i) => oil.line([1.25 * handle[i][0] - 0.25 * u, 1.25 * handle[i][1] - 0.25 * v], [1.25 * u - 0.25 * handle[i][0], 1.25 * v - 0.25 * handle[i][1]], 0.024, mix(INK, COPPER, 0.12 + 0.3 * clamp(1 - i / 5)), 6 + (i % 2) * 0.5));
  for (const [ring, tone, lay] of [[spout, "#3a2226", 6], [can, "#4a2a2a", 7], [foot, "#33202a", 8.5], [neck, "#5a332c", 8.5], [cap, "#4a2a2a", 9.5], [knob, "#8a5138", 10]] as const) oil.form(ring, rgb(tone), { lay, width: 0.011, light: 0.95, rim: rgb("#e0a060") });
  for (const [x, y, u, v, wide] of [[1440, 380, 1437, 402, 0.022], [1445, 378, 1443, 404, 0.014]]) oil.line(map(x, y), map(u, v), wide, rgb("#a9683f"), 8.6);
  oil.line(map(1433, 398), map(1470, 398), 0.009, rgb("#25151a"), 9.2);
  // Apfel, Stiel und Blatt
  const [apple] = mapped("M1499,420 C1486,420 1484,394 1493,391 C1498,389 1502,391 1505,395 C1508,391 1512,389 1517,391 C1528,395 1525,422 1511,421 Z", map), [leaf] = mapped("M1506,383 C1512,376 1522,377 1523,383 C1517,389 1511,389 1506,383 Z", map);
  oil.form(apple, rgb("#6d2424"), { lay: 6, width: 0.014, light: 0.9, rim: rgb("#d8704a") });
  for (const [x, y, u, v, wide, tone] of [[1492, 400, 1493, 412, 0.03, "#9c3a2c"], [1498, 397, 1500, 414, 0.026, "#842c28"], [1493, 398, 1494, 404, 0.014, "#efb27a"], [1518, 398, 1515, 416, 0.03, "#4a1c22"]] as const) oil.line(map(x, y), map(u, v), wide, rgb(tone), 7.6);
  oil.line(map(1505, 396), map(1510, 377), 0.011, INK, 8.4); oil.form(leaf, rgb("#4b3a2a"), { lay: 8.6, rim: rgb("#b98a4e") });
  // Das Zahnrad lehnt links, elf Zähne wie gezeichnet
  const [gear] = mapped("M1429,401 L1429,404 L1425,405 L1424,407 L1425,413 L1423,415 L1419,411 L1418,411 L1416,416 L1414,416 L1413,410 L1412,408 L1408,409 L1407,406 L1409,402 L1409,400 L1406,397 L1406,394 L1410,393 L1411,391 L1410,385 L1412,383 L1415,386 L1416,386 L1418,382 L1420,382 L1422,388 L1423,389 L1427,388 L1428,391 L1426,396 L1426,397 Z", map), [gx, gy] = map(1417.5, 399);
  oil.form(gear, rgb("#5a332c"), { lay: 6, width: 0.009, light: 1, rim: rgb("#e0a060") });
  const disc = (r: number) => Array.from({ length: 16 }, (_, i): V2 => [gx + Math.cos((i / 16) * Math.PI * 2) * r, gy + Math.sin((i / 16) * Math.PI * 2) * r]);
  oil.form(disc(0.062), rgb("#6b3f33"), { lay: 7.4, rim: COPPER }); oil.form(disc(0.022), rgb("#1e1216"), { lay: 8.4, light: 0 });
  return oil.geometry();
}

/** Hubert mit Besen, ein kleines Bild mit dunklem Umriss vor hellem Grund. */
export function hubert(kit: Kit, w: number, h: number, hang: Hang) {
  const oil = new Oil(kit, "hubert", hang), k = h / 90, map: Map = (x, y) => [(x - 779) * k, (373 - y) * k];
  oil.ground(w, h, [-0.02, 0.05], 130);
  const [body, head, cap, scarf] = mapped("M752,421 Q750,392 762,382 Q768,376 776,376 Q786,376 792,384 Q802,396 798,421 Z M766,378 Q764,368 770,362 Q776,358 782,362 Q788,368 786,378 Z M763,369 Q761,354 776,353 Q788,354 789,363 L798,368 Q780,366 763,369 Z M768,374 Q776,380 784,374 L784,378 Q776,384 768,378 Z", map);
  oil.line(map(796, 366), map(801, 412), 0.016, rgb("#9a5c3c"), 1);
  oil.form(mapped("M793,415 L809,414 L806,403 L797,404 Z", map)[0], rgb("#c08050"), { lay: 2, rim: GOLD });
  for (const [ring, tone, lay] of [[body, "#2a181d", 2.4], [head, "#25151a", 4], [cap, "#3a242b", 5], [scarf, "#5a332c", 5.4]] as const) oil.form(ring, rgb(tone), { lay, width: 0.009, light: 0.9 });
  for (const [x, y, u, v] of [[763, 390, 760, 412], [786, 392, 789, 414]]) oil.line(map(x, y), map(u, v), 0.012, rgb("#3d252c"), 4.6);
  return oil.geometry();
}

/** Vier Siegel, eins in Gold. */
export function seals(kit: Kit, w: number, h: number, hang: Hang) {
  const oil = new Oil(kit, "siegel", hang);
  oil.ground(w, h, [-0.05, 0.08], 60, [[0, "#6a3a3a"], [0.5, "#4a2c33"], [1, "#2e1c24"]]);
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], i) => {
    const [x, y] = [sx * w * 0.225, sy * h * 0.17 + h * 0.06], ring = (n: number, r: (k: number) => number) => Array.from({ length: n }, (_, k): V2 => [x + Math.sin((k / n) * Math.PI * 2) * r(k), y + Math.cos((k / n) * Math.PI * 2) * r(k)]), size = w * 0.19;
    oil.form(ring(26, (k) => size * (k % 2 ? 0.86 : 1.05)), rgb(i ? "#25151a" : "#c8443a"), { lay: 1, light: i ? 0.45 : 0.8, width: 0.004, rim: i ? COPPER : rgb("#ff9a6a") });
    oil.form(ring(14, () => size * 0.62), rgb(i ? "#3d252c" : "#e8b256"), { lay: 2.4, light: i ? 0.5 : 0.9, width: 0.004, rim: i ? COPPER : rgb("#ffe9b0") });
    oil.form(ring(10, (k) => size * (k % 2 ? 0.2 : 0.46)), rgb(i ? "#25151a" : "#a9683f"), { lay: 3.8, light: 0 });
  });
  oil.line([-0.03, -h * 0.4], [0.03, -h * 0.4], 0.007, COPPER, 1);
  return oil.geometry();
}

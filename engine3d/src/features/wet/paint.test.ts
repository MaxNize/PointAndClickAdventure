// Nässekarte ohne Bild: Züge des Mopps, Abdrücke, Schließen und Trocknen.
import assert from "node:assert/strict";
import test from "node:test";
import type { Spot } from "./grid.ts";
import { CLOSE_TIME, createWetPaint, creatingWetPaint, DRY_TIME, MOST_PRINTS, type WetPaint } from "./paint.ts";
import { filmOf } from "./testFilm.ts";

const RING: Spot[] = [[0, 0], [6, 0], [6, 4], [0, 4]], ISLAND: Spot[] = [[1, 1], [4, 1], [4, 3], [1, 3]];
const WET = { wet: true, island: false }, KEEP = { wet: true, island: true }, DRY = { wet: false, island: false };

/** Wert der Karte an einem Ort der Welt, 0 bis 255 */
function at({ map: { data, width, height, area: [x0, z0, w, d] } }: WetPaint, x: number, z: number): number {
  return data[2 * (Math.floor(((x - x0) / w) * width) + width * Math.floor(((z - z0) / d) * height))]!;
}
const run = (p: WetPaint, seconds: number, want: typeof WET, dt = 1 / 30) => { for (let i = 0; i < Math.round(seconds / dt); i++) p.update(dt, want); };
const extremes = ({ map }: WetPaint) => [Math.min(...filmOf(map)), Math.max(...filmOf(map))];

test("FA-E-42: Die drei Zustände stehen sofort in der Karte", () => {
  const p = createWetPaint({ ring: RING, dry: ISLAND });
  assert.deepEqual(extremes(p), [255, 255], "nass ist überall 255, dann ist das Bild das ohne Karte");
  p.reset("trocken");
  assert.deepEqual(extremes(p), [0, 0]);
  p.reset("insel");
  for (const [x, z] of [[1.3, 1.3], [2.5, 2], [3.7, 2.7]] as const) assert.equal(at(p, x, z), 0, `Insel bei ${x}, ${z}`);
  for (const [x, z] of [[0.7, 2], [2.5, 0.7], [4.3, 2], [2.5, 3.3], [0, 0], [6, 4]] as const) assert.equal(at(p, x, z), 255, `neben der Insel bei ${x}, ${z}`);
});

test("FA-E-42: Der Rand der Nässe ist wellig und hat einen schmalen halbnassen Saum", () => {
  const p = createWetPaint({ ring: RING, dry: ISLAND });
  p.reset("insel");
  const line = (x: number) => Array.from({ length: 40 }, (_, i) => at(p, x, 0.61 + i * 0.02)), edges = Array.from({ length: 28 }, (_, i) => line(1.2 + i * 0.1));
  const depth = edges.map((l) => l.findIndex((v) => v < 60) * 0.02);
  assert.ok(Math.max(...depth) - Math.min(...depth) > 0.12, `schwankt um ${Math.max(...depth) - Math.min(...depth)} m`);
  assert.ok(edges.every((l) => l.some((v) => v > 90 && v < 165)), "überall steht zwischen nass und trocken ein halber Film");
});

test("FA-E-42: Ein gedrehter Raum liegt richtig in der Karte, x und z sind nicht vertauscht", () => {
  const p = createWetPaint({ ring: [[2, -5], [4, -5], [4, 3], [2, 3]], dry: [[2.5, -4], [3.5, -4], [3.5, 0], [2.5, 0]] }), { width, height, area } = p.map;
  p.reset("insel");
  assert.ok(height > 3 * width);
  assert.ok(area[0] < 2 && area[0] + area[2] > 4 && area[1] < -5 && area[1] + area[3] > 3);
  assert.deepEqual([at(p, 3, -3.5), at(p, 3, -0.5), at(p, 3, 2.5), at(p, 2.1, -2)], [0, 0, 255, 255]);
});

test("FA-E-42: Die Karte bleibt klein: 2 cm je Bildpunkt, höchstens 512 je Seite", () => {
  const room = createWetPaint({ ring: [[0, 0], [9, 0], [9, 7.2], [0, 7.2]] }).map, hall = createWetPaint({ ring: [[0, 0], [30, 0], [30, 10], [0, 10]] }).map;
  assert.ok(Math.abs(room.area[2] / room.width - 0.02) < 1e-6 && Math.abs(room.area[3] / room.height - 0.02) < 1e-6);
  assert.equal(hall.width, 512);
  assert.ok(hall.height < 200 && Math.abs(hall.area[2] / hall.width - hall.area[3] / hall.height) < 1e-6);
});

test("FA-E-42: Ein Zug mit 20 und mit 60 Bildern je Sekunde ergibt dieselbe Karte", () => {
  const stroke = (steps: number) => {
    const p = createWetPaint({ ring: RING, dry: ISLAND }), spot = (i: number): Spot => [1.2 + (2.5 * i) / steps, 1.4 + (1.1 * i) / steps];
    p.reset("insel");
    for (let i = 0; i < steps; i++) { p.mop(spot(i), spot(i + 1), 0.36); p.update(1 / steps, KEEP); }
    return p;
  };
  const slow = stroke(20), fast = stroke(60);
  assert.ok(slow.map.data.every((v, i) => Math.abs(v - fast.map.data[i]!) <= 2));
  assert.ok(at(slow, 2.45, 1.95) > 210, "in der Mitte des Zugs nass");
  assert.equal(at(slow, 1.2, 2.6), 0, "daneben noch trocken");
});

test("FA-E-42: Ein Abdruck ist matt, verblasst und ist nach der genannten Zeit weg", () => {
  const p = createWetPaint({ ring: RING, prints: 40 });
  p.print({ at: [3, 2], yaw: 0, foot: "l" });
  run(p, 0.1, WET);
  const ball = () => at(p, 3, 2.055), rim = () => at(p, 3.065, 2.055), fresh = { ball: ball(), rim: rim() };
  assert.ok(fresh.ball < 50 && fresh.rim > fresh.ball + 60 && fresh.rim < 220, JSON.stringify(fresh));
  assert.equal(at(p, 3, 2.4), 255);
  run(p, 20, WET);
  assert.ok(ball() < 90 && rim() > fresh.rim, "nach der halben Zeit noch zu sehen, am Rand schon blasser");
  run(p, 20, WET);
  assert.deepEqual(extremes(p), [255, 255]);
});

test("FA-E-42: Die Sohle zeigt in Gehrichtung, links und rechts sind gespiegelt", () => {
  const p = createWetPaint({ ring: RING, prints: 40 }), long = (x: number, z: number) => at(p, x, z) < 120;
  p.print({ at: [1, 2], yaw: 0, foot: "l" });
  p.print({ at: [3, 2], yaw: Math.PI / 2, foot: "l" });
  p.print({ at: [5, 2], yaw: 0, foot: "r" });
  assert.deepEqual([long(1, 2.1), long(1.1, 2), long(3, 2.1), long(3.1, 2)], [true, false, false, true]);
  const side = (x: number, sign: number) => Array.from({ length: 16 }, (_, i) => at(p, x + sign * (0.01 + i * 0.005), 2.05)).reduce((a, b) => a + b);
  assert.ok(side(1, -1) < side(1, 1) && side(5, -1) > side(5, 1), "der Ballen liegt zur Innenseite");
});

test("FA-E-42: Der Mopp löscht Abdrücke unter sich, auch zur Hälfte, und ein späterer Abdruck steht wieder", () => {
  const p = createWetPaint({ ring: RING, prints: 40 });
  p.print({ at: [2, 2], yaw: 0, foot: "l" });
  p.print({ at: [4, 2], yaw: 0, foot: "l" });
  run(p, 1, WET);
  p.mop([3.5, 2], [4.5, 2], 0.5);
  p.mop([1.5, 1.8], [2.5, 1.8], 0.3);
  run(p, 2, WET);
  assert.deepEqual([at(p, 4, 2.055), at(p, 2, 1.905)], [255, 255], "auch wenn die Abdrücke daneben weiter altern");
  assert.ok(at(p, 2, 2.1) < 60, "der Ballen lag neben dem Zug");
  p.print({ at: [4, 2], yaw: 0, foot: "r" });
  assert.ok(at(p, 4, 2.055) < 60);
});

test("FA-E-42: Zug und Abdruck im selben Bild: Es gilt, was später kam, zu jeder Uhrzeit", () => {
  const p = createWetPaint({ ring: RING, prints: 40 }), mop = () => p.mop([2.6, 2], [3.4, 2], 0.5), step = () => p.print({ at: [3, 2], yaw: 0, foot: "l" });
  for (let i = 0; i < 40; i++) {
    run(p, 1 / 60, WET, 1 / 60);
    mop(); step();
    assert.ok(at(p, 3, 2.055) < 60, `Bild ${i}: Der Abdruck auf dem Zug fehlt`);
    step(); mop();
    // Ein Abdruck daneben rechnet die Stelle neu, da darf der gelöschte nicht wiederkommen.
    p.print({ at: [3.12, 2], yaw: 0, foot: "r" });
    assert.equal(at(p, 3, 2.055), 255, `Bild ${i}: Der gelöschte Abdruck ist wieder da`);
  }
});

test(`FA-E-42: Mehr als ${MOST_PRINTS} Abdrücke stehen nie, der älteste fällt weg`, () => {
  const p = createWetPaint({ ring: RING, prints: 40 }), spot = (i: number): Spot => [0.2 + (i % 20) * 0.28, 0.3 + Math.floor(i / 20) * 0.4];
  for (let i = 0; i < MOST_PRINTS; i++) p.print({ at: spot(i), yaw: 0, foot: "l" });
  assert.ok(at(p, spot(0)[0], spot(0)[1] + 0.055) < 60);
  p.print({ at: spot(MOST_PRINTS), yaw: 0, foot: "l" });
  assert.equal(at(p, spot(0)[0], spot(0)[1] + 0.055), 255);
  assert.ok(at(p, spot(1)[0], spot(1)[1] + 0.055) < 60 && at(p, spot(MOST_PRINTS)[0], spot(MOST_PRINTS)[1] + 0.055) < 60);
});

test("FA-E-42: Ohne `prints` gibt es keine Abdrücke", () => {
  const p = createWetPaint({ ring: RING });
  p.print({ at: [3, 2], yaw: 0, foot: "l" });
  run(p, 1, WET);
  assert.deepEqual(extremes(p), [255, 255]);
});

test("FA-E-42: Die Insel bleibt, solange sie soll, und schließt sich dann vom Rand her in 6 s", () => {
  const p = createWetPaint({ ring: RING, dry: ISLAND });
  p.reset("insel");
  run(p, 10, KEEP);
  assert.equal(at(p, 2.5, 2), 0);
  run(p, CLOSE_TIME / 2, WET);
  assert.ok(at(p, 1.1, 2) > 200 && at(p, 2.5, 2) < 20, `Rand ${at(p, 1.1, 2)}, Mitte ${at(p, 2.5, 2)}`);
  run(p, CLOSE_TIME / 2 + 0.1, WET);
  assert.deepEqual(extremes(p), [255, 255]);
});

test("FA-E-42: Ein Zug durch die Insel ist ein neuer Rand, von dem aus sie sich schließt. Hält sie an, bleibt sie stehen", () => {
  const p = createWetPaint({ ring: RING, dry: ISLAND });
  p.reset("insel");
  p.mop([1.2, 2], [3.8, 2], 0.3);
  run(p, 2, WET);
  assert.ok(at(p, 2.5, 2.22) > 200 && at(p, 2.5, 2.6) < 20);
  const before = p.map.data.slice();
  run(p, 5, KEEP);
  assert.deepEqual(p.map.data, before);
});

test("FA-E-42: Trocknen dauert 20 s, geht in Flecken und kehrt unterwegs um", () => {
  const p = createWetPaint({ ring: RING });
  run(p, DRY_TIME * 0.6, DRY);
  const [least, most] = extremes(p);
  assert.ok(least === 0 && most! > 200, `${least} bis ${most}`);
  run(p, DRY_TIME * 0.4 + 0.2, DRY);
  assert.deepEqual(extremes(p), [0, 0]);
  run(p, CLOSE_TIME + 0.1, WET);
  assert.deepEqual(extremes(p), [255, 255], "ohne nassen Rand fließt der Film aus Flecken zusammen");
  run(p, 8, DRY);
  run(p, CLOSE_TIME + 0.1, WET);
  assert.deepEqual(extremes(p), [255, 255]);
});

test("FA-E-42: `reset` steht mit dem nächsten Bild auf der Grafikkarte, auch kurz nach einer anderen Änderung", () => {
  const p = createWetPaint({ ring: RING, dry: ISLAND });
  assert.equal(p.update(1 / 60, WET), true);
  p.mop([1, 2], [2, 2], 0.3);
  assert.equal(p.update(1 / 120, WET), false, "ein Zug wartet bis zu 1/30 s");
  p.reset("trocken");
  assert.equal(p.update(1 / 120, DRY), true);
});

test("FA-E-42: Die Karte meldet sich nur, wenn sich etwas ändert, und höchstens 30-mal je Sekunde", () => {
  const p = createWetPaint({ ring: RING, dry: ISLAND });
  p.reset("insel");
  assert.equal(p.update(1 / 60, KEEP), true, "der erste Stand muss auf die Grafikkarte");
  assert.equal(p.update(1 / 60, KEEP), false);
  let told = 0;
  for (let i = 0; i < 120; i++) { p.mop([1 + i / 60, 2], [1 + (i + 1) / 60, 2], 0.3); if (p.update(1 / 120, KEEP)) told++; }
  assert.ok(told > 20 && told <= 31, String(told));
  run(p, 1, KEEP);
  assert.equal(p.update(1 / 60, KEEP), false);
});

test("FA-E-42: Neben der Nässe steht der Abdruck selbst in der Karte, nur auf nassem Boden, und Mopp und Zeit nehmen ihn mit", () => {
  const pressed = (p: WetPaint) => p.map.data.filter((v, i) => i % 2 === 1 && v > 0).length, fresh = () => { const p = createWetPaint({ ring: [[0, 0], [4, 0], [4, 4], [0, 4]], prints: 20 }); p.print({ at: [2, 2], yaw: 0, foot: "l" }); return p; };
  const p = fresh(), { data } = p.map, most = Math.max(...data.filter((_, i) => i % 2 === 1));
  assert.ok(pressed(p) > 60 && most > 200, `${pressed(p)} Bildpunkte, höchstens ${most}`);
  assert.ok(filmOf(p.map).every((v, i) => v + data[2 * i + 1]! >= 254 && v + data[2 * i + 1]! <= 256), "Film und Abdruck ergeben zusammen den ganzen Film");
  p.mop([1.5, 2], [2.5, 2], 0.6);
  assert.equal(pressed(p), 0);
  const dry = fresh();
  dry.reset("trocken"); dry.print({ at: [2, 2], yaw: 0, foot: "l" });
  assert.equal(pressed(dry), 0);
});

test("FA-E-31: Die Karte rechnet in Schritten und ist danach dieselbe wie in einem Zug", () => {
  const work = creatingWetPaint({ ring: RING, dry: ISLAND }), names: string[] = [];
  let step = work.next();
  for (; !step.done; step = work.next()) names.push(step.value);
  assert.deepEqual(names, ["Nässe: Rand", "Nässe: Flecken", "Nässe: Reihenfolge"]);
  assert.ok(Buffer.compare(step.value.map.data, createWetPaint({ ring: RING, dry: ISLAND }).map.data) === 0);
});

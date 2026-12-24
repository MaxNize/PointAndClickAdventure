// Laufwerk ohne Szene: Füße rutschen nicht, der Gang trägt, Schritte folgen dem Tempo, Knie und Boden kommen sich nie nah.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { jointsOf } from "./leg.ts";
import { HILLS, LEGS, WALKER } from "./testWalker.ts";
import { createWalker, type Walker } from "./walker.ts";

const FLAT = () => 0, HZ = 60;
const drive = (w: Walker, seconds: number, each: (w: Walker) => void, hz = HZ) => { for (let i = 0; i < seconds * hz; i++) { w.update(1 / hz); each(w); } };
const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} statt ${b}`);

test("FA-E-31: Ein Fuß am Boden rutscht unter 1 cm, auch in der Kurve, am Hang und beim Hinknien", () => {
  const w = createWalker({ ...WALKER, path: [[-14, 3], [-7, -1], [0, 0]] }, HILLS), held = LEGS.map(() => new Vector3()), down = LEGS.map(() => false);
  w.kneel(true);
  let worst = 0;
  drive(w, w.arrival + 4, () => w.legs.forEach((l, i) => {
    if (l.planted && !down[i]) held[i]!.copy(l.sole);
    if (l.planted) worst = Math.max(worst, l.sole.distanceTo(held[i]!));
    down[i] = l.planted;
  }));
  assert.ok(worst < 0.01, `rutscht ${(worst * 100).toFixed(1)} cm`);
});

test("FA-E-31: Die Beine erreichen jeden Fuß, und die Sohle ist nie im Boden", () => {
  for (const ground of [FLAT, HILLS]) {
    const w = createWalker(WALKER, ground);
    w.kneel(true);
    drive(w, w.arrival + 4, () => w.legs.forEach((l, i) => {
      assert.ok(l.miss < 1e-3, `Bein ${i} fehlen ${l.miss} m bei ${w.time.toFixed(2)} s`);
      assert.ok(l.sole.y >= ground(l.sole.x, l.sole.z) - 1e-6, `Fuß ${i} im Boden bei ${w.time.toFixed(2)} s`);
    }));
  }
});

test("FA-E-31: Dreifußgang: Immer tragen drei Füße, davon mindestens einer je Seite", () => {
  const w = createWalker(WALKER, FLAT);
  drive(w, w.arrival + 1, () => {
    const down = LEGS.flatMap((l, i) => (w.legs[i]!.planted ? [Math.sign(l.x)] : []));
    assert.ok(down.length >= 3, `nur ${down.length} Füße am Boden bei ${w.time.toFixed(2)} s`);
    assert.ok(down.includes(1) && down.includes(-1), `eine Seite hängt in der Luft bei ${w.time.toFixed(2)} s`);
  });
});

/** Weite aller Schritte eines Fußes, die zwischen zwei Zeiten enden */
function strides(w: Walker, from: number, to: number): number[] {
  const out: number[] = [], last = w.legs[0]!.sole.clone();
  let down = true;
  drive(w, to, () => {
    const l = w.legs[0]!;
    if (l.planted && !down) { if (w.time > from) out.push(l.sole.distanceTo(last)); last.copy(l.sole); }
    down = l.planted;
  });
  return out;
}

test("FA-E-31: Die Schrittlänge folgt dem Tempo", () => {
  const travel = strides(createWalker(WALKER, FLAT), 4, 8), slow = strides(createWalker({ ...WALKER, path: [[-1.2, 0], [0, 0]] }, FLAT), 0, 5);
  for (const s of travel) near(s, WALKER.stride, 0.02, "Schritt im Reisetempo");
  assert.ok(slow.length > 0 && Math.max(...slow) < 0.8 * WALKER.stride, `kurzer Weg mit Schritten bis ${Math.max(...slow)} m`);
});

test("FA-E-31: Es hält genau am Ziel, alle Füße auf ihrem Ruheplatz, und sinkt um die genannte Tiefe", () => {
  const w = createWalker(WALKER, FLAT);
  w.kneel(true);
  drive(w, w.arrival + 0.1, () => {});
  near(w.body.x, 0, 1e-6, "Ort"); near(w.body.z, 0, 1e-6, "Spur");
  const stand = w.body.at.y;
  drive(w, 6, () => {});
  w.legs.forEach((l, i) => { near(l.sole.x, LEGS[i]!.z, 0.0101, `Fuß ${i} vorn`); near(l.sole.z, -LEGS[i]!.x, 0.0101, `Fuß ${i} seitlich`); });
  near(stand - w.body.at.y, 0.45, 0.01, "Knien"); near(w.body.at.y, WALKER.height - 0.45, 1e-3, "Höhe kniend");
  assert.equal(w.kneeling, 1);
});

test("FA-E-31: 30, 60 und 144 Bilder je Sekunde ergeben dieselbe Bewegung, Vorspulen auch", () => {
  const at = (hz: number) => { const w = createWalker(WALKER, HILLS); drive(w, 5, () => {}, hz); return w; };
  const a = at(60), jumped = createWalker(WALKER, HILLS);
  jumped.seek(5);
  for (const b of [at(30), at(144), jumped]) {
    assert.ok(a.body.at.distanceTo(b.body.at) < 1e-6, `Körper ${a.body.at.distanceTo(b.body.at)}`);
    assert.ok(a.body.swings[0]!.distanceTo(b.body.swings[0]!) < 1e-6, "Laterne");
  }
});

test("FA-E-31: Ungleich lange Bilder ruckeln nicht: Es kommt in jedem genau so weit, wie Zeit vergeht", () => {
  const w = createWalker(WALKER, FLAT);
  drive(w, 4, () => {});
  for (let i = 0, x = w.body.x; i < 120; i++, x = w.body.x) {
    const sec = [16.7, 15.1, 18.4, 33.3, 6.9][i % 5]! / 1000;
    w.update(sec);
    near(w.body.x - x, WALKER.speed * sec, 1e-4, `Bild ${i}`);
  }
});

test("FA-E-31: Der Körper federt und wiegt, aber höchstens wenige Zentimeter, die Laterne pendelt nach", () => {
  const w = createWalker(WALKER, FLAT);
  let [low, high, swing] = [0, 0, 0];
  drive(w, w.arrival, () => { low = Math.min(low, w.body.offset.y - WALKER.height); high = Math.max(high, w.body.offset.y - WALKER.height); });
  drive(w, 0.6, () => { swing = Math.max(swing, w.body.swings[0]!.length()); });
  assert.ok(high - low > 0.015 && high - low < 0.09, `Hub ${high - low} m`);
  assert.ok(swing > 0.01, "Die Laterne steht sofort still");
  drive(w, 12, () => {});
  assert.ok(w.body.swings[0]!.length() < 0.01, "Die Laterne kommt nicht zur Ruhe");
});

test("FA-E-31: Knie bleiben außen und über dem Boden, Reihe für Reihe getrennt", () => {
  const w = createWalker(WALKER, FLAT);
  w.kneel(true);
  drive(w, w.arrival + 4, () => {
    const joints = w.legs.map((l, i) => jointsOf(LEGS[i]!, l, l.shorter));
    joints.forEach(({ knee, root }, i) => {
      assert.ok(Math.abs(knee[0]) > Math.abs(root[0]) - 0.02, `Knie ${i} zeigt nach innen`);
      assert.ok(knee[1] + w.body.offset.y > 0.4, `Knie ${i} zu tief`);
    });
    for (const [a, b] of [[0, 1], [1, 2], [3, 4], [4, 5]] as const) assert.ok(w.legs[a]!.sole.x - w.legs[b]!.sole.x > 0.24, `Füße ${a} und ${b} treten sich bei ${w.time.toFixed(2)} s`);
  });
});

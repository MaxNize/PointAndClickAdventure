// Kamera einer Szene als Rechnung (FA-E-41): Kurve, Punkte, Gleiten.
import assert from "node:assert/strict";
import test from "node:test";
import { MathUtils } from "three";
import { alike, backAt, backSec, backWay } from "./back.ts";
import { calmOf, LIMITS } from "./calm.ts";
import { valueAt } from "./curve.ts";
import { createGlide, driftAt, poseOf, viewOf, type View } from "./glide.ts";
import { compileShot, lengthOf, type PathPoint } from "./track.ts";

const home = viewOf([3, 2.75, 8.8], [3, 1.25, 0], 25), room = { world: { cameras: { nah: { position: [1, 1.5, 4], target: [1, 1, 0], fov: 30, focus: 2 } } } } as const;
const compile = (path: readonly PathPoint[] | string) => compileShot({ path }, room as unknown as Parameters<typeof compileShot>[1], () => home);
const near = (a: number, b: number, what: string, most = 1e-9) => assert.ok(Math.abs(a - b) < most, `${what}: ${a} statt ${b}`);
function same(view: View, p: PathPoint) {
  const pose = poseOf(view);
  p.position.forEach((v, i) => near(pose.position[i]!, v, `Ort ${p.t} s`));
  p.target.forEach((v, i) => near(pose.target[i]!, v, `Ziel ${p.t} s`));
  near(pose.fov, p.fov, `Bildwinkel ${p.t} s`); near(pose.blur, p.blur ?? 0, `Schärfe ${p.t} s`);
}
const ride: PathPoint[] = [
  { t: 0, position: [0, 0.42, 6], target: [0, 1, 0], fov: 40, blur: 0.2 }, { t: 2, position: [0.6, 0.5, 4], target: [0.4, 1.2, 0], fov: 36 },
  { t: 5, position: [1.4, 1.8, 3], target: [1, 1.4, 0], fov: 30, blur: 0.4 }, { t: 8, position: [1.4, 2, 2.4], target: [1.2, 1.4, 0], fov: 30 },
];

test("FA-E-41: Eine Kurve hält an beiden Enden ihren Wert und läuft dazwischen sanft", () => {
  const keys = [[1, 0], [3, 2], [4, 1]] as const;
  assert.deepEqual([0, 1, 2, 3, 4, 9].map((t) => valueAt(keys, t)), [0, 0, 1, 2, 1, 1]);
  near(valueAt(keys, 1.5), 2 * MathUtils.smoothstep(0.25, 0, 1), "smoothstep");
  assert.equal(valueAt([[2, 7]], 0), 7);
});

test("FA-E-41: Ab drei Punkten geht die Kamera genau durch jeden, ohne Ruck", () => {
  const at = compile(ride);
  for (const p of ride) same(at(p.t), p);
  same(at(20), ride.at(-1)!);
  // Mit Geraden zwischen den Punkten spränge das Tempo am Punkt, die Beschleunigung läge dort weit über 10 m/s².
  const pull = calmOf((t) => poseOf(at(t)), 0, 8, 0.01).map((c) => c.pull);
  assert.ok(Math.max(...pull) < 2.5, `${Math.max(...pull)} m/s²`);
  pull.slice(1).forEach((p, i) => assert.ok(Math.abs(p - pull[i]!) < 0.1, "die Beschleunigung springt nicht"));
});

test("FA-E-41: Zwei Punkte ziehen mit smootherstep, einer steht", () => {
  const [a, b] = [ride[0]!, { ...ride[1]!, t: 4 }], at = compile([a, b]);
  same(at(0), a); same(at(4), b); same(at(9), b);
  near(at(1).position[2], MathUtils.lerp(6, 4, MathUtils.smootherstep(1, 0, 4)), "nach einem Viertel");
  assert.deepEqual(compile([a])(5), viewOf(a.position, a.target, a.fov, a.blur));
  assert.deepEqual([lengthOf({ path: ride }), lengthOf({ path: [a] }), lengthOf({ path: "nah" })], [8, 0, 0]);
});

test("FA-E-41: Statt der Punkte geht eine Ansicht des Raums, „standard“ folgt der Folgekamera", () => {
  assert.deepEqual(poseOf(compile("nah")(3)).position, [1, 1.5, 4]);
  assert.equal(compile("nah")(3).sharp, 2);
  assert.equal(compile("standard")(1), home);
  assert.throws(() => compile("fern"), /scene\.camera-missing/);
});

test("FA-E-41: Der Blick dreht über die Raumrückseite den kurzen Weg", () => {
  // Zwei Blicke nach vorn (+Z), einer knapp links, einer knapp rechts der Naht bei 180 Grad
  const [left, right] = [[-0.5, 1, 5], [0.5, 1, 5]] as const, p = (t: number, target: readonly [number, number, number]): PathPoint => ({ t, position: [0, 1, 0], target, fov: 30 });
  for (const path of [[p(0, left), p(4, right)], [p(0, left), p(3, right), p(6, left)]]) assert.ok(calmOf((t) => poseOf(compile(path)(t)), 0, 6).every((c) => c.speed < 1e-6) && Math.abs(compile(path)(2).yaw - compile(path)(0).yaw) < 12);
  const glide = createGlide(viewOf([0, 1, 0], left, 30));
  glide.go(0, compile([p(0, right)]));
  assert.ok(Math.abs(glide.viewAt(9).yaw - glide.viewAt(0).yaw) < 12);
});

test("FA-E-41: Gleiten nimmt einen Zug und jede andere Bewegung gleich", () => {
  const drift = { from: viewOf([1, 1.2, 6], [1, 1.2, 0], 25), to: viewOf([1.4, 1.3, 5], [1.2, 1.2, 0], 24, 0.5), sec: 5 }, [a, b] = [createGlide(home), createGlide(home)];
  a.go(1, drift); b.go(1, (t) => driftAt(drift, t));
  for (let t = 0; t < 9; t += 0.25) assert.deepEqual(a.viewAt(t), b.viewAt(t));
  assert.deepEqual(a.viewAt(1), home);
});

test("FA-E-41: Wer schnell weiterklickt, bekommt trotzdem eine ruhige Kamera, sec 0 schneidet", () => {
  const glide = createGlide(home), cut = createGlide(home);
  [[2.9, 1.2, 5.5], [3.1, 1.3, 5], [3.3, 1.2, 6.9], [3.5, 1.2, 6.4]].forEach((position, i) => glide.go(i * 0.3, compile([{ t: 0, position: position as [number, number, number], target: [2.8, 1.25, 2.2], fov: 25 }])));
  const calm = calmOf((t) => poseOf(glide.viewAt(t)), 0, 12, 0.05), most = (of: "pull" | "pan" | "tilt" | "twist") => Math.max(...calm.map((c) => Math.abs(c[of])));
  assert.ok(most("pull") < 2 && most("pan") < 12 && most("tilt") < 6 && most("twist") < 12, JSON.stringify([most("pull"), most("pan"), most("tilt"), most("twist")]));
  cut.go(2, compile("nah"), 0);
  assert.deepEqual([cut.viewAt(1.999).position, cut.viewAt(2).position], [[3, 2.75, 8.8], [1, 1.5, 4]]);
});

test("FA-E-41: Die Dauer, die die Engine selbst rechnet, bleibt immer unter den Grenzen, auch beim schnellen Weiterklicken", () => {
  let seed = 1;
  const any = (from: number, to: number) => { seed = (seed * 16807) % 2147483647; return from + ((to - from) * seed) / 2147483647; };
  const view = () => viewOf([any(0, 6), any(0.3, 2.8), any(3, 9)], [any(0, 6), any(0, 3), any(-2, 2.5)], any(18, 45));
  const check = (views: readonly View[], pace: number) => {
    const glide = createGlide(views[0]!), { born, sec } = views.slice(1).map((v, i) => glide.go(i * pace, () => v)).at(-1)!;
    for (const c of calmOf((t) => poseOf(glide.viewAt(t)), 0, born + sec, 0.05)) for (const what of ["pull", "pan", "tilt", "twist"] as const) assert.ok(Math.abs(c[what]) <= LIMITS[what], `${what} ${c[what]} bei ${c.t} s, alle ${pace} s: ${JSON.stringify(views)}`);
  };
  check([viewOf([3, 1.5, 6], [3, 1.5, 0], 30), viewOf([3, 1.5, 5.9], [3, 0.2, 0], 30)], 0); // 12 Grad Neigung auf 10 cm
  for (const [shots, pace] of [[1, 0], [2, 0.3], [4, 0.3], [2, 1], [4, 1], [4, 3]] as const) for (let i = 0; i < 40; i++) check(Array.from({ length: shots + 1 }, view), pace);
});

test("FA-E-41: Ohne „back“ dauert die Rückfahrt mindestens 2 s und so lange, dass sie ruhig bleibt", () => {
  const near = viewOf([3, 2.6, 8.3], [3, 1.25, 0], 25), half = (v: number) => Math.round(v * 10) / 10;
  assert.equal(backSec(near, home), 2);
  assert.equal(backSec(viewOf([3, 2.75, -9.2], [3, 1.25, -18], 25), home), 0, "18 m brauchten über 6 s, dort schneidet sie");
  assert.ok(Math.abs(backSec(viewOf([3, 2.75, 4.8], [3, 1.25, -4], 25), home) - 3.55) < 0.1, "4 m geradeaus");
  // Weg, Schwenk, Neigung, auch ein Blick nach vorn über die Naht bei 180 Grad
  const views = [viewOf([0.5, 1.2, 3], [1.5, 1, -1], 25), viewOf([3, 2.75, 8.8], [1.2, 1, 4], 25), viewOf([3, 1, 8], [3, 1.2, 3], 40)], front = [viewOf([0, 1, 0], [-0.5, 1, 5], 30), viewOf([0, 1, 0], [0.5, 1, 5], 30)] as const;
  for (const [from, to] of [...views.map((v) => [v, home] as const), front]) {
    const sec = backSec(from, to), calm = calmOf(backAt(from, to, sec), 0, sec, 0.01);
    for (const what of ["pull", "pan", "tilt", "twist"] as const) assert.ok(calm.every((c) => Math.abs(c[what]) <= LIMITS[what]), `${what} bei ${half(sec)} s`);
    assert.ok(sec > 0 && sec <= 6, `${half(sec)} s`);
  }
});

test("FA-E-41: Wer sich mitten im Gleiten herausklickt, sieht eine ruhige Rückfahrt oder einen echten Schnitt, nie einen kleinen Sprung", () => {
  const home = viewOf([3, 2.75, 8.8], [3, 1.25, 0], 25);
  for (const [to, sec] of [[viewOf([3, 1.6, 2], [6, 1.2, -3], 25), 5], [viewOf([4, 1.6, 6], [6, 1.2, 1], 30), 4], [viewOf([-3, 1.6, 0], [6, 1.2, 0], 25), 12]] as const) for (let left = 0.1; left < 6; left += 0.35) {
    const glide = createGlide(home);
    glide.go(0, () => to, sec);
    const from = (t: number) => glide.viewAt(left + t), way = backWay(from, home);
    if (way.sec === 0) { assert.ok(!alike(from(0), home), `${left.toFixed(2)} s: kleiner Sprung`); continue; }
    const start = calmOf((t) => poseOf(from(t)), 0, 0.1, 0.02), calm = calmOf(backAt(way.from, home, way.sec), 0, way.sec, 0.02);
    // Schneller als das Gleiten, aus dem sie kommt, wird sie nie.
    for (const key of ["pull", "pan", "tilt", "twist"] as const) assert.ok(Math.max(...calm.map((c) => Math.abs(c[key]))) <= Math.max(LIMITS[key], ...start.map((c) => 1.1 * Math.abs(c[key]))), `${left.toFixed(2)} s, ${way.sec.toFixed(1)} s: ${key}`);
  }
});

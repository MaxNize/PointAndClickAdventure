import assert from "node:assert/strict";
import { test } from "node:test";
import { CALM_SEC, coveredBy, createShadeRun, SHADE_SEC, type ShadeRun } from "./shadeState.ts";

const HOW = { fear: false, calm: false, snap: false }, FPS = 60;
const play = (run: ShadeRun, sec: number, calm = false) => { for (let i = 0; i < Math.round(sec * FPS); i++) run.advance(1 / FPS, calm); };
const hidden = () => { const run = createShadeRun(); run.aim(true, { ...HOW, snap: true }); return run; };

test("FA-E-96: Auftragen dauert 1,5 s, das Ende durch Licht 0,9 s, danach trägt sie die Fassung nicht mehr", () => {
  const run = createShadeRun();
  assert.equal(run.worn, false);
  run.aim(true, HOW); play(run, SHADE_SEC.on / 2);
  assert.ok(Math.abs(coveredBy(run.levels) - 0.5) < 0.02);
  play(run, SHADE_SEC.on / 2 + 0.05); assert.equal(coveredBy(run.levels), 1);
  run.aim(false, HOW); play(run, SHADE_SEC.lift - 0.1);
  assert.ok(run.worn && run.levels.lift > 0.8 && run.levels.crumble === 0);
  play(run, 0.15); assert.deepEqual([run.worn, coveredBy(run.levels)], [false, 0]);
});

test("FA-E-96: Mit Angst läuft die andere Front, 2,4 s lang", () => {
  const run = hidden();
  run.aim(false, { ...HOW, fear: true }); play(run, SHADE_SEC.crumble / 2);
  assert.ok(Math.abs(run.levels.crumble - 0.5) < 0.02 && run.levels.lift === 0);
});

test("FA-E-96: Endet es vor dem vollen Auftragen, bleibt der Stand stehen und das Ende läuft darüber", () => {
  const run = createShadeRun();
  run.aim(true, HOW); play(run, 0.6);
  const { on } = run.levels;
  run.aim(false, HOW); play(run, 0.3);
  assert.equal(run.levels.on, on); assert.ok(run.levels.lift > 0.3);
});

test("FA-E-96: Beginnt es neu, solange das Ende läuft, fängt das Auftragen vorn an", () => {
  const run = hidden();
  run.aim(false, HOW); play(run, 0.4);
  run.aim(true, HOW);
  assert.equal(coveredBy(run.levels), 0); play(run, SHADE_SEC.on + 0.05); assert.equal(coveredBy(run.levels), 1);
});

test("FA-E-96: Ein Sprung steht sofort am Ziel, auch mitten in einer Front", () => {
  const run = createShadeRun();
  run.aim(true, HOW); play(run, 0.4); run.aim(true, { ...HOW, snap: true });
  assert.equal(coveredBy(run.levels), 1);
  run.aim(false, HOW); play(run, 0.2); run.aim(false, { ...HOW, snap: true });
  assert.equal(run.worn, false);
});

test("FA-E-96: Ruhige Bewegung blendet in 1 s ohne Front, auch wenn der Schalter mitten im Lauf fällt", () => {
  const run = createShadeRun(), calm = { ...HOW, calm: true };
  run.aim(true, calm); play(run, CALM_SEC / 2, true);
  assert.equal(run.levels.on, 1); assert.ok(Math.abs(run.levels.fade - 0.5) < 0.02);
  play(run, CALM_SEC / 2 + 0.05, true); run.aim(false, calm); play(run, CALM_SEC / 2, true);
  assert.equal(run.levels.lift, 0); assert.ok(Math.abs(run.levels.fade - 0.5) < 0.02);
  const late = createShadeRun();
  late.aim(true, HOW); play(late, 0.75); const was = coveredBy(late.levels);
  late.advance(0, true);
  assert.equal(late.levels.on, 1); assert.ok(Math.abs(coveredBy(late.levels) - was) < 1e-9);
});

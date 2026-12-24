// Riemen, Rad und Spender laufen gleich schnell, und die Datei riemen.json enthält genau die gerechneten Zahlen.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { BELT, DRIVEN, DRIVER, GEAR, IDLER, PATH, RATIO, RPM } from "./layout.ts";
import { BELT_RPM, beltMotions } from "./motions.ts";

const read = (file: string) => JSON.parse(fs.readFileSync(`${ROOT}world3d/werkstatt/${file}`, "utf8")) as Record<string, Record<string, never>>;

test("FA-E-32: riemen.json: Bewegungen des Riemens sind die gerechneten (node assets-src/wandzahnrad/motions.ts druckt sie)", () => {
  const belt = read("riemen.json");
  assert.deepEqual(belt.phases.riemen, { rpm: BELT_RPM, upSec: 0, downSec: 0 });
  for (const [name, motion] of Object.entries(beltMotions())) assert.deepEqual(belt.motions[name], motion, name);
});

test("FA-E-32: Der Riemen läuft überall so schnell wie die Scheiben unter ihm", () => {
  const speed = (rpm: number, r: number) => (rpm / 60) * 2 * Math.PI * r, half = BELT.thickness / 2, belt = (BELT_RPM / 60) * PATH.length;
  assert.ok(Math.abs(speed(RPM, DRIVER.r + half) - belt) < 1e-5);
  assert.ok(Math.abs(speed(RPM * RATIO.driven, DRIVEN.r + half) - belt) < 1e-5);
  assert.ok(Math.abs(speed(-RPM * RATIO.idler, IDLER.r + half) - belt) < 1e-5);
});

test("FA-E-32: Der Riemen ist geschlossen, knickt nirgends und berührt nur seine Scheiben", () => {
  const n = 2000, wheels = [DRIVER, IDLER, DRIVEN];
  let last = PATH.at(0);
  for (let i = 1; i <= n; i++) {
    const p = PATH.at((i / n) * PATH.length), step = Math.hypot(p.at[0] - last.at[0], p.at[1] - last.at[1]);
    assert.ok(Math.abs(step - PATH.length / n) < 2e-4, `Sprung bei ${i}`);
    assert.ok(Math.abs(p.turn - last.turn) < 3, `Knick bei ${i}`);
    for (const w of wheels) assert.ok(Math.hypot(p.at[0] - w.at[0], p.at[1] - w.at[1]) > w.r + BELT.thickness / 2 - 1e-6, `Riemen steckt bei ${i} in einer Scheibe`);
    last = p;
  }
  assert.ok(Math.abs(last.turn - PATH.at(0).turn + 360) < 1e-6, "eine Umdrehung im Uhrzeigersinn je Umlauf");
});

test("FA-E-32: Das Rad läuft vor dem Riemen, ohne ihn zu streifen", () => {
  assert.ok(GEAR.z - GEAR.width / 2 - 0.007 > BELT.z + BELT.width / 2 + 0.004 + 0.0025);
});

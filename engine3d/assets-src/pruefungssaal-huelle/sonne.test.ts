// Die sinkende Sonne des Prüfungssaals: vier Stände, Himmel, Landschaft und Schattenkarte passen in jeder Zwischenlage zusammen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, MathUtils } from "three";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { createLevels, lampLevel, sharedLight } from "../../src/features/light/levels.ts";
import { lightRooms } from "../../src/features/light/rooms.ts";
import { wayOf } from "../../src/features/light/stands.ts";
import { createRoomDrives, type RoomDrives } from "../../src/world/drives.ts";
import { loadGame } from "../../src/world/loadGame.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { gameDirs } from "../../tools/lib/games.mjs";
import { WINDOW } from "../fenster-saal/measures.ts";
import { bend, heightAt, HORIZON, hourName, HOURS, scaleAt, SKY, STONE, SUN, SUNK_AT } from "../fenster-saal/painting.ts";
import { ABOVE, SETTING, SUNK } from "../fenster-saal/sky.ts";
import { FRONT, ROOM } from "./measures.ts";

type V3 = [number, number, number];
const ID = "pruefungssaal", game = loadGame(gameDirs(ROOT).find((g) => g.id === "hauptspiel")!), world = game.worlds.get(ID)!, { def } = game.content.rooms.get(ID)!;
const K = "pruefung.kupfer.getrennt", Z = "pruefung.zinn.getrennt", G = "pruefung.kupfer.geklebt", B = "pruefung.bestanden", STEPS = [[], [K], [K, Z], [K, Z, G], [K, Z, G, B]];
const base = createRuntime(game.content, { room: ID, spawn: Object.keys(def.spawns)[0]! }).state, state = (flags: readonly string[]) => ({ ...base, flags: new Set(flags) });
const at = (step: number): RoomDrives => { const d = createRoomDrives(world, def); d.sync(state(STEPS[step]!), { snap: true }); return d; };
const suns = Object.values(world.lights).filter((l) => l.type === "sun" && l.position && l.layer) as unknown as { position: V3; target: V3; box?: number }[], ways = suns.map((l) => wayOf(l.position, l.target));
const deg = MathUtils.radToDeg;

test("FA-E-34: Jede Lampe einer Schicht des Prüfungssaals wird geschaltet, die Glasgeräte erst nach der Sonne", () => {
  const on = STEPS.map((_, i) => { const d = at(i); return Object.keys(world.lights).filter((n) => world.lights[n]!.layer && d.lightLevel(n) > 0); });
  for (const [name, { layer }] of Object.entries(world.lights)) if (layer) assert.ok(on.some((list) => !list.includes(name)), `${name} ist immer an`);
  assert.deepEqual(on.map((list) => list.filter((n) => n.startsWith("glas-")).length), [0, 0, 0, 0, 6]);
  assert.deepEqual(on.map((list) => list.filter((n) => n.startsWith("sonne")).join()), ["sonne", "sonne-2", "sonne-3", "sonne-4", ""]);
});

test("FA-E-34: Die Sonne sinkt mit jeder Lösung, im Raum und im Fenster, zuletzt steht sie auf dem Incendium", () => {
  assert.equal(ways.length, 4);
  ways.forEach((w, i) => assert.ok(!i || deg(ways[i - 1]!.up - w.up) >= 5, `Stand ${i + 1} steht ${deg(w.up).toFixed(1)}° hoch`));
  const sunk = STEPS.map((_, i) => { const { offsets } = at(i); return { sky: offsets.get("pivot:himmel")!, sun: offsets.get("pivot:sonne")! }; });
  for (const [i, { sky, sun }] of sunk.entries()) {
    assert.ok(Math.abs(sky.y - sun.y) < 1e-6, `Stand ${i + 1}: Himmel und Sonne sinken gleich weit`);
    assert.ok(Math.abs(Math.sin(sky.ry) * -SKY + sun.x) < 0.06, `Stand ${i + 1}: Der helle Hof bleibt an der Sonne`);
    assert.ok(!i || sun.y < sunk[i - 1]!.sun.y - 0.5, `Stand ${i + 1} sinkt sichtbar`);
  }
  const inWindow = (i: number) => [SUN[0] + sunk[i]!.sun.x / scaleAt(SUNK_AT), SUN[1] + sunk[i]!.sun.y / scaleAt(SUNK_AT)] as const, [x, y] = inWindow(3), r = 0.075;
  for (const i of [0, 1, 2]) assert.ok(inWindow(i)[1] - r > HORIZON, `Stand ${i + 1}: Die Sonne steht frei über dem Horizont`);
  assert.ok(Math.abs(x - STONE[0]) < 0.06 && y > STONE[1] + 0.2 && y < STONE[1] + 0.32, `Stand 4: ${x.toFixed(2)}, ${y.toFixed(2)}`);
  assert.ok(Math.abs(sunk[4]!.sky.y + SETTING) < 1e-6);
});

test("FA-E-34: Keine erlaubte Kamera sieht den Rand der Kulisse", () => {
  // Weitester Stand der Standardkamera: Abstand × 1,08, vom Fenster aus. Dahinter schneidet die Kamera bei 60 m ab.
  const { position: [, y, z], target } = world.cameras.standard as unknown as { position: V3; target: V3 }, reach = Math.hypot(y - target[1], z - target[2]) * 1.08;
  for (const s of [-60, 0, 60]) { const [x, , far] = bend(s, 0, -SKY); assert.ok(Math.hypot(x, far) + reach < 60); }
  assert.ok(SUNK_AT > SKY);
  // Die hohen Schleier liegen in jedem Stand über dem, was die Standardkamera durch die Öffnung sieht
  assert.ok((heightAt(WINDOW.height, SKY) - heightAt(HORIZON, SKY) + SETTING) * 1.05 < ABOVE);
});

test("FA-E-34: Die Landschaft wechselt in kleinen Schritten im Takt des sinkenden Himmels, von Stand zu Stand", () => {
  const seen = (d: RoomDrives) => Array.from({ length: HOURS }, (_, i) => i).find((i) => (d.shown.get(`part:${hourName(i)}`) ?? 1) > 0)!;
  const hours = STEPS.map((_, i) => seen(at(i)));
  assert.deepEqual([hours[0], hours[4]], [0, HOURS - 1]);
  // Der Rand der Rauchfahne ist nach dieser Höhe gemalt
  hours.forEach((hour, step) => assert.ok(Math.abs(at(step).offsets.get("pivot:himmel")!.y - SUNK[hour]!) < 1e-6, `Stand ${step + 1}: SUNK nennt ${SUNK[hour]}`));
  for (let step = 1; step < STEPS.length; step++) {
    const d = at(step - 1), height = () => d.offsets.get("pivot:himmel")!.y, from = height(), to = at(step).offsets.get("pivot:himmel")!.y, count = hours[step]! - hours[step - 1]!;
    d.sync(state(STEPS[step]!));
    let last = seen(d);
    for (let t = 0; t < 14; t += 1 / 60) {
      d.update(1 / 60);
      const now = seen(d);
      if (now === last) continue;
      // Das Bild geht, wenn der Himmel auf halbem Weg zum nächsten ist
      const done = (height() - from) / (to - from), wanted = (last - hours[step - 1]! + 0.5) / count;
      assert.ok(now === last + 1 && Math.abs(done - wanted) < 0.03, `Stand ${step + 1}, ${hourName(last)}: Himmel bei ${done.toFixed(2)} statt ${wanted.toFixed(2)}`);
      last = now;
    }
    assert.equal(last, hours[step]);
  }
});

test("FA-E-34: Nach der Prüfung geht die Sonne in gut anderthalb Sekunden weich aus, ohne Ruck am Ende", () => {
  const values = lightRooms(game.rooms).find((r) => r.room === ID)!, d = at(3), power = () => sharedLight(values, d, values.lights.find((l) => l.name === "sonne")!, new Color()), full = power(), HZ = 60;
  d.sync(state(STEPS[4]!));
  const seen = [full];
  for (let t = 0; t < 4; t += 1 / HZ) { d.update(1 / HZ); seen.push(power()); }
  const speed = seen.slice(1).map((v, i) => ((seen[i]! - v) / full) * HZ), out = seen.findIndex((v) => v < full * 0.01) / HZ;
  assert.ok(out > 1.4 && out < 2.2, `aus nach ${out.toFixed(2)} s`);
  // Je Sekunde höchstens so viel der vollen Stärke, und das Tempo ändert sich nie auf einen Schlag
  assert.ok(Math.max(...speed) < 1.3, `${Math.max(...speed).toFixed(2)} der Stärke je Sekunde`);
  speed.slice(1).forEach((v, i) => assert.ok(Math.abs(v - speed[i]!) < 0.12, `Ruck bei ${((i + 1) / HZ).toFixed(2)} s: ${speed[i]!.toFixed(2)} → ${v.toFixed(2)}`));
});

test("FA-E-34: Ist die Prüfung bestanden, während die Sonne noch zu Gutta schwenkt, steigt sie nie und schwenkt nie zurück, solange sie scheint", () => {
  const values = lightRooms(game.rooms).find((r) => r.room === ID)!, stands = values.lights.filter((l) => /^sonne(-\d)?$/.test(l.name)), HZ = 60, first = values.lights.find((l) => l.name === "sonne")!;
  assert.equal(stands.length, 4);
  // Seitenwinkel gegen Stand 3, Richtung Stand 4 positiv
  const wrap = (a: number) => MathUtils.euclideanModulo(a + Math.PI, 2 * Math.PI) - Math.PI, way = Math.sign(wrap(ways[3]!.around - ways[2]!.around));
  for (let wait = 1; wait <= 10; wait += 0.5) {
    const d = at(2), now = { up: NaN, side: NaN };
    const levels = createLevels(values, d, { lights: [], shown: () => true, move: (_, p, t) => { const w = wayOf(p.toArray(), t.toArray()); now.up = deg(w.up); now.side = way * deg(wrap(w.around - ways[2]!.around)); } });
    levels.update(0, true);
    let last = { ...now };
    d.sync(state(STEPS[3]!));
    for (let frame = 1; frame <= (wait + 6) * HZ; frame++) {
      if (frame === wait * HZ + 1) d.sync(state(STEPS[4]!));
      d.update(1 / HZ); levels.update(1 / HZ);
      const power = stands.reduce((sum, l) => sum + lampLevel(values, d, l), 0), when = `bestanden nach ${wait} s, bei ${(frame / HZ).toFixed(2)} s`;
      if (power > 0) assert.ok(now.up <= last.up + 1e-6 && now.side >= last.side - 1e-6, `${when}: Höhe ${last.up.toFixed(2)}° → ${now.up.toFixed(2)}°, Seite ${last.side.toFixed(2)}° → ${now.side.toFixed(2)}°, Stärke ${power.toFixed(3)}`);
      else if (now.up > last.up + 1) assert.ok(sharedLight(values, d, first, new Color()) < 0.1, `${when}: springt bei hellem Licht`);
      last = { ...now };
    }
    assert.ok(Math.abs(now.up - deg(ways[0]!.up)) < 1e-3, `bestanden nach ${wait} s: Die Dämmerung scheint vom Hauptlicht aus`);
  }
});

/** Grenzen der Schattenkamera wie in src/features/light/rig.ts. Was dahinter liegt, gilt als beschienen. */
test("FA-E-34: Die Schattenkarte fasst den Raum in jeder Zwischenlage der Sonne", () => {
  const [first] = suns as [(typeof suns)[0]], { far } = ways[0]!, box = first.box!;
  for (const { target } of suns) assert.deepEqual(target, first.target, "alle Stände zielen auf dieselbe Stelle, sonst wandert der Kasten");
  // Höhe und Seite unabhängig voneinander, das schließt jede Reihenfolge der Lösungen ein
  const sides = ways.map((w) => (w.around + 2 * Math.PI) % (2 * Math.PI)), span = (all: number[], t: number) => MathUtils.lerp(Math.min(...all), Math.max(...all), t);
  for (let u = 0; u <= 1; u += 0.1) for (let v = 0; v <= 1; v += 0.05) {
    const up = span(ways.map((w) => w.up), u), side = span(sides, v), d = [-Math.sin(side) * Math.cos(up), -Math.sin(up), -Math.cos(side) * Math.cos(up)];
    for (const x of [-0.2, ROOM.w + 0.56]) for (const h of [0, ROOM.h]) for (const z of [-WINDOW.depth, FRONT]) {
      const off = [x, h, z].map((c, i) => c - first.target[i]!), along = off.reduce((sum, c, i) => sum + c * d[i]!, 0), aside = Math.sqrt(off.reduce((sum, c) => sum + c * c, 0) - along * along);
      assert.ok(aside < box && far + along > 1 && far + along < 19, `${deg(up).toFixed(0)}° hoch, ${deg(side).toFixed(0)}° herum, Ecke ${x}, ${h}, ${z}: ${(far + along).toFixed(1)} m vor der Lampe, ${aside.toFixed(1)} m daneben`);
    }
  }
});

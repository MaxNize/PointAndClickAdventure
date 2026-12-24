import assert from "node:assert/strict";
import { test } from "node:test";
import { positionAt, type V3 } from "./ballistics.ts";
import { createRandom } from "./emission.ts";
import { blast, CLIMB, createShot, FORMS, RISE, SPARK, STAR, type Form } from "./shells.ts";
import { setup } from "./testRoom.ts";
import { worlds } from "../../world/testWorld.ts";

/** Seespiegel der Nachtlandschaft, Höhe von `anchor:feuerwerk-*` */
const LAKE = -2.4;
const shot = (form: Form, far = false, seed = 5) => createShot({ t: 2, target: [3.4, 4.3, 3.9], direction: [-0.13, 0.99, -0.04], radius: 1.9, count: 130, form, far, ground: far ? LAKE : 0, random: createRandom(seed) });

test("FA-E-36: Rakete startet am Boden und blüht 0,6 s später genau an ihrem Punkt", () => {
  for (const far of [false, true]) {
    const { rocket, bloom, stars } = shot("peony", far);
    assert.equal(rocket.p[1], far ? LAKE : 0);
    assert.ok(Math.abs(bloom.t - 2 - RISE) < 1e-9);
    [3.4, 4.3, 3.9].forEach((c, k) => assert.ok(Math.abs(bloom.p[k]! - c) < 1e-6));
    assert.ok(stars.slice(1).every((s) => s.birth >= bloom.t - 1e-9), "Stern vor dem Schlag");
  }
});

test("FA-E-36: jede Form füllt ihren Halbmesser und bleibt darin", () => {
  for (const form of FORMS) {
    const { bloom, stars } = shot(form), wide = Math.max(...stars.slice(1).map((s) => Math.hypot(...positionAt(s, s.life, STAR).map((c, k) => (k === 1 ? 0 : c - bloom.p[k]!)))));
    assert.ok(wide > 1.4 && wide < 2.5, `${form}: ${wide.toFixed(2)} m`);
    assert.ok(stars.length > 85 && stars.length <= 1 + 130 * 1.6, `${form}: ${stars.length} Sterne`);
  }
});

test("FA-E-36: Funkenregen erreicht den Boden, springt ab und fällt nie hindurch", () => {
  const { sparks } = shot("willow");
  assert.ok(sparks.length <= 130 * 1.95);
  assert.ok(sparks.filter((s) => s.birth > 2.6 && s.later.length > 0).length > 40, "zu wenige aus der Blüte treffen den Boden");
  for (const s of sparks) [s, ...s.later].forEach((leg, i, legs) => {
    const end = legs[i + 1]?.t ?? (legs.length > 3 ? leg.t : s.birth + s.life);
    for (let t = leg.t; t < end; t += 0.02) assert.ok(positionAt({ t: leg.t, p: leg.p as V3, v: leg.v }, t - leg.t, SPARK)[1] > -1e-3);
  });
  assert.ok(shot("willow", true).sparks.every((s) => s.later.length === 0));
});

/** Alle Raketen starten 0,3 s nach dem Einschalten, damit auch das erste Pfeifen (0,3 s davor) in die Runde passt. */
const LEAD = 0.3;
/** Stärke der Lampe für alle Blitze. Schwellen sind ein Anteil davon, sie wird mit dem Licht des Raums eingestellt. */
const FLASH = worlds.get("foyer")!.lights["feuerwerk-1"]!.intensity;
test("FA-E-36: großes Finale: Schläge 0,9 s nach 0 / 0,3 / 0,7 / 1,1 s, je 2,2 s, eine Lampe für alle", () => {
  const s = setup("foyer", "firework", []), lamps = () => s.stage.lights("foyer").filter((l) => l.name === "blitz");
  for (let i = 0; i < 30; i++) s.step(1 / 60);
  assert.equal(s.alive(), 0);
  s.set(["foyer.tor-offen", "foyer.feuerwerk-gross"]);
  const start = s.time, peaks: number[] = [];
  let before = 0, rising = false;
  for (let i = 0; i < 60 * 4.4; i++) {
    s.step(1 / 60);
    const now = s.flash()!.intensity;
    if (now > before * 1.5 && now > 0.43 * FLASH && !rising) { peaks.push(s.time - start); rising = true; }
    if (now < before) rising = false;
    before = now;
  }
  assert.equal(lamps().length, 1);
  [0, 0.3, 0.7, 1.1, 2.2, 2.5, 2.9, 3.3].forEach((at, i) => assert.ok(Math.abs(peaks[i]! - at - LEAD - RISE) < 0.05, `Schlag ${i + 1} bei ${peaks[i]?.toFixed(2)} s`));
});

test("FA-E-36: ferne Raketen steigen von den drei Ankern der Nachtlandschaft auf und bleiben unter dem Torbogen", () => {
  const far = Object.values(worlds.get("foyer")!.emitters).filter((e) => e.node.startsWith("anchor:"));
  assert.deepEqual(far.map((e) => e.node).sort(), ["links", "mitte", "rechts"].map((s) => `anchor:feuerwerk-${s}`));
  // Standardkamera (2,2 m hoch, 13,5 m vor dem Tor) über den Scheitel der Öffnung (2,82 m bei z −0,3) auf die Anker, 20 bis 24 m draußen
  for (const z of [-20, -22, -24]) assert.ok(LAKE + CLIMB < 2.2 + ((2.82 - 2.2) * (13.5 - z)) / 13.8);
});

test("FA-E-36: kleines Finale ist nur die Wunderkerze, sie flackert schwach und erlischt", () => {
  const s = setup("foyer", "firework", ["foyer.tor-offen", "foyer.feuerwerk-klein"]);
  for (let i = 0; i < 180; i++) { s.step(1 / 60); assert.ok(s.flash()!.intensity < 0.215 * FLASH); }
  assert.ok(s.alive() > 40 && s.alive() < 250, `${s.alive()} Funken`);
  s.set(["foyer.tor-offen"]);
  for (let i = 0; i < 180; i++) s.step(1 / 60);
  assert.equal(s.alive(), 0);
  assert.equal(s.flash()!.intensity, 0);
});

test("FA-E-36: der Lichtschlag ist kurz und verlischt", () => {
  assert.equal(blast(-0.1), 0);
  assert.ok(blast(0.03) > 0.7 && blast(0.4) < 0.25 && blast(2.5) < 0.01);
});

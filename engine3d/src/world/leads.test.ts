// Eine Szene führt eine Phase (FA-E-63): Bild, Funken und Klang folgen ihr, ein Sprung schlägt nicht, und zurück läuft sie nie.
import assert from "node:assert/strict";
import { test } from "node:test";
import { setup } from "../features/effects/testRoom.ts";
import { beatOf, createBeatMemory } from "../features/sound/beat.ts";
import { createLeads, type PhaseLead } from "./leads.ts";

const FRAME = 1 / 60;
/** Die Presse der Werkstatt: `key` nennt ihre Funken, `at` die Stelle des Schlags. Klang und Funken hören auf dieselbe Phase. */
function press() {
  const s = setup("werkstatt", "sparks", ["werkstatt.presse-repariert"]), { drives, world } = s.room;
  const { phase, burst } = world.emitters.funken!, name = phase!, at = burst!.at, struck = createBeatMemory();
  const lead: { -readonly [K in keyof PhaseLead]: PhaseLead[K] } = { turns: 0, epoch: 0 };
  /** Ein Bild. Zurück kommt, wo es geschlagen hat. */
  const step = () => {
    const hits = s.hits.length, alive = s.alive();
    s.step(FRAME);
    const sound = struck("test", beatOf(s.room, name, () => undefined), [at], false);
    return { hit: s.hits.slice(hits).some((h) => h.key === "emitters.funken"), sparks: s.alive() > alive, sound };
  };
  const take = () => { Object.assign(lead, { turns: drives.phase(name).turns }); drives.steer(name, () => lead); };
  return { drives, name, at, lead, step, take };
}
const ALL = { hit: true, sparks: true, sound: true }, NONE = { hit: false, sparks: false, sound: false };

test("FA-E-63: Eine geführte Phase schlägt, wenn ihre Führung es sagt, in Bild und Klang zugleich", () => {
  const { drives, name, at, lead, step, take } = press();
  step(); take();
  lead.turns = Math.ceil(lead.turns) + at - 0.01;
  step();
  for (let i = 0; i < 200; i++) assert.deepEqual(step(), NONE, "Die Führung steht, also steht auch die Phase");
  lead.turns += 0.02;
  assert.deepEqual(step(), ALL);
  assert.equal(drives.phase(name).turns, lead.turns);
  // Das Handrad dreht sich mit der Phase, bei −37,5 gegen 37,5 Umdrehungen je Minute einmal rückwärts
  const wheel = drives.offsets.get("pivot:handrad")!.rz / (2 * Math.PI);
  assert.ok(Math.abs(wheel - (1 - (lead.turns % 1))) < 1e-9, `${wheel}`);
});

test("FA-E-36: Ein Takt zählt ab dem Bild davor, ein neuer ab seinem Beginn, ein frischer Raum gar nicht", () => {
  const struck = createBeatMemory(), at = [0.5];
  assert.equal(struck("a", { turns: 0.6, from: 0.4 }, at, false), true, "neu, zählt ab `from`");
  assert.equal(struck("a", { turns: 1.6, from: 1.6 }, at, true), false, "frisch");
  assert.equal(struck("a", { turns: 2.4, from: 2.4 }, at, false), false, "der Schlag bei 1,5 ist nicht nachgeholt");
  assert.equal(struck("a", { turns: 2.6, from: 2.6 }, at, false), true);
  assert.equal(struck("a", undefined, at, false), false);
  assert.equal(struck("a", { turns: 3.6, from: 3.6 }, at, false), false, "nach einer Lücke beginnt er neu");
});

test("FA-E-63: Ein Sprung löst 0 Schläge aus, das Bild danach zählt wieder", () => {
  const { drives, name, at, lead, step, take } = press();
  step(); take(); step();
  const { epoch } = drives.phase(name), whole = Math.ceil(lead.turns) + 3;
  Object.assign(lead, { turns: whole + at + 0.1, epoch: 1 });
  assert.deepEqual(step(), NONE);
  assert.deepEqual([drives.phase(name).turns, drives.phase(name).epoch], [lead.turns, epoch + 1]);
  lead.turns = whole + 1 + at + 0.01;
  assert.deepEqual(step(), ALL);
  assert.equal(drives.phase(name).epoch, epoch + 1, "Ohne Sprung bleibt es dabei");
});

test("FA-E-63: Beginnt die Führung weiter vorn, ist auch das ein Sprung ohne Schlag", () => {
  const { drives, name, at, lead, step } = press();
  step();
  lead.turns = 5 + at;
  drives.steer(name, () => lead);
  assert.deepEqual(step(), NONE);
  assert.equal(drives.phase(name).epoch, 1);
});

test("FA-E-63: Übernahme und Freigabe sind nahtlos, danach läuft die Phase mit ihrem eigenen Tempo weiter", () => {
  const { drives, name, lead, step, take } = press();
  for (let i = 0; i < 300; i++) step();
  take();
  assert.equal(drives.phase(name).turns, lead.turns);
  for (let i = 0; i < 100; i++) { lead.turns += 0.001; step(); }
  const before = drives.phase(name);
  drives.steer(name);
  assert.deepEqual(drives.phase(name), before);
  step();
  const { rpm } = { rpm: 60 * (drives.phase(name).turns - before.turns) / FRAME };
  step();
  assert.ok(rpm > 0 && Math.abs(60 * (drives.phase(name).turns - before.turns) / (2 * FRAME) - rpm) < 1e-6);
  drives.steer(name);
  assert.equal(drives.phase(name).epoch, 0, "zweimal freigeben ändert nichts");
});

test("FA-E-63: Zurück läuft eine geführte Phase nie, und alle fragen je Bild denselben Stand", () => {
  let asked = 0;
  const leads = createLeads((_, t) => t), at = [4, 3, 4.5];
  leads.steer("a", 5, () => ({ turns: at[asked++] ?? 9, epoch: 0 }));
  assert.equal(leads.turns("a", 5), 5, "Sie beginnt hinter dem freien Stand");
  leads.refresh();
  assert.deepEqual([leads.turns("a", 6), leads.turns("a", 7), asked], [5, 5, 2]);
  leads.refresh(); leads.refresh();
  assert.deepEqual([leads.turns("a", 8), leads.epoch("a"), leads.turns("b", 8)], [9, 0, 8]);
  leads.steer("a", 10);
  assert.deepEqual([10, 12].map((t) => leads.turns("a", t)), [9, 11]);
  leads.steer("a", 12);
  assert.equal(leads.turns("a", 12), 11, "noch einmal freigeben verschiebt nichts");
});

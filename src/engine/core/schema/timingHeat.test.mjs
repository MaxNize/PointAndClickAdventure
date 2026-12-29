// Schema des Brauens (FA-E-66). Ob es Zutaten und Flags gibt, prüft erst der Validator.
import assert from "node:assert/strict";
import test from "node:test";
import { heatTiming } from "./timingHeat.ts";

const glue = () => ({
  schemaVersion: 1, id: "leim-kochen", kind: "heat", foam: 3, restart: "all",
  max: 1, start: { heat: 0.1, flame: 1 }, tauMs: 5000, backMs: 900, flames: [0.05, 0.3, 0.6, 1.4],
  tray: [{ item: "salz", early: [{ type: "say", text: "Das kommt zuletzt." }] }, { item: "mehl" }],
  harder: { by: 0.025, when: [{ flag: "leim.klumpig" }] },
  sway: { when: { not: { flag: "leim.hilfe" } }, amp: 0.5, waves: [{ ms: 7000, part: 1, shift: 0 }] },
  easy: { after: 2, wider: 0.05, pace: 0.7, sway: 0.5 }, calm: { flames: [0.1, 0.34, 0.6, 0.9], tauMs: 350 },
  rounds: [
    { from: 0.24, to: 0.46, holdMs: 1500, before: [{ type: "say", text: "Erst das Feuer." }] },
    { item: "mehl", from: 0.24, to: 0.5, cools: 0.1, load: 0.3, holdMs: 6000, leave: { not: { flag: "leim.hilfe" } } },
    { item: "salz", from: 0.24, to: 0.44, holdMs: 0 },
  ],
  boiled: [{ type: "wait", ms: 2200 }], solved: [{ type: "setFlag", flag: "leim.fertig" }],
});
/** Beanstandete Felder nach `change`, leer heißt gültig */
function issues(change = () => {}) {
  const data = glue();
  change(data, data.rounds);
  const result = heatTiming.safeParse(data);
  return result.success ? [] : result.error.issues.map((i) => i.path.join("."));
}

test("FA-E-66: Das Beispiel ist gültig, auch ohne freiwillige Felder", () => {
  assert.deepEqual(issues(), []);
  assert.deepEqual(issues((d, [, flour]) => { for (const key of ["harder", "sway", "restart"]) delete d[key]; for (const key of ["cools", "load", "leave"]) delete flour[key]; }), []);
});

test("FA-E-66: Je Regel fällt eine ungültige Datei auf, genau an ihrem Feld", () => {
  const cases = {
    "from unter to": [(_, r) => { r[1].from = 0.5; }, "rounds.1.to,rounds.1.from"],
    "schmaler als jeder Bereich": [(_, r) => { Object.assign(r[1], { from: 0.31, to: 0.36 }); }, "rounds.1.to"],
    "to höchstens max": [(_, r) => { r[1].to = 1.01; }, "rounds.1.to"],
    "cools nur mit Zutat": [(_, r) => { r[0].cools = 0.1; }, "rounds.0.item"],
    "load nur mit Zutat": [(_, r) => { r[0].load = 0.1; }, "rounds.0.item"],
    "leave nicht in der letzten Runde": [(_, r) => { r[2].leave = { flag: "x" }; }, "rounds.2.leave"],
    "leichter ist nie enger": [(d) => { d.easy.wider = -0.01; }, "easy.wider"],
    "leichter ist nie schneller": [(d) => { d.easy.pace = 1.1; }, "easy.pace"],
    "leichter schwankt nie stärker": [(d) => { d.easy.sway = 1.1; }, "easy.sway"],
    "Stufen steigen": [(d) => { d.flames = [0.05, 0.6, 0.3, 1.4]; }, "flames"],
    "höchste Stufe kocht über, auch mit der größten Last": [(d) => { d.flames[3] = 1.3; }, "flames"],
    "nur die höchste kocht über": [(d) => { d.flames[2] = 1; }, "flames"],
    "nur die höchste kocht über, auch wenn eine Zutat nachheizt": [(d, r) => { d.flames[2] = 0.9; r[1].load = -0.1; }, "flames"],
    "early braucht eine Runde": [(d) => { d.tray.push({ item: "gift", early: [] }); }, "tray.2.early"],
    "early nicht an der ersten Zutat": [(d) => { d.tray[1].early = []; }, "tray.1.early"],
    "start.flame gibt es": [(d) => { d.start.flame = 4; }, "start.flame"],
    "start.heat unter max": [(d) => { d.start.heat = 1; }, "start.heat"],
    "ruhige Stufen steigen": [(d) => { d.calm.flames = [0.1, 0.34, 0.34, 0.9]; }, "calm.flames"],
    "ruhig gleich viele Stufen": [(d) => { d.calm.flames.pop(); }, "calm.flames"],
    "ruhig kocht nichts über": [(d) => { d.calm.flames[3] = 1; }, "calm.flames"],
    "zu heiß für die kleinste Stufe": [(d) => { d.flames[0] = 0.25; }, "rounds.0.from,rounds.1.from,rounds.2.from"],
    "zu heiß, weil die Zutat nachheizt": [(_, r) => { r[1].load = -0.2; }, "rounds.1.from,rounds.2.from"],
    "ruhig trifft jede Stufe daneben": [(_, r) => { Object.assign(r[2], { from: 0.35, to: 0.45 }); }, "rounds.2.from"],
  };
  for (const [name, [change, path]] of Object.entries(cases)) assert.equal(issues(change).join(), path, name);
});

test("FA-E-66: Zahlen und Längen außerhalb ihrer Grenzen fallen auf, ebenso Tippfehler und fehlende Pflichtfelder", () => {
  const cases = [
    [(d) => { d.foam = 0; }, "foam"], [(d) => { d.tauMs = 99; }, "tauMs"], [(d) => { d.tauMs = 60_001; }, "tauMs"], [(d) => { d.calm.tauMs = 99; }, "calm.tauMs"],
    [(d) => { d.backMs = -1; }, "backMs"], [(d) => { d.flames = [1.4]; }, "flames"], [(d) => { d.tray = []; }, "tray"], [(d) => { d.harder.when = []; }, "harder.when"],
    [(d) => { d.harder.by = 0; }, "harder.by"], [(d) => { d.sway.waves = []; }, "sway.waves"], [(d) => { d.sway.waves[0].ms = 0; }, "sway.waves.0.ms"],
    [(d) => { d.rounds = []; }, "rounds"], [(d) => { d.rounds = Array(10).fill(d.rounds[0]); }, "rounds"], [(_, r) => { r[1].calm = "k1"; }, "rounds.1"], [(d) => { d.windowMs = 300; }, ""],
  ];
  for (const [change, path] of cases) assert.ok(issues(change).includes(path), path);
  for (const key of ["max", "start", "tauMs", "backMs", "flames", "tray", "easy", "calm", "rounds", "boiled", "solved", "foam"]) assert.ok(issues((d, r) => { if (key === "rounds") r.length = 0; else delete d[key]; }).includes(key), key);
});

// Schattenbilder an der Wand (FA-E-79) ohne Browser: Ablauf der Blenden, Plätze, Prüfung der Daten, Druck und Halten.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Shadow } from "@engine/core/epilogs/epilog.ts";
import type { Epilog } from "@engine/core/schema/index.ts";
import { epilogLook, type EpilogLook } from "../../../world/epilogSchema.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import { createDismissed } from "../../../input/dismissed.ts";
import { sequenceHold } from "../../../input/sequence.ts";
import { flowsOf } from "../scenes/flow.ts";
import { checkEpilogs } from "./check.ts";
import { createDesk, type Shot } from "../desk.ts";
import { createRide } from "./index.ts";
import { createBlend, OWN, TIMES } from "./blend.ts";
import { sizeOf } from "./draw.ts";
import { placesOf } from "./layout.ts";

const DT = 1 / 60;
const row = (as: Shadow["as"], ...own: boolean[]): Shadow[] => own.map((o, i) => ({ figure: `f${i}`, as, own: o }));
function film() {
  const log: string[] = [], blend = createBlend((slot, { figures }) => log.push(`${slot} ${figures[0]?.as}`));
  /** Spielt `sec` Sekunden und liefert den größten Sprung eines Werts zwischen zwei Bildern */
  const run = (sec: number, want: readonly Shadow[] | undefined) => {
    let jump = 0, before = [blend.light, blend.blend, blend.own];
    for (let t = 0; t < sec; t += DT) {
      const count = log.length;
      blend.update(DT, want && { figures: want });
      const now = [blend.light, blend.blend, blend.own];
      if (log.length === count) jump = Math.max(jump, ...now.map((v, i) => Math.abs(v - before[i]!)));
      before = now;
    }
    return jump;
  };
  return { log, blend, run };
}

test("FA-E-79: Das Licht geht weich an und aus, nichts springt, gezeichnet wird je Bild nur einmal", () => {
  const { log, blend, run } = film(), first = row("filled", false, false);
  assert.ok(run(2, first) <= DT / TIMES.own + 1e-9);
  assert.deepEqual([blend.light, blend.blend, log], [1, 1, ["now filled"]]);
  run(0.3, undefined);
  assert.ok(blend.light > 0.5 && blend.light < 1);
  run(2, undefined);
  assert.deepEqual([blend.light, log.length], [0, 1]);
});

test("FA-E-79: Von Bild zu Bild wird überblendet. Wer schnell weiterschaltet, wartet die laufende Blende ab", () => {
  const { log, blend, run } = film();
  run(2, row("filled", false));
  run(TIMES.blend / 2, row("outline", false));
  assert.deepEqual(log, ["now filled", "before filled", "now outline"]);
  run(0.1, row("golden", false));
  assert.equal(log.length, 3);
  run(2, row("golden", false));
  assert.deepEqual([blend.blend, log.slice(3)], [1, ["before outline", "now golden"]]);
});

test("FA-E-79: Goldene Figuren zeigen ihre eigene Farbe nur kurz, ohne own nie", () => {
  const { log, blend, run } = film(), gold = row("golden", true, false);
  run(OWN[0] - 0.1, gold);
  assert.equal(blend.own, 0);
  run(1.2, gold);
  assert.equal(blend.own, 1);
  run(2, gold);
  assert.deepEqual([blend.own, log], [0, ["now golden", "own golden"]]);
  const plain = film();
  plain.run(1.9, row("golden", false));
  assert.equal(plain.blend.own, 0);
});

test("FA-E-79: Die eigene Farbe klingt aus, bevor das nächste Bild kommt", () => {
  const { log, blend, run } = film();
  run(2, row("golden", true));
  run(TIMES.own / 2, row("filled", false));
  assert.deepEqual([log.includes("now filled"), blend.own > 0], [false, true]);
  run(1, row("filled", false));
  assert.deepEqual([log.includes("now filled"), blend.own], [true, 0]);
});

test("FA-E-79: Figuren stehen in gleichem Abstand im Bild, die Zeichnung bleibt in Grenzen", () => {
  const at = placesOf(4), gaps = at.slice(1).map((x, i) => Math.round((x - at[i]!) * 1000));
  assert.equal(new Set(gaps).size, 1);
  assert.ok(at[0]! > 0.1 && at[3]! < 0.9 && Math.abs(at[0]! + at[3]! - 1) < 1e-9);
  assert.deepEqual([sizeOf({ size: [4, 2] }), sizeOf({ size: [10, 2] })], [{ width: 1680, height: 840 }, { width: 2048, height: 410 }]);
});

const def: Epilog = { schemaVersion: 1, id: "probe", pictures: { a: { figures: [{ figure: "anna", shades: [{ as: "filled" }] }, { figure: "bert", shades: [{ as: "outline" }] }] } }, steps: [{ picture: "a", text: "Text" }], after: [] };
const person = { shape: "mensch", height: 1.2, color: "#336699" };
const LOOK: EpilogLook = epilogLook.parse({ position: [0, 2, 0], size: [3, 2], camera: "wand", shapes: { mensch: [[0, 0], [0.2, 0.5], [0, 1]] }, figures: { anna: person, bert: person } });
const found = (change: Partial<EpilogLook>, name = "probe") => {
  const room = { id: "raum", cameras: { wand: {} }, epilogs: { [name]: { ...LOOK, ...change } } };
  return checkEpilogs({ room, origins: new Map() } as unknown as ComposedRoom, { epilogs: new Map([["probe", { def, file: "" }]]) }).map((i) => `${i.code} ${i.path}`);
};

test("FA-E-79: room3d.epilog-look nennt jede Stelle, an der Wand und Epilog nicht zusammenpassen", () => {
  const at = (path: string) => [`room3d.epilog-look epilogs.${path}`];
  assert.deepEqual(found({}), []);
  assert.deepEqual(found({}, "fremd"), at("fremd"));
  assert.deepEqual(found({ camera: "fehlt" }), at("probe.camera"));
  assert.deepEqual(found({ figures: { anna: person } }), at("probe.figures"));
  assert.deepEqual(found({ figures: { ...LOOK.figures, cleo: person } }), at("probe.figures.cleo"));
  assert.deepEqual(found({ figures: { ...LOOK.figures, bert: { ...person, shape: "fehlt" } } }), at("probe.figures.bert.shape"));
  assert.deepEqual(found({ figures: { ...LOOK.figures, bert: { ...person, height: 2 } } }), at("probe.figures.bert.height"));
});

test("FA-E-79: Kurz gedrückt geht es ein Bild weiter, gehalten ans Ende. Ein Druck vor dem Bild schaltet es nicht weiter", () => {
  const sent: unknown[] = [], state = { ended: false, cutscenes: [], room: "raum", epilog: undefined as object | undefined };
  const host = { held: false, runtime: { state, dispatch: (c: unknown) => sent.push(c) } };
  const hold = sequenceHold({ host, stage: { worlds: new Map() } } as unknown as Parameters<typeof sequenceHold>[0], createDismissed());
  hold.press?.();
  assert.equal(hold.owns(), false);
  state.epilog = { epilog: "probe", step: 0 };
  assert.deepEqual([hold.owns(), hold.now(), hold.tap?.()], [true, "probe", false]);
  hold.press?.(); hold.tap?.();
  assert.deepEqual(sent, [{ type: "skip", line: true }]);
  hold.press?.(); state.epilog = { epilog: "probe", step: 1 }; hold.tap?.();
  assert.equal(sent.length, 1);
  hold.press?.(); hold.skip();
  assert.deepEqual(sent.at(-1), { type: "skip" });
});

test("FA-E-79: In einer Szene weiß niemand, wie lange die Bilder stehen. Danach laufen ihre Folgen, dann der Rest", () => {
  const steps = [{ type: "startEpilog", epilog: "probe" }, { type: "setFlag", flag: "rest" }], after = [{ type: "setFlag", flag: "danach" }];
  const content = { rooms: new Map(), characters: new Map(), dialogs: new Map(), epilogs: new Map([["probe", { def: { ...def, after } }]]), cutscenes: new Map([["s", { steps }]]) } as unknown as ContentIndex;
  assert.deepEqual(flowsOf(content, "cutscene", "s").map((f) => [f.open, f.events.map((e) => e.name)]), [[true, ["danach", "rest"]]]);
});

/** Pult mit Folgekamera bei x = 0. `run` lässt Bilder vergehen und liefert Ort und größtes Tempo der Kamera (m/s). */
function camera() {
  const at = (x: number): Shot => ({ position: new Vector3(x, 0, 0), target: new Vector3(x, 0, -1), fov: 30 }), desk = createDesk(() => at(0)), ride = createRide(desk);
  let x = 0;
  const run = (sec: number) => {
    let fastest = 0;
    for (let t = 0; t < sec; t += DT) { const now = desk.update(DT).position.x; fastest = Math.max(fastest, Math.abs(now - x) / DT); x = now; }
    return { x: Math.round(x * 100) / 100, fastest };
  };
  run(DT);
  return { at, desk, ride, run };
}

test("FA-E-79: Startet ein Epilog den nächsten an einer anderen Wand, fährt die Kamera ruhig weiter und am Ende zurück", () => {
  const { at, desk, ride, run } = camera();
  ride.begin("eins", at(4));
  const first = run(6);
  ride.begin("eins", at(4));
  assert.deepEqual([first.x, run(1)], [4, { x: 4, fastest: 0 }]);
  ride.begin("zwei", at(-2));
  const second = run(6);
  assert.equal(second.x, -2);
  assert.ok(second.fastest > 0.5 && second.fastest < 3, `${second.fastest} m/s`);
  ride.end();
  const home = run(6);
  assert.deepEqual([home.x, home.fastest < 3, desk.owner], [0, true, undefined]);
});

test("FA-E-79: Kommt der nächste Epilog, während die Kamera noch fährt, schneidet sie. Aus einem Gespräch geht es am Ende auch per Schnitt zurück", () => {
  const { at, desk, ride, run } = camera();
  ride.begin("eins", at(4));
  assert.ok(run(1).x < 4);
  ride.begin("zwei", at(-2));
  assert.equal(run(DT).x, -2);
  ride.end();
  run(6);
  desk.claim("dialog", 10).cut(at(1));
  run(DT);
  ride.begin("eins", at(4));
  assert.equal(run(DT).x, 4);
  ride.begin("zwei", at(-2));
  run(6);
  ride.end();
  assert.equal(run(DT).x, 1);
});

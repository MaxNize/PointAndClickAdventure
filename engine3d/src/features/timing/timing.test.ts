// Bild der Zeitspiele (FA-E-63, FA-E-64) ohne Browser: die Daten des Lehrsaals, gespielt mit den Regeln des Kerns.
import assert from "node:assert/strict";
import test from "node:test";
import { createCallJudge } from "@engine/core/timing/call.ts";
import { planBeats } from "@engine/core/timing/beat.ts";
import { LEVEL as POT_LEVEL } from "../../../assets-src/kessel-dreibein/pot.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { createRoomDrives, type PhaseHit } from "../../world/drives.ts";
import { loadGame } from "../../world/loadGame.ts";
import { afterOf, lagOf } from "../../world/timingStamp.ts";
import { poseOf } from "../director/scenes/glide.ts";
import { approach } from "./camera.ts";
import { calmApproach, checkApproach } from "./check.ts";
import { startOf } from "./looks/kettle/foam.ts";
import { LEVEL } from "./looks/kettle/level.ts";
import { createStir } from "./looks/kettle/stir.ts";
import { createPassage } from "./passage.ts";
import { fakeSource, openBeat } from "./testTiming.ts";
import { actNow } from "./view.ts";

const { worlds, content } = loadGame(GAMES.kapitel1!), room = worlds.get("lehrsaal")!, def = content.rooms.get("lehrsaal")!.def;
const beatView = room.timings["r03-ruehren"]!, callView = room.timings["r03-rufen"]!;
/** Muster der Runden, wie sie heute im Raum klingen (`at` in sounds.json) */
const SLOTS = ["-xx-", "-x--", "-x-xx"], EASY = 0.7;
const atsOf = (slots: string) => [...slots].flatMap((c, n) => (c === "x" ? [n / slots.length] : []));

test("FA-E-63: Blase oben, Schlag und Wertung liegen höchstens 50 ms auseinander, langsam höchstens 75 ms", () => {
  beatView.rounds!.forEach(({ phase, bubbles }, i) => {
    const slots = SLOTS[i]!, ats = atsOf(slots);
    assert.deepEqual(room.sounds[`kessel-takt-${i + 1}`]!.at, ats);
    assert.equal(bubbles.length, ats.length);
    for (const [pace, most] of [[1, 50], [EASY, 75]] as const) {
      const turnMs = (slots.length * 1000) / pace;
      ats.forEach((at, n) => {
        const [name, m] = Object.entries(room.motions).find(([, x]) => x.node === bubbles[n])!, keys = beatView.keys![name]!;
        assert.ok(m.type === "cycle" && m.phase === phase);
        const top = keys.reduce((a, b) => (b[1] > a[1] ? b : a)), gone = keys[keys.indexOf(top) + 1]!;
        assert.ok(Math.abs(top[0] - at) * turnMs < 1, "oben auf dem Schlag");
        assert.ok((gone[0] - at) * turnMs <= most, `${((gone[0] - at) * turnMs).toFixed(0)} ms`);
      });
    }
  });
});

test("FA-E-63: Die Kurven des Spiels gelten nur, solange es die Phase führt, davor und danach steigt die Blase wie bisher", () => {
  const drives = createRoomDrives(room, def), y = () => drives.offsets.get("pivot:kesselblase-1-1")!.y;
  drives.sync({ flags: new Set(), inventory: new Map() }, { snap: true });
  let turns = 0.155;
  const own = (drives.update(0.155 * 4), y());
  assert.ok(Math.abs(own - 0.006) < 1e-6, "heute oben bei 0,155");
  drives.steer("klang-kessel", () => ({ turns, epoch: 0 }), beatView.keys); drives.update(0);
  assert.ok(y() < -0.01, `noch unterwegs: ${y()}`);
  turns = 0.25; drives.update(0.1);
  assert.ok(Math.abs(y() - 0.006) < 1e-6, "oben auf dem Schlag");
  drives.steer("klang-kessel"); drives.update(0);
  assert.ok(Math.abs(y() + 0.012) < 1e-6, "danach wieder die eigene Kurve");
});

test("FA-E-63: Die Runde beginnt auf einem vollen Durchgang, der Sprung dorthin schlägt nicht, zurück läuft nichts", () => {
  const hits: PhaseHit[] = [], drives = createRoomDrives(room, def, (h) => hits.push(h)), src = fakeSource(), slots = { slotMs: 1000, slots: SLOTS[0]!, listen: 1, times: 2 };
  const flags = new Set(["zeit.s1w2", "k1.w2.freunde", "k1.r03.begonnen", "k1.r03.dominae-haelt"]);
  let clock = 0;
  drives.sync({ flags, inventory: new Map() }, { snap: true });
  const beats = () => hits.filter((h) => "sounds.kessel-takt-1" === h.key).length;
  drives.update(0.4);
  drives.steer("klang-kessel", createPassage({ clock: () => clock, turnMs: 4000, from: drives.phase("klang-kessel").turns, now: () => src.open }), beatView.keys);
  let last = drives.phase("klang-kessel").turns;
  const go = (ms: number) => { clock += ms; if (src.open?.phase === "play") src.open = openBeat(slots, { ...src.open, at: src.open.at + ms }); drives.update(ms / 1000); const { turns } = drives.phase("klang-kessel"); assert.ok(turns >= last); last = turns; };
  go(300);
  assert.ok(last < 0.25 && beats() === 0);
  src.open = openBeat(slots, { run: 1 }); go(0);
  assert.deepEqual([last, beats()], [1, 0], "über zwei Schläge hinweg gesprungen, keiner klingt");
  const { beats: plan } = planBeats(slots, 1);
  for (const { at } of plan) { while (src.open.at < at - 20) go(20); const n = beats(); go(20); go(1); assert.equal(beats(), n + 1, `Schlag bei ${at} ms`); }
  src.open = { ...src.open, phase: "solved" };
  for (let i = 0; i < 400; i++) go(33);
  assert.equal(last, 4, "bringt den Durchgang zu Ende und schweigt dann");
  assert.equal(beats(), plan.length);
  src.open = openBeat(slots, { run: 2 }); go(0); go(500);
  assert.ok(Math.abs(last - 4.125) < 1e-9, "die nächste Runde beginnt ohne Leerlauf");
});

test("FA-E-64: Der Löffel zeigt den Fehler genau dann, wenn die Frist beginnt, vorher rührt er richtig", () => {
  const pace = (2 * Math.PI) / callView.stir!.turnSec, rules = { deadlineMs: 4000, stayMs: 1000, againMs: 3000 };
  const cases = [["zu-schnell", 150, (s) => s.speed > pace * 1.4], ["verkehrt", 400, (s) => s.speed < 0], ["falscher-loeffel", 900, (s) => s.other < 0.9]] as [string, number, (s: ReturnType<typeof createStir>) => boolean][];
  assert.deepEqual(Object.keys(callView.acts!), cases.map(([act]) => act));
  for (const frame of [8, 33, 50]) for (const [act, showMs, seen] of cases) {
    const stir = createStir(callView.stir!), judge = createCallJudge({ call: "a", leadMs: 3000, showMs }, rules);
    let at = 0, first: number | undefined;
    while (first === undefined && at < 7000) {
      at += frame;
      stir.update(frame / 1000, actNow(callView, { timing: "r", kind: "call", round: 0, phase: "play", run: 1, at, faults: 0, easy: false, call: { act, wrong: judge.wrong(at), shownAt: judge.shownAt } }));
      if (seen(stir)) first = at;
    }
    assert.ok(Math.abs(first! - judge.shownAt) <= frame + 40, `${act} bei ${frame} ms: zu sehen nach ${first} statt ${judge.shownAt} ms`);
  }
});

test("FA-E-64: In den Listen steht der Löffel still, nach dem richtigen Ruf rührt er richtig weiter", () => {
  const open = { timing: "r", kind: "call", round: 0, run: 1, at: 0, faults: 0, easy: false, call: { act: "verkehrt", wrong: true, shownAt: 0 } } as const;
  assert.deepEqual((["before", "play", "solved", "boiled"] as const).map((phase) => actNow(callView, { ...open, phase })?.turnSec), [undefined, -1.6, 1.6, undefined]);
  assert.equal(actNow(beatView, { ...open, phase: "play" }), undefined);
});

test("FA-E-63: Die Fahrt an den Kessel bleibt ruhig, bei „Bewegung verringern“ ist sie ein Schnitt", () => {
  for (const view of [beatView, callView]) {
    const way = approach(room.cameras, view), { fov } = room.cameras[view.view]!;
    assert.ok(calmApproach(room.cameras, view));
    assert.ok(Math.abs(poseOf(way(view.sec)).fov - fov) < 1e-6);
    assert.ok(Math.abs(poseOf(approach(room.cameras, view, true)(0)).fov - fov) < 1e-6);
  }
});

test("FA-E-63: Eine ruckartige Fahrt fällt in jedem Raum mit Zeitspielen auf, ein Schnitt nicht (room3d.timing-jerky)", () => {
  const found = (change: object) => checkApproach({ room: { ...room, id: "stube", timings: { klopfen: { ...beatView, ...change } } }, origins: new Map() } as never);
  for (const fine of [{}, { sec: 0 }, { sec: 0.5, wide: room.cameras[beatView.view]!.fov }, { view: "gibt-es-nicht" }]) assert.deepEqual(found(fine), []);
  const [issue, ...more] = found({ sec: 0.5 }), least = Number(/Mindestens ([\d.]+) s/.exec(issue!.message)![1]);
  assert.deepEqual([issue!.code, issue!.file, issue!.path, more], ["room3d.timing-jerky", "world3d/stube/szenen.json", "timings.klopfen.sec", []]);
  assert.ok(least > 0.5 && least <= beatView.sec, `${least} s`);
  assert.deepEqual(found({ sec: least }), []);
});

test("FA-E-63: Der Schaumkranz lässt bei ein und zwei Fehlern jede Blase frei", () => {
  for (let r = 0; r <= 0.2; r += 0.01) assert.ok(startOf(r, 1.05) >= 2, `${r.toFixed(2)} m`);
  assert.equal(LEVEL, POT_LEVEL);
  assert.ok(startOf(0.29, 1.02) < 1);
  assert.ok(startOf(0.35, 0.9) > startOf(0.35, 1.03));
});

test("FA-E-63: Aus der Zeit eines Klicks wird `after`, begrenzt und um die Verzögerung des Bildes früher", () => {
  assert.deepEqual([lagOf(room, "r03-ruehren"), lagOf(room, "gibt-es-nicht")], [50, 0]);
  assert.deepEqual([afterOf(1020, 1000, 50), afterOf(1020, 1000, 0), afterOf(9000, 1000, 50), afterOf(0, 1000, 50)], [-30, 20, 250, -150]);
});

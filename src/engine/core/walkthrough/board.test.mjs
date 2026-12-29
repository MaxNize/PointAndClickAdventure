// Lösungsweg mit einem Brett (FA-E-68): Der Abspieler legt und bestätigt wie der Spieler. Anders als ein Buch schließt er das Brett
// nie selbst, sonst bliebe unbemerkt, dass ein Weg es offen lässt.
import test from "node:test";
import assert from "node:assert/strict";
import { playWalkthrough } from "../../../../tools/content/demoPlay.mjs";
import { board, FILE, FILES, OPEN, plan, set, start } from "../board/testBoard.mjs";
import { recordWalkthrough } from "./recorder.ts";
import { DEFAULTS, settle } from "./settle.ts";

const CHEST = { do: "interact", target: "hotspot-kiste", verb: "open" }, CONFIRM = { do: "confirmBoard" }, CLOSE = { do: "closeBoard" };
const lay = (piece, place) => ({ do: "place", piece, place });
const LAY = [lay("z1", "p1"), lay("z2", "p2"), lay("z3", "p3")];
const SPOKEN = { wrong: [{ type: "say", text: "So nicht." }], solved: [{ type: "say", text: "Genau so." }] };

/** Die Kiste öffnet das Brett, danach endet das Spiel. Auf einer Karte ist nur Figur d nicht gerettet. */
function play(def, ...steps) {
  const files = structuredClone(FILES);
  files[FILE] = def;
  files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.open = [...["a", "b", "c"].map((f) => set(`gerettet.${f}`)), OPEN, { type: "endGame" }];
  return playWalkthrough(files, { schemaVersion: 1, steps });
}

test("FA-E-68: Lösungsweg öffnet das Brett, legt dreimal, bestätigt und läuft bis zum Ende", () => {
  const r = play(board(SPOKEN), CHEST, ...LAY, CONFIRM);
  assert.equal(r.failure, undefined, r.failure?.message);
  assert.deepEqual([r.ended, r.errors, r.state.flags.includes("board.ablage.solved")], [true, [], true]);
});

test("FA-E-68: Lösungsweg mit Fehler, Drehen und Weglegen. Nach „falsch“ wartet er, bis der Satz zu Ende ist", () => {
  const turned = board({ ...SPOKEN, turns: 4 }), turn = (by) => ({ do: "turnPiece", piece: "z1", by });
  const r = play(turned, CHEST, ...LAY, turn(1), CONFIRM, turn(-1), CONFIRM);
  assert.deepEqual([r.failure, r.ended, r.state.flags.includes("board.ablage.wrong.1")], [undefined, true, true]);
  const left = play(turned, CHEST, lay("z1", "p1"), lay("z1", null), lay("z2", "p2"), CLOSE);
  assert.deepEqual([left.failure, left.ended, left.state.flags.filter((f) => f.startsWith("board."))], [undefined, true, ["board.ablage.at.z2.p2"]]);
});

test("FA-E-68: Lösungsweg über die Grenze: Sie schließt das Brett, ihr Flag steht im Stand", () => {
  const wrong = [lay("z2", "p1"), lay("z1", "p2"), lay("z3", "p3"), CONFIRM];
  const r = play(board({ limit: { count: 1, effects: [] } }), CHEST, ...wrong);
  assert.deepEqual([r.failure, r.ended, r.errors, r.state.flags.includes("board.ablage.limit")], [undefined, true, [], true]);
});

test("FA-E-74: Lösungsweg über die Karte: ein unpassender Helfer ist ein gültiger Schritt, danach Hilfe und Umwege", () => {
  const spoken = plan({ empty: { s1: [set("umweg.s1")], s2: [], s3: [{ type: "say", text: "Dann außen herum." }, set("umweg.s3")] } });
  const r = play(spoken, CHEST, lay("b", "s1"), lay("b", "s2"), CONFIRM);
  assert.deepEqual([r.failure, r.ended, r.errors], [undefined, true, []]);
  assert.deepEqual(r.state.flags.filter((f) => /^(kurz|umweg|board)/.test(f)).toSorted(), ["board.ablage.at.b.s2", "board.ablage.solved", "kurz.s2", "umweg.s1", "umweg.s3"]);
  assert.equal(play(spoken, CHEST, lay("d", "s3")).failure.step, 1, "Wer nicht gerettet ist, steht nicht zur Wahl");
  assert.deepEqual([play(spoken, CHEST, CONFIRM).failure, play(spoken, CHEST, CONFIRM).ended], [undefined, true], "Ganz leer");
});

test("FA-E-68: ein Lösungsweg, der das Brett offen lässt, scheitert am nächsten Schritt mit command.busy", () => {
  const { failure, ended } = play(board(), CHEST, ...LAY, CHEST);
  assert.deepEqual([failure.code, failure.step, ended], ["walkthrough.step-invalid", 4, false]);
  assert.match(failure.message, /command\.busy/);
});

test("FA-E-68: der Rekorder zeichnet die Schritte am Brett auf, und das Abspielen endet im selben Zustand", () => {
  const def = board({ ...SPOKEN, turns: 4 }), g = start(def), recorder = recordWalkthrough(g.rt);
  const steps = [CHEST, ...LAY, { do: "turnPiece", piece: "z2", by: 1 }, CONFIRM, { do: "turnPiece", piece: "z2", by: -1 }, lay("z3", null), CLOSE];
  for (const { do: type, ...fields } of steps) {
    assert.equal(g.send(type, fields), true, type);
    assert.equal(settle(g.rt, DEFAULTS), true, type);
  }
  const { walkthrough, untracked, atRest, state } = recorder.recording();
  assert.deepEqual([walkthrough.steps, untracked, atRest], [steps, [], true]);
  const boardFlags = (flags) => flags.filter((f) => f.startsWith("board."));
  const again = play(def, ...walkthrough.steps);
  assert.deepEqual([again.failure, boardFlags(again.state.flags)], [undefined, boardFlags(state.flags)]);
});

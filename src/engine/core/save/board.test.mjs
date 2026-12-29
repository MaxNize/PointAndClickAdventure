// Spielstand und Brett (FA-E-68): Gespeichert ist nur, was liegt. Ein offenes Brett steht dem Sichern im Weg.
import test from "node:test";
import assert from "node:assert/strict";
import { board, FILE, FILES, OPEN, set, start } from "../board/testBoard.mjs";
import { laidOf } from "../state/boards.ts";
import { validateContent } from "../content/validate.ts";
import { atRest } from "./saveState.ts";
import { memorySaveStore } from "./saveStore.ts";

test("FA-E-68: halb gelegt, weglegen, sichern, neue Laufzeit, laden, weiterlegen, lösen. Bei offenem Brett save.busy", () => {
  const store = memorySaveStore(), def = board({ turns: 4, limit: { count: 3, effects: [] } }), g = start(def, { store });
  g.rt.runEffects([OPEN]);
  g.lay("z2", "z1", "z3");
  g.confirm();
  g.send("turnPiece", { piece: "z1", by: 1 });
  assert.equal(g.send("save"), "save.busy");
  g.send("closeBoard");
  assert.equal(g.send("save"), true);
  const h = start(def, { store });
  assert.equal(h.send("load"), true);
  assert.deepEqual([h.laid(), h.wrong(), h.open()], [{ z1: "p2 1", z2: "p1", z3: "p3" }, 1, undefined]);
  h.rt.runEffects([OPEN]);
  h.lay("z1");
  h.send("turnPiece", { piece: "z1", by: -1 });
  assert.deepEqual([h.confirm(), h.count("richtig")], [true, 1]);
});

test("FA-E-68: Stand mit fremdem Stück, fremdem Platz und doppelten Plätzen: Jedes Stück liegt höchstens einmal, Legen räumt auf", () => {
  const g = start(board()), flags = ["at.z1.p3", "at.z1.p2", "at.z2.p2", "at.x.p1", "at.z3.weg", "turn.z3.5"].map((f) => `board.ablage.${f}`);
  assert.deepEqual(laidOf(board(), new Set(flags)), { z1: { place: "p2", turn: 0 }, z2: { turn: 0 }, z3: { turn: 0 } });
  for (const f of flags) g.rt.setFlag(f);
  g.rt.runEffects([OPEN]);
  g.send("place", { piece: "z3", place: "p1" });
  assert.deepEqual([...g.rt.state.flags].filter((f) => f.startsWith("board.")).sort(), ["board.ablage.at.z1.p2", "board.ablage.at.z3.p1"]);
});

test("FA-E-68: Ruhe gilt nur ohne offenes Brett, und Flags des Bretts setzt der Inhalt nie selbst", () => {
  const still = { cutscenes: [], player: { path: [] } };
  assert.deepEqual([atRest(false, still), atRest(false, { ...still, board: { board: "ablage", running: false } })], [true, false]);
  const files = { ...structuredClone(FILES), [FILE]: board({ solved: [set("board.ablage.solved")] }) };
  assert.ok(validateContent(files).errors.some((e) => e.code === "content.flag-reserved" && e.file === FILE));
});

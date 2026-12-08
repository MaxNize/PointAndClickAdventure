// Tests zu den Haken der Werkzeuge je Laufzeit bzw. Szene (FA-DEV-17): einmal je Schlüssel, Aufräumen vor dem
// nächsten, Reihenfolge der Werkzeuge, werfende Haken melden `testraum.tool-failed` und halten die anderen nicht auf.
import test from "node:test";
import assert from "node:assert/strict";
import { createToolHooks } from "./toolHooks.ts";

const tool = (id, extra = {}) => ({ id, title: id, order: 0, ...extra });

test("FA-DEV-17: onRuntime läuft einmal je Laufzeit, nicht je Render und nicht doppelt in StrictMode", () => {
  const log = [];
  let ctx = { runtime: "r1" };
  let tools = [
    tool("a", { onRuntime: (c) => (log.push(`a:${c.runtime}`), () => log.push(`a-weg:${c.runtime}`)) }),
    tool("ohne"),
    tool("b", { onRuntime: (c) => void log.push(`b:${c.runtime}`), onScene: () => void log.push("b:szene") }),
  ];
  const attach = createToolHooks("onRuntime", () => tools, () => ctx);
  attach("r1");
  // Jeder Render und StrictMode wiederholen den Layout-Effekt mit derselben Laufzeit.
  attach("r1");
  attach("r1");
  assert.deepEqual(log, ["a:r1", "b:r1"]);
  ctx = { runtime: "r2" };
  attach("r2");
  assert.deepEqual(log, ["a:r1", "b:r1", "a-weg:r1", "a:r2", "b:r2"], "Aufräumen vor dem Haken der nächsten Laufzeit");
  // Fast Refresh: neuer Code eines Hakens läuft nicht sofort, sondern ab der nächsten Laufzeit.
  log.length = 0;
  tools = [tool("a", { onRuntime: (c) => void log.push(`a2:${c.runtime}`) })];
  attach("r2");
  assert.deepEqual(log, []);
  ctx = { runtime: "r3" };
  attach("r3");
  assert.deepEqual(log, ["a-weg:r2", "a2:r3"]);
});

test("FA-DEV-17: onScene je Szene, ohne Szene nur aufräumen", () => {
  const log = [];
  const sceneA = {};
  const sceneB = {};
  const tools = [tool("s", { onScene: (c) => (log.push(`an:${c.name}`), () => log.push(`ab:${c.name}`)) })];
  let ctx = { name: "A" };
  const attach = createToolHooks("onScene", () => tools, () => ctx);
  attach(undefined);
  attach(sceneA);
  ctx = { name: "B" };
  attach(sceneB);
  attach(undefined);
  attach(undefined);
  assert.deepEqual(log, ["an:A", "ab:A", "an:B", "ab:B"]);
});

test("FA-DEV-17: werfender Haken oder werfendes Aufräumen meldet testraum.tool-failed und hält die anderen nicht auf", () => {
  const log = [];
  const reports = [];
  const ctx = { report: (e) => reports.push(e) };
  const tools = [
    tool("kaputt", { onRuntime: () => { throw new Error("boom"); } }),
    tool("aufraeumen", { onRuntime: () => () => { throw new Error("weg"); } }),
    tool("heil", { onRuntime: () => (log.push("heil"), () => log.push("heil-weg")) }),
  ];
  const attach = createToolHooks("onRuntime", () => tools, () => ctx);
  attach("r1");
  attach("r2");
  assert.deepEqual(log, ["heil", "heil-weg", "heil"]);
  assert.deepEqual(reports.map((e) => e.code), ["testraum.tool-failed", "testraum.tool-failed", "testraum.tool-failed"]);
  assert.deepEqual(reports.map((e) => e.message), ["kaputt: boom", "aufraeumen: weg", "kaputt: boom"]);
});

// Marken und Zurufe beim Brauen (FA-E-66): Danach richtet sich der Klang.
import assert from "node:assert/strict";
import test from "node:test";
import { timingMarks } from "../../world/timingChecks.ts";
import { createTimingCalls, timingCalls } from "./calls.ts";
import { kitchen, TIMINGS } from "./testKitchen.ts";
import { fakeSource, openHeat } from "./testTiming.ts";

test("FA-E-66: Das Holz klingt sofort, eine Zutat erst, wenn sie den Sud trifft, und die Flamme nur, wenn jemand sie stellt", () => {
  const src = fakeSource(), said: string[] = [], known = timingCalls({ timings: TIMINGS });
  let clock = 0;
  const calls = createTimingCalls(src, (name) => said.push(name), () => clock), wait = (ms: number) => { clock += ms; calls.update(); return said.splice(0); };
  src.judge({ timing: "suppe", round: 0, verdict: "hit", item: "linsen" });
  assert.deepEqual([wait(0), wait(490), wait(20), wait(1000)], [["suppe-hit"], [], ["suppe-drop-linsen"], []]);
  src.judge({ timing: "suppe", round: 0, verdict: "miss", item: "linsen" });
  assert.deepEqual([wait(100), wait(500)], [[], ["suppe-miss"]]);
  src.judge({ timing: "suppe", round: 0, verdict: "boiled", item: "linsen" });
  assert.deepEqual(wait(0), ["suppe-boiled"]);
  const fire = (flame: number, run = 1, phase: "play" | "boiled" = "play") => { src.open = openHeat({ flame }, { run, phase }); return wait(16); };
  assert.deepEqual([fire(1), fire(2), fire(2), fire(0)], [[], ["suppe-flame-up"], [], ["suppe-flame-down"]]);
  assert.deepEqual([fire(2, 1, "boiled"), fire(1, 2), fire(2, 3)], [[], [], []], "nach dem Überkochen steht sie von selbst wieder klein, auch ohne Liste dazwischen");
  for (const name of ["suppe-hit", "suppe-miss", "suppe-boiled", "suppe-drop-linsen", "suppe-flame-up", "suppe-flame-down"]) assert.ok(known.includes(name), name);
  assert.ok(!known.includes("takt-flame-up"));
});

test("FA-E-66: Zu heißer Sud perlt, dann wallt er, und beide Marken kennt die Prüfung", () => {
  const k = kitchen(), known = timingMarks({ timings: TIMINGS }), at = (heat: number, phase: "play" | "boiled" = "play") => { k.src.open = openHeat({ heat }, { phase }); k.step(); for (const m of k.marks()) assert.ok(known.includes(m), m); return k.marks().filter((m) => !m.endsWith(phase)); };
  assert.deepEqual([at(0.1), at(0.35), at(0.55), at(0.9), at(1, "boiled")], [[], [], ["szene.suppe.perlt"], ["szene.suppe.wallt"], []]);
});

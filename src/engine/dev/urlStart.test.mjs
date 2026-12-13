// Tests für den DEV-Start über URL-Parameter: Lesen von `?cutscene=<id>&step=<n>` (FA-DEV-14) und
// `?dialog=<id>&node=<knoten>` (FA-DEV-13), Start einmal je Laufzeit. Den Start im Browser prüfen
// e2e/zwischensequenz-ab-schritt.spec.ts und e2e/dialog-start.spec.ts.
import test from "node:test";
import assert from "node:assert/strict";
import { parseUrlStart, startFromUrl, urlStartErrors } from "./urlStart.ts";

test("FA-DEV-14: ?cutscene=<id>&step=<n> ergibt Sequenz und Schritt, ohne step Schritt 0", () => {
  assert.deepEqual(parseUrlStart("?cutscene=test-sequenz&step=2"), { starts: [{ kind: "cutscene", cutscene: "test-sequenz", step: 2 }], errors: [] });
  assert.deepEqual(parseUrlStart("?cutscene=test-sequenz").starts, [{ kind: "cutscene", cutscene: "test-sequenz", step: 0 }]);
  assert.deepEqual(parseUrlStart("?state=x&step=2"), { starts: [], errors: [] }, "step allein startet nichts");
});

test("FA-DEV-14: step ohne ganze Zahl ab 0 meldet cutscene.step-invalid", () => {
  for (const step of ["-1", "1.5", "zwei", "2a"]) {
    const { starts, errors } = parseUrlStart(`?cutscene=test-sequenz&step=${step}`);
    assert.deepEqual(starts, [], step);
    assert.deepEqual(errors.map((e) => e.code), ["cutscene.step-invalid"], step);
  }
});

test("FA-DEV-14: startFromUrl startet einmal je Laufzeit und gibt Fehler mit Code an das Overlay", () => {
  const calls = [];
  const emitted = [];
  const fake = (result) => ({
    startCutsceneAt: (cutscene, step) => (calls.push([cutscene, step]), result),
    startDialogAt: (dialog, node) => (calls.push([dialog, node]), result),
    events: { emit: (type, e) => emitted.push([type, e.code]) },
  });
  const ok = fake({ ok: true });
  startFromUrl(ok, "?cutscene=a&step=1");
  startFromUrl(ok, "?cutscene=a&step=1");
  assert.deepEqual(calls, [["a", 1]], "zweiter Aufruf (StrictMode, Fast Refresh) startet nicht noch einmal");
  assert.deepEqual(urlStartErrors.getSnapshot(), []);

  let notified = 0;
  const off = urlStartErrors.subscribe(() => notified++);
  startFromUrl(fake({ ok: false, error: { code: "content.ref-missing", message: "fehlt" } }), "?cutscene=b");
  startFromUrl(fake({ ok: true }), "?cutscene=c&step=x");
  off();
  assert.equal(notified, 2);
  assert.deepEqual(urlStartErrors.getSnapshot().map((e) => [e.code, e.file]), [
    ["content.ref-missing", "?cutscene=b"],
    ["cutscene.step-invalid", "?cutscene=c&step=x"],
  ]);
  assert.deepEqual(emitted, [["error", "cutscene.step-invalid"]], "Lesefehler auch als Ereignis error, Fehler des Kerns meldet der Kern");
});

test("FA-DEV-13: ?dialog=<id>&node=<knoten> ergibt Dialog und Knoten, ohne node den Startknoten, nach einer Sequenz", () => {
  assert.deepEqual(parseUrlStart("?dialog=figur-b-hallo&node=warten"), { starts: [{ kind: "dialog", dialog: "figur-b-hallo", node: "warten" }], errors: [] });
  assert.deepEqual(parseUrlStart("?dialog=figur-b-hallo").starts, [{ kind: "dialog", dialog: "figur-b-hallo" }]);
  assert.deepEqual(parseUrlStart("?dialog=figur-b-hallo&node=").starts, [{ kind: "dialog", dialog: "figur-b-hallo" }]);
  assert.deepEqual(parseUrlStart("?node=warten").starts, [], "node allein startet nichts");
  assert.deepEqual(parseUrlStart("?dialog=d&cutscene=s").starts.map((s) => s.kind), ["cutscene", "dialog"]);
});

test("FA-DEV-13: startFromUrl startet den Dialog über startDialogAt", () => {
  const calls = [];
  const runtime = { startDialogAt: (dialog, node) => (calls.push([dialog, node]), { ok: true }), events: { emit() {} } };
  startFromUrl(runtime, "?dialog=figur-b-hallo&node=warten");
  assert.deepEqual(calls, [["figur-b-hallo", "warten"]]);
});

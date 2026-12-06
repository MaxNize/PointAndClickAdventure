// Tests für den DEV-Start über URL-Parameter (FA-DEV-14): Lesen von `?cutscene=<id>&step=<n>` und Start einmal je
// Laufzeit. Den Start im Browser prüft e2e/zwischensequenz-ab-schritt.spec.ts.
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

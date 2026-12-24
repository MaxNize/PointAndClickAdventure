import test from "node:test";
import assert from "node:assert/strict";
import { check, coveredIds, doneStories, findUntested, idsInName, testNames, isTestFile } from "./check-traceability.mjs";

const issue = (number, title, extra = {}) => ({ number, title, state: "closed", stateReason: "completed", labels: ["story"], ...extra });
const src = (...names) => names.map((n) => `test("${n}", () => {});`).join("\n");
const rules = (issues, ...sources) => findUntested(issues, sources).map((f) => `${f.rule} ${f.file}`);

test("EP-07: fertige Story mit Test, der die ID im Namen trägt, ist ok", () => {
  assert.deepEqual(rules([issue(1, "FA-E-01 Raum laden @Ivan")], src("FA-E-01: lädt den Raum")), []);
});

test("EP-07: fertige Story ohne Test wird mit ID und Issue-Nummer gemeldet", () => {
  const [f] = findUntested([issue(7, "FA-E-02 Zeichenreihenfolge")], [src("FA-E-01: x")]);
  assert.equal(f.rule, "trace.test_missing");
  assert.equal(f.file, "FA-E-02");
  assert.match(f.message, /^#7 /);
});

test("EP-07: offene und nicht geplante Issues zählen nicht als fertig", () => {
  const open = issue(1, "FA-E-01 A", { state: "open", stateReason: null });
  const skipped = issue(2, "FA-E-02 B", { stateReason: "not_planned" });
  const dup = issue(3, "FA-E-03 C", { stateReason: "duplicate" });
  assert.deepEqual(rules([open, skipped, dup], src("NF-V-01: x")), []);
});

test("EP-07: geschlossen ohne Grund (ältere Issues) zählt als fertig", () => {
  assert.deepEqual(rules([issue(1, "FA-E-01 A", { stateReason: null })], ""), ["trace.test_missing FA-E-01"]);
});

test("EP-07: Prozess-Issues und Issues ohne ID im Titel werden ignoriert", () => {
  const list = [issue(1, "FA-E-77 X", { labels: ["prozess"] }), issue(2, "Ein Fehler"), issue(3, "Artstyle festlegen"), issue(4, "Nach FA-E-01 aufräumen")];
  assert.deepEqual(rules(list, ""), []);
});

test("EP-07: ID muss am Titelanfang stehen und ganz sein (FA-E-011 ist keine ID)", () => {
  assert.deepEqual(doneStories([issue(1, "FA-E-011 X"), issue(2, "NF-W-05 Dateigröße"), issue(3, "EP-07")]).map((s) => s.id), ["NF-W-05", "EP-07"]);
});

test("EP-07: ID nur im Rumpf des Testnamens, in einer anderen ID oder in Kommentar zählt nicht", () => {
  const source = 'test("zeigt FA-E-01 an: x", () => {});\ntest("FA-E-011: y", () => {});\n// test("FA-E-03: z", () => {});\n';
  assert.deepEqual(rules([issue(1, "FA-E-01 A"), issue(2, "FA-E-03 B")], source), ["trace.test_missing FA-E-01", "trace.test_missing FA-E-03"]);
});

test("EP-07: test.skip und test.fixme belegen nichts", () => {
  const source = 'test.skip("FA-E-01: a", () => {});\ntest.fixme("FA-E-02: b", () => {});\ntest.only("FA-E-03: c", () => {});\n';
  assert.deepEqual(testNames(source), []);
});

test("EP-07: erkennt test und it mit allen Anführungszeichen, auch eingerückt und mit Umbruch", () => {
  const source = "test('FA-E-01: a', () => {});\n  it(`FA-E-02: b ${1}`, () => {});\ntest(\n  \"FA-E-03: c\",\n  () => {});\n";
  assert.deepEqual([...coveredIds([source])].sort(), ["FA-E-01", "FA-E-02", "FA-E-03"]);
});

test("EP-07: Playwright-Test mit async-Argument wird erkannt", () => {
  assert.deepEqual(testNames('test("FA-E-14: x", async ({ page }) => {});'), ["FA-E-14: x"]);
});

test("EP-07: mehrere IDs im Namen: Liste mit Komma und Kurzform mit Schrägstrich", () => {
  assert.deepEqual(idsInName("EP-03, EP-04: niemand umgeht das"), ["EP-03", "EP-04"]);
  assert.deepEqual(idsInName("NF-W-02/04/05: Lint"), ["NF-W-02", "NF-W-04", "NF-W-05"]);
  assert.deepEqual(idsInName("FA-E-02, FA-E-20: Nebenfigur"), ["FA-E-02", "FA-E-20"]);
});

test("EP-07: Name ohne Doppelpunkt zählt mit dem ganzen Namen, fremde IDs nicht", () => {
  assert.deepEqual(idsInName("FA-E-01 lädt"), ["FA-E-01"]);
  assert.deepEqual(idsInName("FA-01: fremde ID von Creative"), []);
});

test("EP-07: Katalog-Typen FA, NF und EP werden gleich behandelt", () => {
  const list = [issue(1, "FA-G-07 A"), issue(2, "NF-V-05 B", { labels: ["enabler"] }), issue(3, "EP-25 C", { labels: ["enabler"] })];
  assert.deepEqual(rules(list, src("FA-G-07: x")), ["trace.test_missing NF-V-05", "trace.test_missing EP-25"]);
});

test("EP-07: Meldungen sind nach Issue-Nummer sortiert", () => {
  assert.deepEqual(rules([issue(9, "FA-E-09 A"), issue(3, "FA-E-03 B")], ""), ["trace.test_missing FA-E-03", "trace.test_missing FA-E-09"]);
});

test("EP-07: check meldet trace.unavailable, wenn die Issues nicht lesbar sind, und nie still ok", () => {
  const [f] = check("/x", { load: () => { throw new Error("gh: not logged in\nmehr"); }, sources: () => [] });
  assert.equal(f.rule, "trace.unavailable");
  assert.equal(f.message, "Issues nicht lesbar: gh: not logged in");
});

test("EP-07: check liest Issues und Quellen über die injizierten Lader", () => {
  const out = check("/x", { load: () => [issue(1, "FA-E-01 A"), issue(2, "FA-E-02 B")], sources: () => [src("FA-E-01: x")] });
  assert.deepEqual(out.map((f) => f.file), ["FA-E-02"]);
});

test("EP-07: als Testdatei zählen *.test.mjs, *.test.ts und e2e/**/*.spec.ts, sonst nichts", () => {
  for (const f of ["tools/a.test.mjs", "engine3d/src/world/a.test.ts", "e2e/a.spec.ts"]) assert.equal(isTestFile(f), true, f);
  for (const f of ["src/a.ts", "engine3d/e2e/play.mjs", "engine3d/src/a.spec.ts", "docs/a.test.ts.md"]) assert.equal(isTestFile(f), false, f);
});

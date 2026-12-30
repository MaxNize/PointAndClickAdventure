import test from "node:test";
import assert from "node:assert/strict";
import { catalogBefore, changedIds, check, findBacklogProblems, section } from "./check-backlog.mjs";
import { CATALOG, CATALOG_DIR } from "./lib.mjs";

const row = (id, anf = "Das System muss a.", kri = "Test b.") => ({ id, line: 1, struck: false, cells: [id, "B", "Team", anf, kri] });
const body = (anf, kri) => `### Story-ID\n\nX\n\n### Anforderung\n\n${anf}\n\n### Akzeptanzkriterium\n\n${kri}\n\n### Abhängigkeiten\n\n**Blockiert durch:**\n\n---\nFuß`;
const issue = (n, title, b = body("Das System muss a.", "Test b."), labels = ["story"]) => ({ number: n, title, body: b, labels });
const rules = (rows, issues) => findBacklogProblems(rows, issues).map((p) => p.rule);

test("EP-21: passendes Issue (mit @Name im Titel) ist ok", () => {
  assert.deepEqual(rules([row("FA-E-01")], [issue(1, "FA-E-01 Raum laden @Ivan")]), []);
});
test("EP-21: Katalogzeile ohne Issue wird gemeldet", () => {
  assert.deepEqual(rules([row("FA-E-01")], []), ["docs.backlog_missing"]);
});
test("EP-21: zwei Issues zur selben ID werden gemeldet", () => {
  const two = [issue(1, "FA-E-01 A"), issue(2, "FA-E-01 B")];
  assert.deepEqual(rules([row("FA-E-01")], two), ["docs.backlog_duplicate"]);
});
test("EP-21: geänderter Wortlaut im Issue wird gemeldet", () => {
  const drift = issue(1, "FA-E-01 A", body("Das System muss etwas anderes.", "Test b."));
  const [p] = findBacklogProblems([row("FA-E-01")], [drift]);
  assert.equal(p.rule, "docs.backlog_drift");
  assert.match(p.message, /^#1: Anforderung weicht/);
});
test("EP-21: geändertes Akzeptanzkriterium wird gemeldet", () => {
  const drift = issue(1, "FA-E-01 A", body("Das System muss a.", "anders"));
  assert.match(findBacklogProblems([row("FA-E-01")], [drift])[0].message, /Akzeptanzkriterium/);
});
test("EP-21: Issue mit ID, die nicht im Katalog steht, wird gemeldet", () => {
  assert.deepEqual(rules([], [issue(1, "FA-E-09 X")]), ["docs.backlog_orphan"]);
});
test("EP-21: Prozess-Issues und Issues ohne ID sind ausgenommen", () => {
  const skip = [issue(1, "FA-E-77 X", "", ["prozess"]), issue(2, "Ein Fehler", "", ["bug"])];
  assert.deepEqual(rules([], skip), []);
});
test("EP-21: Zeile in einer Teildatei passt zu ihrem Issue", () => {
  const files = { [CATALOG]: "Startseite", [`${CATALOG_DIR}engine.md`]: "| FA-E-01 | B | Team | Das System muss a. | Test b. |" };
  const run = (b) => check("unbenutzt", { load: () => [issue(1, "FA-E-01 A", b)], files: () => files, before: () => undefined });
  assert.deepEqual(run(undefined), []);
  assert.deepEqual(run(body("Das System muss a.", "anders")).map((p) => p.rule), ["docs.backlog_drift"]);
});
test("EP-21: Zeilenumbrüche und Leerraum spielen keine Rolle", () => {
  const crlf = issue(1, "FA-E-01 A", body("Das System\r\nmuss   a.", "Test b.").replace(/\n/g, "\r\n"));
  assert.deepEqual(rules([row("FA-E-01")], [crlf]), []);
  assert.equal(section("### X\n\ntext\n\n### Y\n\nz", "X"), "text");
});

const inBranch = (rows, issues, before) => findBacklogProblems(rows, issues, before).map((p) => `${p.rule} ${p.file}`);
test("EP-21: Im Branch zählen fremde Issues und fremde Abweichungen nicht, auf main schon", () => {
  const rows = [row("FA-E-01"), row("FA-E-02")], issues = [issue(1, "FA-E-01 A", body("anders", "anders")), issue(9, "EP-28 Neu")];
  assert.deepEqual(inBranch(rows, issues, rows), []);
  assert.deepEqual(inBranch(rows, issues), ["docs.backlog_drift FA-E-01", "docs.backlog_missing FA-E-02", "docs.backlog_orphan EP-28"]);
});
test("EP-21: Im Branch zählt jede Zeile, die er hinzufügt, ändert, streicht oder entfernt", () => {
  const before = [row("FA-E-01"), row("FA-E-02"), row("FA-E-03"), row("FA-E-04")];
  const after = [row("FA-E-01"), row("FA-E-02", "Das System muss c."), { ...row("FA-E-03"), struck: true }, row("FA-E-05")];
  assert.deepEqual([...changedIds(after, before)].sort(), ["FA-E-02", "FA-E-03", "FA-E-04", "FA-E-05"]);
  const issues = [1, 2, 3, 4].map((n) => issue(n, `FA-E-0${n} X`));
  assert.deepEqual(inBranch(after, issues, before), ["docs.backlog_drift FA-E-02", "docs.backlog_missing FA-E-05", "docs.backlog_orphan FA-E-03", "docs.backlog_orphan FA-E-04"]);
  assert.deepEqual(inBranch(after, [...issues, issue(5, "FA-E-05 A"), issue(6, "FA-E-05 B")], before).filter((p) => p.endsWith("05")), ["docs.backlog_duplicate FA-E-05"]);
});
/** Antworten von git: Abzweig `alt`, Spitze `neu` */
const answers = (head = "neu") => (_, cmd, ...args) => {
  if (cmd === "merge-base") return `${args[1] === "origin/main" ? "alt" : "fremd"}\n`;
  if (cmd === "rev-parse") return `${head}\n`;
  return cmd === "ls-tree" ? `${CATALOG_DIR}engine.md\n` : "| FA-E-01 | B | Team | Das System muss a. | Test b. |";
};
test("EP-21: Der Vergleich gilt in Pull Requests und lokalen Branches, auf main zählt der ganze Katalog", () => {
  const ids = (env, run = answers()) => catalogBefore("unbenutzt", { env, run })?.map((r) => r.id);
  assert.deepEqual(ids({ CI: "true", GITHUB_BASE_REF: "main" }), ["FA-E-01"]);
  assert.deepEqual(ids({}), ["FA-E-01"]);
  assert.equal(ids({ CI: "true" }), undefined, "Push auf main");
  assert.equal(ids({ CI: "true", GITHUB_BASE_REF: "" }), undefined);
  assert.equal(ids({}, answers("alt")), undefined, "lokal auf main");
});
test("EP-21: Ist der alte Stand nicht lesbar oder leer, wird ganz geprüft und nie still ok gemeldet", () => {
  const env = { CI: "true", GITHUB_BASE_REF: "main" }, broken = () => { throw new Error("kein git"); };
  assert.equal(catalogBefore("unbenutzt", { env, run: broken }), undefined);
  assert.equal(catalogBefore("unbenutzt", { env, run: (_, cmd) => (cmd === "ls-tree" ? "" : "alt") }), undefined);
  const lost = check("unbenutzt", { load: () => [issue(9, "EP-28 Neu")], files: () => ({}), before: () => catalogBefore("unbenutzt", { env, run: broken }) });
  assert.deepEqual(lost.map((p) => p.rule), ["docs.backlog_orphan"]);
});

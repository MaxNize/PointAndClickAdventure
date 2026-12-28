// FA-E-61: .github/workflows/pages.yml veröffentlicht nur von Hand, nur von main und nur nach dem genauen Wort. Die Tests lesen den
// Workflow und führen seine Schritte aus, mit `gh`, `git` und `npm` als Attrappe. Veröffentlicht wird dabei nichts.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { after } from "node:test";
import { repoRoot } from "../check/docs/lib.mjs";
import { ausfuehren, block, jobsVon, ohneKommentare, schritteVon, wert } from "./workflow.mjs";

const ORDNER = path.join(repoRoot(), ".github/workflows");
const workflows = Object.fromEntries(fs.readdirSync(ORDNER).filter((f) => /\.ya?ml$/.test(f)).map((f) => [f, fs.readFileSync(path.join(ORDNER, f), "utf8").replaceAll("\r\n", "\n")]));
const yml = workflows["pages.yml"], jobs = jobsVon(yml), schritte = Object.fromEntries(Object.entries(jobs).map(([name, job]) => [name, schritteVon(job)]));
const schritt = (job, name) => schritte[job].find((s) => s.name === name) ?? assert.fail(`Schritt „${name}“ fehlt in ${job}`);
const WORT = "VEROEFFENTLICHEN", WEG = "ZURUECKNEHMEN", MAIN = "refs/heads/main";

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "pages-")).replaceAll("\\", "/");
after(() => fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 3 }));
let lauf = 0;
/** Führt einen Schritt in einem leeren Ordner aus. `dateien` liegen in RUNNER_TEMP. */
async function starte({ run }, { env = {}, dateien = {}, ...rest } = {}) {
  const temp = `${TMP}/${++lauf}`, output = `${temp}/output.txt`, summary = `${temp}/summary.md`;
  fs.mkdirSync(temp);
  for (const [name, text] of Object.entries(dateien)) fs.writeFileSync(`${temp}/${name}`, text);
  for (const f of [output, summary]) fs.writeFileSync(f, "");
  const { status, text } = await ausfuehren(run, { cwd: temp, env: { RUNNER_TEMP: temp, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary, GITHUB_SHA: "abc", GITHUB_REPOSITORY: "wer/was", GITHUB_RUN_ATTEMPT: "2", ...env }, ...rest });
  return { temp, status, text, output: fs.readFileSync(output, "utf8"), summary: fs.readFileSync(summary, "utf8") };
}
const alle = (liste, tu) => Promise.all(liste.map(tu));
/** Ausdrücke von GitHub sind hier zugleich gültiges JavaScript. Groß- und Kleinschreibung unterscheidet GitHub dabei nicht. */
const gilt = (ausdruck, { wort = "", ref = MAIN, modus = "", ergebnis = {}, abgebrochen = false }) => {
  const needs = Object.fromEntries(["pruefen", "bauen", "ersatzseite"].map((j) => [j, { result: ergebnis[j] ?? "skipped", outputs: { modus } }]));
  return Boolean(new Function("inputs", "github", "needs", "steps", "cancelled", `return ${ausdruck}`)({ bestaetigung: wort }, { ref }, needs, { eingabe: { outputs: { modus } } }, () => abgebrochen));
};

test("FA-E-61: Einziger Auslöser ist der Knopf, mit einem einzigen freiwilligen Feld", () => {
  const an = ohneKommentare(block(yml, "on"));
  assert.deepEqual([...an.matchAll(/^ {2}(\S.*)$/gm)].map((m) => m[1]), ["workflow_dispatch:"]);
  assert.deepEqual([...an.matchAll(/^ {6}(\S.*)$/gm)].map((m) => m[1]), ["bestaetigung:"]);
  assert.match(an, /^ {8}type: string\n {8}required: false\n {8}default: ''$/m);
});

test("FA-E-61: Der erste Schritt lässt nur main und nur die beiden genauen Wörter oder ein leeres Feld durch", async () => {
  const erster = schritte.pruefen[0];
  assert.equal(erster.name, "Eingabe und Branch prüfen");
  assert.equal(erster.wenn, undefined);
  assert.match(erster.text, /env:\n +BESTAETIGUNG: \$\{\{ inputs\.bestaetigung \}\}\n/);
  const pruefe = (BESTAETIGUNG, ...ref) => starte(erster, { env: { BESTAETIGUNG, GITHUB_REF: ref.length ? ref[0] : MAIN } });
  await alle([["", "bauen"], [undefined, "bauen"], [WORT, "stellen"], [WEG, "zuruecknehmen"]], async ([wort, modus]) => {
    const r = await pruefe(wort);
    assert.deepEqual([r.status, r.output], [0, `modus=${modus}\n`], String(wort));
  });
  const falsch = ["veroeffentlichen", "Veroeffentlichen", "VERÖFFENTLICHEN", `${WORT} `, ` ${WORT}`, `${WORT}\n`, `x\n${WORT}`, `${WORT}${WEG}`, "zuruecknehmen", "ja", "true", "*", " ", "$(echo VEROEFFENTLICHEN)", "\"; echo modus=stellen >> \"$GITHUB_OUTPUT\"; \""];
  await alle(falsch, async (wort) => {
    const r = await pruefe(wort);
    assert.deepEqual([r.status, r.output], [1, ""], JSON.stringify(wort));
    assert.match(r.text, /::error::ci\.pages_wrong_word/);
  });
  await alle([["refs/heads/feat/x", ""], ["refs/heads/feat/x", WORT], ["refs/heads/feat/x", WEG], ["refs/heads/main2", WORT], ["refs/tags/main", WORT], ["main", WORT], ["", WORT], [undefined, WORT]], async ([ref, wort]) => {
    const r = await pruefe(wort, ref);
    assert.deepEqual([r.status, r.output], [1, ""], `${ref} ${wort}`);
    assert.match(r.text, /::error::ci\.pages_wrong_branch/);
  });
});

test("FA-E-61: Ohne grünes ci-status aus GitHub Actions wird nichts gebaut und nichts gestellt, Zurücknehmen geht trotzdem", async () => {
  const ci = schritt("pruefen", "Die CI muss für diesen Commit grün sein");
  assert.deepEqual(["bauen", "stellen", "zuruecknehmen", ""].filter((modus) => gilt(ci.wenn, { modus })), ["stellen"]);
  // Die Attrappe von `gh` bekommt nur die Antwort nach `--jq`. Den Filter selbst rechnet der Test in JavaScript nach.
  assert.match(ci.run, /check-runs\?check_name=ci-status&filter=latest"/);
  assert.match(ci.run, /select\(\.app\.id == 15368\) \| \.conclusion \/\/ \.status\] \| unique \| join\(","\)/);
  const antwort = (text, code = 0) => starte(ci, { vorher: `gh() { [ "$1 $2" = "api repos/wer/was/commits/abc/check-runs?check_name=ci-status&filter=latest" ] || return 9; printf '%s' '${text}'; return ${code}; }` });
  assert.equal((await antwort("success")).status, 0);
  await alle(["", "failure", "cancelled", "in_progress", "failure,success", "skipped"], async (text) => {
    const r = await antwort(text);
    assert.equal(r.status, 1, text);
    assert.match(r.text, /::error::ci\.pages_not_green/);
  });
  assert.notEqual((await antwort("success", 1)).status, 0, "ein Fehler von gh zählt nie als grün");
});

test("FA-E-61: Kein Job läuft vor der Prüfung, und jeder nur bei seinem Wort", () => {
  assert.deepEqual(Object.keys(jobs), ["pruefen", "bauen", "ersatzseite", "stellen"]);
  assert.deepEqual(Object.values(jobs).map((j) => wert(j, "needs", 4)), [undefined, "pruefen", "pruefen", "[pruefen, bauen, ersatzseite]"]);
  assert.deepEqual(schritte.pruefen.filter((s) => s.uses), []);
  const faelle = ["bauen", "stellen", "zuruecknehmen", ""], wann = (ausdruck) => faelle.filter((modus) => gilt(ausdruck, { modus }));
  assert.deepEqual(wann(wert(jobs.bauen, "if", 4)), ["bauen", "stellen"]);
  assert.deepEqual(wann(wert(jobs.ersatzseite, "if", 4)), ["zuruecknehmen"]);
  assert.doesNotMatch(yml, /continue-on-error|always\(\)|failure\(\)/);
});

test("FA-E-61: Der Job stellen prüft Wort, Branch und Ergebnisse noch einmal selbst", () => {
  const ausdruck = wert(jobs.stellen, "if", 4), ergebnisse = ["success", "failure", "cancelled", "skipped"], laeuft = [];
  for (const wort of ["", WORT, WEG, "ja"]) for (const ref of [MAIN, "refs/heads/x"]) for (const abgebrochen of [false, true])
    for (const pruefen of ergebnisse) for (const bauen of ergebnisse) for (const ersatzseite of ergebnisse)
      if (gilt(ausdruck, { wort, ref, abgebrochen, ergebnis: { pruefen, bauen, ersatzseite } })) laeuft.push([wort, ref, abgebrochen, pruefen, wort === WORT ? bauen : ersatzseite].join());
  assert.deepEqual([...new Set(laeuft)], [WORT, WEG].map((wort) => [wort, MAIN, false, "success", "success"].join()));
  assert.equal(laeuft.length, 8);
});

test("FA-E-61: Hochgeladen wird die Seite nur beim Veröffentlichen, kurz aufbewahrt und je Versuch unter eigenem Namen", async () => {
  const hoch = Object.entries(schritte).flatMap(([job, liste]) => liste.filter((s) => /upload/.test(s.uses ?? "")).map((s) => [job, s]));
  assert.deepEqual(hoch.map(([job]) => job), ["bauen", "ersatzseite"]);
  for (const [, s] of hoch) assert.match(s.text, /^ {10}retention-days: 1$/m);
  assert.deepEqual(["bauen", "stellen", "zuruecknehmen", ""].filter((modus) => gilt(hoch[0][1].wenn, { modus })), ["stellen"]);
  assert.equal((await starte(schritt("bauen", "Name des Artefakts"))).output, "artefakt=prolog-2\n");
  const { temp, status, output } = await starte(schritt("ersatzseite", "Schlichte Seite schreiben"));
  assert.deepEqual([status, output, fs.readdirSync(`${temp}/ersatz`).sort()], [0, "artefakt=ersatzseite-2\n", ["404.html", "index.html"]]);
  assert.match(fs.readFileSync(`${temp}/ersatz/index.html`, "utf8"), /^<!doctype html>\n<html lang="de">[^]*<p>Zurzeit nicht verfügbar<\/p>/);
});

test("FA-E-61: Schreibrechte hat in allen Workflows nur der Job stellen, und nur er stellt etwas auf Pages", () => {
  assert.ok(Object.keys(workflows).length >= 2);
  const schreibt = (text) => [...ohneKommentare(text).matchAll(/([\w-]+)["']?\s*:\s*["']?write\b|write-all/g)].map((m) => m[1] ?? m[0]);
  for (const [name, text] of Object.entries(workflows)) {
    // Ohne diese Zeile gälte die Vorgabe des Repos, und die kann Schreibrechte enthalten.
    assert.match(text, /^permissions:/m, name);
    if (name === "pages.yml") continue;
    assert.deepEqual(schreibt(text), [], name);
    assert.doesNotMatch(ohneKommentare(text), /pages-artifact|deploy-pages|github-pages|pages\/deployments|pages\.yml/, name);
  }
  assert.match(yml, /^permissions: \{\}$/m);
  assert.deepEqual([schreibt(yml), schreibt(jobs.stellen)], [["pages", "id-token"], ["pages", "id-token"]]);
  const rechte = (job) => wert(jobs[job], "permissions", 4) || block(jobs[job], "permissions", 4).trim().split(/\s*\n\s*/).join();
  assert.deepEqual(Object.keys(jobs).map((j) => rechte(j)), ["checks: read", "contents: read", "{}", "pages: write,id-token: write"]);
  assert.deepEqual(schritte.stellen.map((s) => s.uses?.split("@")[0]), ["actions/deploy-pages"]);
  assert.match(jobs.stellen, /^ {4}environment:\n {6}name: github-pages$/m);
});

test("FA-E-61: Jede Action ist in jedem Workflow auf einen Commit festgelegt, dieselbe überall auf denselben", () => {
  const fassungen = new Map();
  for (const [name, text] of Object.entries(workflows)) for (const [, zeile] of text.matchAll(/^\s*-?\s*["']?uses["']?\s*:\s*(.*)$/gm)) {
    const [, action, commit] = /^([\w-]+\/[\w./-]+)@([0-9a-f]{40}) # v\d+\.\d+\.\d+$/.exec(zeile) ?? assert.fail(`${name}: ${zeile}`);
    assert.equal(commit, fassungen.get(action) ?? commit, `${name}: ${action}`);
    fassungen.set(action, commit);
  }
  assert.ok(fassungen.size >= 7);
  // In geschweiften Klammern fände die Suche oben eine Action nicht. `pull_request_target` gäbe fremdem Code unsere Rechte.
  for (const [name, text] of Object.entries(workflows)) assert.doesNotMatch(ohneKommentare(text), /\{\s*["']?uses|\{[^}\n]*,\s*["']?uses|pull_request_target/, name);
});

test("FA-E-61: Kein Befehl enthält einen Ausdruck, Zugangsdaten bleiben nicht im Klon, jeder Job hat eine Zeitgrenze", () => {
  for (const s of Object.values(schritte).flat()) {
    assert.ok(Boolean(s.run) !== Boolean(s.uses), s.text);
    assert.doesNotMatch(s.run ?? "", /\$\{\{/, s.name);
  }
  assert.match(schritte.bauen[0].text, /actions\/checkout@.*\n {8}with:\n {10}persist-credentials: false\n {10}lfs: false$/m);
  for (const [name, job] of Object.entries(jobs)) assert.ok(Number(wert(job, "timeout-minutes", 4)) <= 20, name);
  assert.equal(ohneKommentare(yml).match(/concurrency:/g).length, 1);
  assert.match(jobs.stellen, /^ {4}concurrency:\n {6}group: pages\n {6}cancel-in-progress: false$/m);
});

test("FA-E-61: Die Dateiliste bricht ab, wenn sie scheitert, leer ist oder Modelle oder Licht fehlen", async () => {
  const liste = schritt("bauen", "Liste der Modelle und Lichtdateien des Prologs");
  assert.equal(liste.ordner, "engine3d");
  const mit = (ausgabe, code = 0) => starte(liste, { vorher: `node() { [ "$*" = "tools/auslieferung/run.mjs --dateien" ] || return 9; printf '${ausgabe}'; return ${code}; }` });
  const gut = await mit("vita.glb\\nvita-fein.glb\\nlicht/zimmer.json\\nlicht/zimmer.bin\\nlicht/korridor.bin\\n"), lies = (f) => fs.readFileSync(`${gut.temp}/${f}`, "utf8");
  assert.deepEqual([gut.status, lies("modelle.txt"), lies("licht.txt")], [0, "vita\nvita-fein\n", "engine3d/assets-out/licht/zimmer.bin\nengine3d/assets-out/licht/korridor.bin\n"]);
  for (const text of ["", "\\n", "vita.glb\\n", "licht/zimmer.bin\\n", "vita.glb\\nlicht/zimmer.json\\n"]) assert.match((await mit(text)).text, /::error::ci\.pages_list_empty/, text);
  for (const text of ["", "vita.glb\\nlicht/zimmer.bin\\n"]) assert.notEqual((await mit(text, 1)).status, 0, "Fehler des Werkzeugs");
});

test("FA-E-61: Modellbau und Git LFS bekommen immer Namen, ohne Namen brechen sie ab", async () => {
  const vorher = `git() { echo "git $*"; }; npm() { echo "npm $*"; }`;
  const licht = (text) => starte(schritt("bauen", "Nur das Licht des Prologs aus Git LFS"), { vorher, dateien: { "licht.txt": text } });
  const modelle = (text) => starte(schritt("bauen", "Nur die Modelle des Prologs bauen"), { vorher, dateien: { "modelle.txt": text } });
  assert.equal((await licht("a.bin\nb.bin\n")).text, "git lfs install --local --skip-repo\ngit lfs pull --include=a.bin,b.bin\n");
  assert.equal((await modelle("vita\nbank\n")).text, "npm run assets -- vita bank\n");
  for (const f of [licht, modelle]) { const r = await f(""); assert.equal(r.status, 1); assert.match(r.text, /::error::ci\.pages_list_empty/); assert.doesNotMatch(r.text, /^(git|npm) /m); }
  assert.equal(ohneKommentare(yml).match(/lfs pull|run assets/g).length, 2);
});

test("FA-E-61: „Nur bauen“ nennt Dateizahl und Größe in der Zusammenfassung, eine fehlende Startseite ist rot", async () => {
  const zahlen = schritt("bauen", "Dateizahl und Größe in die Zusammenfassung"), seite = { "index.html": "x".repeat(3_400_000), "vita.glb": "x".repeat(1_700_000) };
  assert.equal(zahlen.ordner, "engine3d/dist/pages");
  const mit = (MODUS, dateien = seite) => { const cwd = fs.mkdtempSync(`${TMP}/seite-`); for (const [f, text] of Object.entries(dateien)) fs.writeFileSync(`${cwd}/${f}`, text); return starte(zahlen, { cwd, env: { MODUS } }); };
  assert.match((await mit("bauen")).summary, /- Commit: abc\n- Dateien: 2, zusammen 5 MB\n- Nur gebaut, nichts hochgeladen/);
  assert.match((await mit("stellen")).summary, /- Wird jetzt veröffentlicht/);
  assert.notEqual((await mit("bauen", { "vita.glb": "x" })).status, 0);
});

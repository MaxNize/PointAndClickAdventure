// Übernahme über einem Projekt, das nicht glatt ist: abgebrochene Läufe, anders gespeicherte HERKUNFT.md, nur die normale Fassung neu.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { pathToFileURL } from "node:url";
import { fineFile, ORIGIN_FILE, readAdopted, sha256, sumsOf, type Files } from "../../assets-src/kit/import/delivery.ts";
import { finer } from "../check/testFine.ts";
import { ROOT } from "../lib/alias.mjs";
import { adopt, write } from "./adopt.ts";
import { fineOldHint } from "./hints.ts";
import { openInbox } from "./inbox.ts";
import { readSource } from "./stale.ts";

const ID = "unbekannte-person", FINE = `${ID}-fein`, OLD = "01.01.2027", NEXT = "02.01.2027", QUELLE = `assets-src/${ID}/quelle`, ORIGIN = `${QUELLE}/${ORIGIN_FILE}`, SPEC = `world3d/figuren/${ID}.json`;
const normal = readSource(ID, path.join(ROOT, "assets-src", ID, "quelle")), GLB = normal[`${ID}.glb`]!, both: Files = { ...normal, [fineFile(ID)]: finer(GLB) };
/** Andere normale GLB, die weiter zur feinen passt */
const newer: Files = { ...normal, [`${ID}.glb`]: finer(GLB, { every: 9 }) };
const lit = (color: string) => Buffer.from(Buffer.from(normal["steckbrief.json"]!).toString().replace("#ffcf6b", color));

/** Leeres Projekt auf Zeit. `built`: lässt sich diese Fassung bauen, oder passt die Quelle nicht zu ihren Summen? */
function project(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "wieder-")), full = (name: string) => path.join(root, name);
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const put = (name: string, data: string | Uint8Array) => { fs.mkdirSync(path.dirname(full(name)), { recursive: true }); fs.writeFileSync(full(name), data); };
  const take = async (files: Files, day = OLD, withoutFine = false) => { const result = await adopt(root, ID, files, day, { withoutFine }); write(root, result); return result; };
  return { root, full, put, take, text: (name: string) => fs.readFileSync(full(name), "utf8"), built: (detail?: "fein") => readAdopted(ID, pathToFileURL(`${full(`assets-src/${ID}`)}/`), detail) };
}
const sums = (files: Files) => new Map(Object.entries(files).map(([name, data]) => [name, sha256(data)]));

test("FA-DEV-29: Ist nur die normale Fassung neu, sagt der Lauf, dass die feine noch die alte ist, und übernimmt trotzdem", async (t) => {
  const { root, put, take } = project(t), hinted = async (files: Files) => fineOldHint(await adopt(root, ID, files, NEXT));
  assert.deepEqual(await hinted(both), [], "erste Lieferung");
  await take(both);
  assert.deepEqual(await hinted(both), [], "nichts neu");
  assert.deepEqual(await hinted({ ...newer, [fineFile(ID)]: finer(GLB, { every: 3 }) }), [], "beide neu");
  assert.deepEqual(await hinted({ ...both, "steckbrief.json": lit("#112233") }), [], "Farben gelten für beide");
  const half: Files = { ...newer, [fineFile(ID)]: both[fineFile(ID)]! }, [hint = "", ...more] = await hinted(half);
  assert.match(hint, /^Die normale Fassung ist neu, die feine ist noch dieselbe wie in der letzten Lieferung\. .*unbekannte-person-fein\.glb/);
  assert.deepEqual(more, []);
  // Bricht das Schreiben vor HERKUNFT.md ab, fällt es beim nächsten Lauf wieder auf
  put(`${QUELLE}/${ID}.glb`, newer[`${ID}.glb`]!);
  assert.equal((await hinted(half)).length, 1);
  assert.equal((await take(half, NEXT)).state, "geändert");
  assert.deepEqual(await hinted(half), [], "schon übernommen");
});

for (const [kind, end, tail] of [["CRLF", "\r\n", "\r\n"], ["CRLF ohne letzten Umbruch", "\r\n", ""], ["LF ohne letzten Umbruch", "\n", ""]] as const) test(`FA-DEV-29: HERKUNFT.md mit ${kind}: Die Zeile der feinen Fassung kommt hinein, ändert sich und geht wieder, der Rest bleibt Byte für Byte`, async (t) => {
  const { put, take, text, built } = project(t);
  await take(normal);
  const saved = text(ORIGIN).trimEnd().replaceAll("\n", end) + tail, line = (files: Files) => `${end}| \`${fineFile(ID)}\` | \`${sha256(files[fineFile(ID)]!)}\` |`, other: Files = { ...normal, [fineFile(ID)]: finer(GLB, { every: 3 }) };
  put(ORIGIN, saved);
  await take(both);
  assert.equal(text(ORIGIN), saved.slice(0, saved.length - tail.length) + line(both) + tail);
  assert.ok(built("fein").delivery.fine);
  await take(other);
  assert.equal(text(ORIGIN), saved.slice(0, saved.length - tail.length) + line(other) + tail);
  await take(normal, OLD, true);
  assert.equal(text(ORIGIN), saved);
});

test("FA-DEV-29: Lässt sich eine Zeile in HERKUNFT.md nicht setzen, bricht die Übernahme verständlich ab, statt eine falsche Summe zu hinterlassen", async (t) => {
  const { root, put, take, text } = project(t);
  await take(both);
  const line = `| \`${fineFile(ID)}\` | \`${sha256(both[fineFile(ID)]!)}\` |\n`;
  put(ORIGIN, text(ORIGIN) + line);
  await assert.rejects(adopt(root, ID, { ...normal, [fineFile(ID)]: finer(GLB, { every: 3 }) }, NEXT), /^Error: figure\.source-invalid: HERKUNFT\.md .*unbekannte-person-fein\.glb .*genau eine Zeile/);
});

test("FA-DEV-29: Brach ein Lauf vor HERKUNFT.md ab, sagt der nächste nicht „gleich“, sondern bringt die Summen in Ordnung", async (t) => {
  const { root, full, put, take, text, built } = project(t), next: Files = { ...both, "steckbrief.json": lit("#112233") };
  await take(normal);
  put(ORIGIN, `${text(ORIGIN)}\nNotiz am Ende.\n`);
  for (const [name, data] of Object.entries(next)) put(`${QUELLE}/${name}`, data);
  assert.throws(() => built(), /figure\.source-changed/);
  const again = await take(next, NEXT);
  assert.deepEqual([again.state, again.changes], ["geändert", ["HERKUNFT.md passte nicht zu den Dateien in quelle/, beides entsteht neu aus dieser Lieferung"]]);
  assert.deepEqual([sumsOf(text(ORIGIN)), text(ORIGIN).endsWith("\nNotiz am Ende.\n"), text(ORIGIN).includes(NEXT)], [sums(next), true, true]);
  assert.ok(built("fein").delivery.fine);
  assert.deepEqual([(await adopt(root, ID, next, NEXT)).state, (await adopt(root, ID, next, NEXT)).writes.size], ["gleich", 0]);
  // Ganz ohne HERKUNFT.md entsteht sie neu, wie es die Meldung verspricht
  fs.rmSync(full(ORIGIN));
  await take(next, NEXT);
  assert.deepEqual(sumsOf(text(ORIGIN)), sums(next));
});

test("FA-DEV-29: Auch eine halb geschriebene, unlesbare Quelle hält die nächste Lieferung nicht auf, und Handarbeit bleibt", async (t) => {
  const { full, put, take, text, built } = project(t), next: Files = { ...normal, "steckbrief.json": lit("#112233") };
  await take(normal);
  const spec = JSON.parse(text(SPEC)) as { look: { yaw: number } };
  spec.look.yaw = 40;
  put(SPEC, JSON.stringify(spec));
  put(`${QUELLE}/figur.json`, "");
  put(`${QUELLE}/${ID}.glb`, GLB.subarray(0, 1000));
  const again = await take(next, NEXT);
  assert.deepEqual([again.state, again.replaced.filter((label) => label === "look"), again.kept.includes("look"), (JSON.parse(text(SPEC)) as typeof spec).look.yaw], ["geändert", [], true, 40]);
  assert.deepEqual([sumsOf(text(ORIGIN)), built().delivery.profile.leuchtfarbe], [sums(next), "#112233"]);
  // Bei der allerersten Übernahme fehlt noch mehr
  for (const name of [ORIGIN, `${QUELLE}/steckbrief.json`, `${QUELLE}/figur.json`]) fs.rmSync(full(name));
  await take(next, NEXT);
  assert.deepEqual(sumsOf(text(ORIGIN)), sums(next));
});

test("FA-DEV-29: Eine von Hand ausgetauschte Quelldatei bekommt aus dem Projekt heraus keine neue Summe, nur aus einer Lieferung", async (t) => {
  const { full, put, take, built } = project(t), own = () => openInbox(full(`assets-src/${ID}`)).get(ID)!();
  await take(normal);
  assert.equal(Object.keys(own()).length, 4);
  put(`${QUELLE}/steckbrief.json`, lit("#112233"));
  assert.throws(own, /^Error: figure\.source-changed: unbekannte-person: steckbrief\.json in quelle\/ passt nicht zur Summe in HERKUNFT\.md\. .*npm run figur -- <ordner\|zip>$/);
  assert.throws(() => built(), /figure\.source-changed/);
});

test("FA-DEV-29: Scheitert --ohne-fein mittendrin, ist die gebaute feine GLB schon weg, und ein neuer Lauf räumt den Rest", async (t) => {
  const { root, full, put, take, text } = project(t), out = [`assets-out/${FINE}.glb`, `assets-out/${FINE}.report.json`], there = (name: string) => fs.existsSync(full(name));
  await take(both);
  for (const name of out) put(name, "gebaut");
  const plan = await adopt(root, ID, normal, NEXT, { withoutFine: true });
  // Nach dem Planen legt jemand etwas in den Ordner: Er lässt sich nicht entfernen
  put(`assets-src/${FINE}/locken.ts`, "export {};\n");
  assert.throws(() => write(root, plan), /ENOTEMPTY/);
  assert.deepEqual(out.filter(there), []);
  fs.rmSync(full(`assets-src/${FINE}/locken.ts`));
  await take(normal, NEXT, true);
  assert.deepEqual([there(`assets-src/${FINE}`), sumsOf(text(ORIGIN))], [false, sums(normal)]);
  // Bricht es erst beim Schreiben von HERKUNFT.md ab, holt der nächste Lauf es nach, auch ohne die Lieferung
  await take(both);
  const late = await adopt(root, ID, normal, NEXT, { withoutFine: true });
  write(root, { ...late, writes: new Map([...late.writes].filter(([name]) => name !== ORIGIN)) });
  assert.equal([...late.writes.keys()].at(-1), ORIGIN);
  assert.equal((await take(openInbox(full(`assets-src/${ID}`)).get(ID)!(), NEXT)).state, "geändert");
  assert.deepEqual(sumsOf(text(ORIGIN)), sums(normal));
});

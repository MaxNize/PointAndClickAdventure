import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { checkDelivery, recallDelivery } from "../../src/figurenraum/lieferung.ts";
import { belongs, droppedFiles } from "../../src/figurenraum/lieferungDateien.ts";
import { ADVICE, messageFor } from "../../src/figurenraum/lieferungTexte.ts";
import { importedLine } from "../figuren/testProject.ts";
import { ROOT } from "../lib/alias.mjs";
import { brokenFiles, inspect, messageOf } from "./inspect.ts";
import { packagesOf, safePath, type Sent } from "./packages.ts";
import { checkSender, createHandler, ENDPOINT, FOLDER } from "./service.ts";
import { zipOf } from "./zipOf.ts";

const ID = "unbekannte-person", QUELLE = path.join(ROOT, "assets-src", ID, "quelle"), NAMES = [`${ID}.glb`, "figur.json", "materialien.json", "steckbrief.json"];
const original = Object.fromEntries(NAMES.map((n) => [n, new Uint8Array(fs.readFileSync(path.join(QUELLE, n)))]));
const text = (name: string) => new TextDecoder().decode(original[name]), bytes = (value: string) => new TextEncoder().encode(value);
/** Lieferung in einem Ordner. `change`: andere Inhalte, `undefined` lässt die Datei weg. */
const sentIn = (folder: string, change: Record<string, Uint8Array | undefined> = {}): Sent[] => Object.entries({ ...original, ...change }).flatMap(([name, data]) => (data ? [{ path: folder ? `${folder}/${name}` : name, bytes: data }] : []));

test("FA-DEV-28: Eine Figur kommt als Ordner, lose, als ZIP, als ZIP mit Ordner und als ZIP aus ZIPs an", () => {
  const pairs = NAMES.map((n) => [n, original[n]!] as const), zip = zipOf(pairs), inFolder = zipOf(pairs.map(([n, d]) => [`${ID}/${n}`, d] as const)), both = zipOf([[`${ID}.zip`, zip]]);
  for (const sent of [sentIn(ID), sentIn(""), sentIn(`alle/${ID}`), [{ path: `${ID}.zip`, bytes: zip }], [{ path: `${ID} (1).zip`, bytes: zip }], [{ path: "neu.zip", bytes: inFolder }], [{ path: "alles.zip", bytes: both }]]) {
    const [one, ...more] = packagesOf(sent);
    assert.deepEqual([one!.id, Object.keys(one!.files).sort(), one!.errors, one!.warnings, more], [ID, [...NAMES].sort(), [], [], []], sent[0]!.path);
  }
  const other = bytes(text("steckbrief.json").replace(ID, "zweite-person")), two = packagesOf([...sentIn(`l/${ID}`), ...sentIn("l/zweite-person", { "steckbrief.json": other, [`${ID}.glb`]: undefined, "zweite-person.glb": original[`${ID}.glb`] })]);
  assert.deepEqual(two.map((p) => p.id), [ID, "zweite-person"]);
});

test("FA-DEV-28: Falsche Namen und doppelte Dateien werden genannt, die Figur bleibt sichtbar", () => {
  const [glb] = packagesOf(sentIn("", { [`${ID}.glb`]: undefined, "export.glb": original[`${ID}.glb`] })), [folder] = packagesOf(sentIn("person-neu")), [twice] = packagesOf([...sentIn(""), ...sentIn("")]);
  assert.match(glb!.errors[0]!, /figure\.source-invalid: Das Modell heißt „export\.glb“/);
  assert.ok(glb!.files[`${ID}.glb`]);
  assert.match(folder!.warnings[0]!, /delivery\.name-mismatch: „person-neu“/);
  assert.match(twice!.errors[0]!, /figur\.json ist zweimal dabei|zweimal dabei/);
  assert.throws(() => packagesOf([...sentIn("a"), ...sentIn("b")]), /figure\.source-invalid: Die Figur „unbekannte-person“ ist zweimal dabei/);
  assert.throws(() => packagesOf([{ path: "bild.png", bytes: bytes("x") }]), /figure\.source-missing/);
  const [bad] = packagesOf(sentIn("", { "steckbrief.json": bytes(text("steckbrief.json").replace(ID, "../../böse")) }));
  assert.deepEqual([bad!.id, /geht nicht als id/.test(bad!.errors[0]!)], [ID, true]);
});

test("FA-DEV-28: Pfade, die aus dem Ordner führen, werden abgelehnt, in der ZIP-Datei wie beim Hochladen", () => {
  for (const name of ["../figur.json", "a/../../figur.json", "/etc/figur.json", "C:/figur.json", "a\\figur.json", "a\0/figur.json"]) assert.throws(() => safePath(name), /delivery\.path-forbidden/, name);
  for (const name of ["../../figur.json", "..\\..\\figur.json", "C:\\figur.json"]) assert.throws(() => packagesOf([{ path: "a.zip", bytes: zipOf([[name, bytes("{}")]]) }]), /delivery\.path-forbidden/, name);
  assert.throws(() => packagesOf([{ path: "../figur.json", bytes: bytes("{}") }]), /delivery\.path-forbidden/);
  assert.throws(() => packagesOf([{ path: "a.zip", bytes: bytes("keine ZIP-Datei") }]), /figure\.source-invalid: a\.zip lässt sich nicht öffnen/);
});

test("FA-DEV-28: Nur Dateien einer Lieferung gehen auf die Reise, auch aus gezogenen Ordnern mit ihrem Pfad", async () => {
  assert.deepEqual(["a/x.glb", "A.ZIP", "steckbrief.json", "x.blend", "__MACOSX/figur.json", "._x.glb", "package.json"].filter(belongs), ["a/x.glb", "A.ZIP", "steckbrief.json"]);
  const leaf = (fullPath: string) => ({ isDirectory: false, fullPath, file: (done: (f: File) => void) => done(new File(["x"], path.posix.basename(fullPath))) });
  const branch = (children: object[]) => ({ isDirectory: true, createReader() { let left = [children]; return { readEntries(done: (e: object[]) => void) { done(left.shift() ?? []); left = [...left]; } }; } });
  const items = [{ webkitGetAsEntry: () => branch([branch([leaf("/alle/a/figur.json"), leaf("/alle/a/a.glb")]), leaf("/alle/notiz.txt")]) }] as unknown as DataTransferItemList;
  assert.deepEqual((await droppedFiles({ items, files: [] as unknown as FileList })).map((f) => f.webkitRelativePath), ["alle/a/figur.json", "alle/a/a.glb"]);
});

test("FA-DEV-28: Jeder Fehlercode einer Lieferung hat einen Satz, Unbekanntes zeigt den Originaltext", () => {
  const dirs = ["assets-src/kit/import", "tools/figuren", "tools/figurenraum"], files = [...dirs.flatMap((d) => fs.readdirSync(path.join(ROOT, d)).map((f) => path.join(ROOT, d, f))), ...["figureRules.ts", "figureClips.ts", "cloth.ts", "smileTracks.ts"].map((f) => path.join(ROOT, "tools/check", f)), path.join(ROOT, "src/figurenraum/lieferung.ts")];
  const codes = new Set(files.filter((f) => /\.ts$/.test(f) && !/\.test\.ts$/.test(f)).flatMap((f) => [...fs.readFileSync(f, "utf8").matchAll(/["'`]((?:figure|delivery)\.[a-z]+(?:-[a-z]+)*)(?=["'`:])/g)].map((m) => m[1]!)));
  // Meldet nur der Prüfschritt `figuren` für schon übernommene Figuren
  codes.delete("figure.import-stale"); codes.delete("figure.glb");
  assert.ok(codes.size > 25, `nur ${codes.size} Codes gefunden`);
  assert.deepEqual([...codes].filter((code) => !ADVICE[code]).sort(), []);
  assert.deepEqual(messageFor("figure.brandneu: So steht es da"), { code: "figure.brandneu", text: "So steht es da" });
  assert.match(messageFor("figure.source-invalid: steckbrief.json: name Invalid input: expected string, received undefined; clips Invalid input: expected record, received undefined").text, /Genauer: steckbrief\.json: name fehlt; clips fehlt$/);
  assert.deepEqual(messageFor("Etwas ganz anderes"), { code: "delivery.rule", text: "Etwas ganz anderes" });
  assert.deepEqual(messageFor("figure.meshes: 22 Netze, erlaubt sind 20"), { code: "figure.meshes", text: `${ADVICE["figure.meshes"]} Genauer: 22 Netze, erlaubt sind 20` });
});

test("FA-DEV-28: Eine überholte Ausnahme ist eine gute Nachricht, eine Anpassung ins Leere nicht", () => {
  const rules = fs.readFileSync(path.join(ROOT, "tools/check/figureRules.ts"), "utf8"), harmless = [...rules.matchAll(/`(figure\.override-unused: [^`]*)`/g)].map((m) => m[1]!);
  assert.equal(harmless.length, 2);
  for (const raw of harmless) { const said = messageFor(raw).text; assert.match(said, /^Gute Nachricht: .*nichts zu tun/, raw); assert.doesNotMatch(said, /ohne die Anpassung|alten Namen/); }
  assert.match(messageFor("figure.override-unused: anpassung.json nennt hut, das gibt es in der Quelle nicht").text, /alten Namen.*ohne die Anpassung/);
});

test("FA-DEV-28: Vergebene Namen und zu viele Figuren werden mit Grund abgelehnt", () => {
  for (const name of ["figuren", "ergebnis", "con", "nul", "aux", "prn", "com1", "lpt9"]) {
    const [one] = packagesOf(sentIn(name, { [`${ID}.glb`]: undefined, [`${name}.glb`]: original[`${ID}.glb`], "steckbrief.json": bytes(text("steckbrief.json").replace(ID, name)) }));
    assert.deepEqual([one!.id, one!.errors.length, one!.warnings], ["figur", 1, []], name);
    assert.match(one!.errors[0]!, new RegExp(`„${name}“ ist als id vergeben`));
  }
  const many = (count: number) => () => packagesOf(Array.from({ length: count }, (_, i) => ({ path: `l/person-${i}/steckbrief.json`, bytes: bytes(`{"id":"person-${i}"}`) })));
  assert.equal(many(60)().length, 60);
  assert.throws(many(61), /delivery\.too-large: 61 Figuren, höchstens 60/);
});

test("FA-DEV-28: Regeln ohne eigenen Code bekommen auch einen verständlichen Satz", () => {
  for (const raw of ["Gelenke fehlen: jaw", "150 Gelenke, erlaubt sind 140", "Clip „walk“: Fuß rutscht 2.2 cm, erlaubt ist 1", "walk ohne extras.stride", "Clip „idle“ nennt extras.stride, läuft aber im Stand", "Clip „winken“: extras.stride ist keine Zahl", "Clip „idle“: Sohle steckt 9 mm im Boden", "60.0 cm breit in Ruhe, erlaubt sind 45", "Clip „x“ fehlt", "Figur a: kein Gelenk „b“"]) {
    const { code, text: said } = messageFor(raw);
    assert.equal(code, "delivery.rule"); assert.ok(said.length > raw.length + 20 && said.endsWith(raw), said);
  }
  assert.match(messageFor("delivery.unreadable: Error: THREE.GLTFLoader: No DRACOLoader instance provided.").text, /komprimiert/);
});

test("FA-DEV-28: Kaputte Dateien bekommen eine Meldung, die Datei und Grund nennt", () => {
  assert.match(brokenFiles({ "figur.json": bytes('{"a": 1,}') })[0]!, /^figure\.source-invalid: figur\.json ist kein gültiges JSON/);
  assert.match(brokenFiles({ "a.glb": bytes("<html>") })[0]!, /^figure\.source-invalid: a\.glb ist keine GLB-Datei/);
  assert.match(messageOf(new TypeError("x of undefined")), /^delivery\.unreadable: /);
  assert.equal(messageOf(new Error("figure.gait-walk: kein Clip „walk“")), "figure.gait-walk: kein Clip „walk“");
});

/** Prüft die Lieferung mit einer Änderung, ohne `project` in einem leeren Projekt: Dann zählt nur sie. */
async function seenWith(name: string, change: (json: Record<string, unknown>) => void, project: Record<string, string> = {}) {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), "lieferung-")), folder = path.join(box, "lieferung", ID), json = JSON.parse(text(name)) as Record<string, unknown>;
  try {
    fs.mkdirSync(folder, { recursive: true });
    for (const [file, data] of Object.entries(project)) { const full = path.join(box, "projekt", file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, data); }
    change(json);
    for (const [file, data] of Object.entries({ ...original, [name]: JSON.stringify(json) })) fs.writeFileSync(path.join(folder, file), data);
    return { ...await inspect(path.join(box, "projekt"), box, { id: ID, errors: [], warnings: [], hints: [] }), glb: fs.existsSync(path.join(box, `${ID}.glb`)) };
  } finally { fs.rmSync(box, { recursive: true, force: true }); }
}

test("FA-DEV-28: Eine rote Figur ist trotzdem zu sehen, solange sie sich bauen und bewegen lässt", async () => {
  const promised = await seenWith("steckbrief.json", (j) => { (j.clips as Record<string, object>).huepfen = { sekunden: 1 }; });
  assert.deepEqual([promised.light, promised.spec?.id, promised.glb, promised.errors.some((e) => /^figure\.clip-missing: .*huepfen/.test(e))], ["rot", ID, true, true]);
  const lost = await seenWith("figur.json", (j) => { (j.capsules as { from: string }[])[0]!.from = "gibtsnicht"; });
  assert.deepEqual([lost.light, lost.spec, lost.errors.some((e) => e.includes("kein Gelenk „gibtsnicht“"))], ["rot", undefined, true]);
});

test("FA-DEV-28, FA-E-44: Ein eigenes Asset des Projekts behält im Figurenraum seine Rolle und damit seine Grenze", async () => {
  const own = { [`assets-src/${ID}/index.ts`]: "export default eigenes;\n" }, spec = fs.readFileSync(path.join(ROOT, `world3d/figuren/${ID}.json`), "utf8");
  const seen = await seenWith("steckbrief.json", () => {}, { ...own, [`world3d/figuren/${ID}.json`]: JSON.stringify({ ...JSON.parse(spec) as object, role: "wichtig" }) });
  assert.deepEqual([seen.spec?.role, /^figure\.own-asset: /.test(seen.errors[0]!)], ["wichtig", true], seen.errors.join());
  assert.deepEqual([(await seenWith("steckbrief.json", () => {}, own)).spec?.role], [undefined]);
});

test("FA-DEV-28: Was sich nicht bauen lässt, meldet sich mit seinem Code", async () => {
  for (const [name, change, code] of [
    ["figur.json", (j) => { (j.chains as { name: string }[])[0]!.name = "fahne"; }, "figure.skin-mismatch"],
    ["figur.json", (j) => { j.look = "geradeaus"; }, "figure.source-invalid"],
    ["materialien.json", (j) => { delete j.haut; }, "figure.role-unknown"],
    ["steckbrief.json", (j) => { j.leuchtfarbe = "gelb"; }, "figure.source-invalid"],
  ] as [string, (j: Record<string, unknown>) => void, string][]) {
    const { light, spec, errors } = await seenWith(name, change);
    assert.deepEqual([light, spec, messageFor(errors[0]!).code], ["rot", undefined, code], errors.join());
  }
});

test("FA-DEV-28: Nur die eigene Seite darf etwas schicken", () => {
  const host = "127.0.0.1:5301", good = { host, origin: `http://${host}`, "x-figurenraum": "1" }, ask = (method: string, headers: object) => () => checkSender({ method, headers: headers as http.IncomingHttpHeaders });
  assert.doesNotThrow(ask("POST", good)); assert.doesNotThrow(ask("GET", { host }));
  for (const [method, headers] of [["POST", { ...good, origin: "http://evil.example" }], ["POST", { ...good, origin: "http://127.0.0.1:9999" }], ["POST", { ...good, origin: "null" }], ["POST", { host, "x-figurenraum": "1" }], ["POST", { host, origin: good.origin }], ["GET", { host: "evil.example:5301" }], ["GET", { host, origin: "http://evil.example" }]] as const) {
    assert.throws(ask(method, headers), { code: "delivery.origin-forbidden" }, JSON.stringify(headers));
  }
});

let server: http.Server, base = "";
const realFetch = globalThis.fetch;
before(async () => {
  const handler = createHandler(ROOT);
  server = http.createServer((req, res) => { req.url = req.url!.replace(ENDPOINT, ""); void handler(req, res); });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  globalThis.fetch = (url, init) => realFetch(`${base}${String(url)}`, { ...init, headers: { ...init?.headers, Origin: base } });
});
after(() => { globalThis.fetch = realFetch; server.close(); });

const filesOf = (sent: readonly Sent[]) => sent.map(({ path: full, bytes: data }) => Object.defineProperty(new File([data as Uint8Array<ArrayBuffer>], path.posix.basename(full)), "webkitRelativePath", { value: full }));

/**
 * Der Server prüft im echten Projekt. Dort darf die Figur kein eigenes Asset sein, sonst meldet der Import zu Recht `figure.own-asset`.
 * Genommen wird die erste Figur, die noch genau so dasteht, wie der Import sie anlegt.
 */
const SERVED = [ID, ...fs.readdirSync(path.join(ROOT, "assets-src")).sort()].find((id) => fs.existsSync(path.join(ROOT, "assets-src", id, "quelle", "steckbrief.json")) && fs.readFileSync(path.join(ROOT, "assets-src", id, "index.ts"), "utf8") === importedLine(id))!;
const served = Object.fromEntries(fs.readdirSync(path.join(ROOT, "assets-src", SERVED, "quelle")).filter((n) => n.endsWith(".json") || n === `${SERVED}.glb`).map((n) => [n, new Uint8Array(fs.readFileSync(path.join(ROOT, "assets-src", SERVED, "quelle", n)))]));
const sentServed = (): Sent[] => Object.entries(served).map(([name, data]) => ({ path: `${SERVED}/${name}`, bytes: data }));

test("FA-DEV-28: Eine Lieferung geht vom Browser zum Server und kommt als Figur mit Ampel zurück, im Projekt ändert sich nichts", async () => {
  const quelle = () => fs.readdirSync(path.join(ROOT, "assets-src", SERVED), { recursive: true }).join(), was = quelle();
  const first = checkDelivery(filesOf(sentServed()));
  await new Promise((done) => setTimeout(done, 300));
  assert.deepEqual((await checkDelivery(filesOf(sentServed())))[0]!.messages[0]!.code, "delivery.busy");
  const [one, ...more] = await first;
  assert.deepEqual([one!.id, one!.name, one!.figure?.spec.id, more], [SERVED, (JSON.parse(new TextDecoder().decode(served["steckbrief.json"])) as { name: string }).name, SERVED, []]);
  assert.notEqual(one!.verdict, "rot", JSON.stringify(one!.messages));
  const glb = new Uint8Array(await (await fetch(one!.figure!.glb)).arrayBuffer());
  assert.equal(new TextDecoder().decode(glb.subarray(0, 4)), "glTF");
  assert.deepEqual(await recallDelivery(one!.figure!.glb), [one]);
  assert.equal(quelle(), was);
  fs.rmSync(path.join(ROOT, FOLDER, one!.figure!.glb.split("/")[3]!), { recursive: true, force: true });
});

test("FA-DEV-28: Der Server meldet Fehlendes, Zugroßes und Fremdes mit Code, nie mit einer Ausnahme", async () => {
  const [lost] = await checkDelivery(filesOf(sentIn(ID, { "materialien.json": undefined })));
  assert.deepEqual([lost!.verdict, lost!.figure, lost!.messages[0]!.code], ["rot", undefined, "figure.source-missing"]);
  assert.match(lost!.messages[0]!.text, /es fehlen materialien\.json/);
  const [evil] = await checkDelivery(filesOf([{ path: "x.zip", bytes: zipOf([["../../figur.json", bytes("{}")]]) }]));
  assert.equal(evil!.messages[0]!.code, "delivery.path-forbidden");
  assert.equal((await checkDelivery([new File(["x"], "bild.png")]))[0]!.messages[0]!.code, "figure.source-missing");
  for (const url of ["/glb/../../figur.glb", "/glb/0123456789abcdef/%2e%2e%2fa.glb", "/glb/0123456789abcdef/a.glb", "/lieferung/x"]) assert.equal((await fetch(`${ENDPOINT}${url}`)).status, 404, url);
  const small = createHandler(ROOT, { most: 10 }), tiny = http.createServer((req, res) => void small(Object.assign(req, { url: "/lieferung" }), res));
  await new Promise<void>((done) => tiny.listen(0, "127.0.0.1", done));
  const at = `http://127.0.0.1:${(tiny.address() as AddressInfo).port}`, answer = await realFetch(at, { method: "POST", headers: { Origin: at, "X-Figurenraum": "1" }, body: "x".repeat(50) });
  assert.deepEqual([answer.status, /delivery\.too-large/.test(await answer.text())], [413, true]);
  tiny.close();
});

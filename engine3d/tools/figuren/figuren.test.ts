import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { deliveryFiles, sha256, sumsOf } from "../../assets-src/kit/import/delivery.ts";
import { ROOT } from "../lib/alias.mjs";
import { adopt, write } from "./adopt.ts";
import { mergeFigure } from "./derive.ts";
import { openInbox } from "./inbox.ts";
import { refuseLinks } from "./oneFile.ts";
import { readZip } from "./zip.ts";

const ID = "unbekannte-person", QUELLE = path.join(ROOT, "assets-src", ID, "quelle");

/** Leeres Projekt auf Zeit und die Dateien der Lieferung. `put` schreibt anpassung.json. */
function project() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "figur-")), own = path.join(root, "assets-src", ID, "anpassung.json");
  const put = (changes: object) => { fs.mkdirSync(path.dirname(own), { recursive: true }); fs.writeFileSync(own, JSON.stringify({ schemaVersion: 1, ...changes })); };
  return { root, put, files: Object.fromEntries(deliveryFiles(ID).map((n) => [n, fs.readFileSync(path.join(QUELLE, n))])), clean: () => fs.rmSync(root, { recursive: true, force: true }) };
}

/** Kleinstes ZIP: ein gepackter und ein gespeicherter Eintrag. */
function zip(files: [string, Buffer, boolean][]): Buffer {
  const body: Buffer[] = [], list: Buffer[] = [];
  let at = 0;
  for (const [name, data, pack] of files) {
    const packed = pack ? deflateRawSync(data) : data, local = Buffer.alloc(30), entry = Buffer.alloc(46), label = Buffer.from(name);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(label.length, 26);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(pack ? 8 : 0, 10); entry.writeUInt32LE(packed.length, 20); entry.writeUInt16LE(label.length, 28); entry.writeUInt32LE(at, 42);
    body.push(local, label, packed); list.push(entry, label); at += 30 + label.length + packed.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, ...list, end]);
}

test("FA-E-35: ZIP: gepackte und gespeicherte Einträge, Ordner fallen weg, anderes wird abgelehnt", () => {
  const files = readZip(zip([["figur/a.json", Buffer.from("eins ".repeat(50)), true], ["figur/", Buffer.alloc(0), false], ["b.json", Buffer.from("zwei"), false], ["c.txt", Buffer.from("drei"), false]]), ["a.json", "b.json"]);
  assert.deepEqual(Object.entries(files).map(([n, d]) => [n, Buffer.from(d).toString()]), [["a.json", "eins ".repeat(50)], ["b.json", "zwei"]]);
  assert.throws(() => readZip(new Uint8Array(200), []), /figure\.source-invalid/);
});

test("FA-E-35: ZIP: dieselbe Datei in zwei Ordnern bricht ab, bei Dateien, die nicht zur Lieferung gehören, stört es nicht", () => {
  const twice = (name: string) => zip([[`alt/${name}`, Buffer.from("alt"), false], [`neu/${name}`, Buffer.from("neu"), false]]);
  assert.throws(() => readZip(twice("figur.json"), ["figur.json"]), /figure\.source-invalid: figur\.json liegt mehrfach .*neu\/figur\.json/);
  assert.deepEqual(readZip(twice(".DS_Store"), ["figur.json"]), {});
});

/** GLB mit anderem JSON-Teil, sonst unverändert */
function relinked(glb: Uint8Array, change: (json: { buffers: object[]; images?: object[] }) => void): Buffer {
  const old = Buffer.from(glb), length = old.readUInt32LE(12), json = JSON.parse(old.subarray(20, 20 + length).toString()) as { buffers: object[] };
  change(json);
  let head = JSON.stringify(json);
  while (Buffer.byteLength(head) % 4) head += " ";
  const out = Buffer.concat([old.subarray(0, 20), Buffer.from(head), old.subarray(20 + length)]);
  out.writeUInt32LE(out.length, 8); out.writeUInt32LE(Buffer.byteLength(head), 12);
  return out;
}

test("FA-DEV-28: Verweist eine GLB auf andere Dateien, lehnt der Import sie ab, ohne etwas abzurufen", async (t) => {
  const { root, files, clean } = project(), name = `${ID}.glb`, asked = t.mock.method(globalThis, "fetch", () => Promise.reject(new Error("kein Abruf")));
  const adoptWith = (change: Parameters<typeof relinked>[1]) => adopt(root, ID, { ...files, [name]: relinked(files[name]!, change) }, "01.01.2027");
  try {
    await assert.rejects(adoptWith((j) => { j.buffers.push({ byteLength: 4, uri: "http://127.0.0.1:9/daten.bin" }); }), /figure\.source-invalid: unbekannte-person\.glb verweist auf eine andere Datei .*daten\.bin/);
    await assert.rejects(adoptWith((j) => { j.images = [{ uri: "haut.png" }]; }), /figure\.source-invalid: .*haut\.png/);
    assert.equal(asked.mock.callCount(), 0);
    assert.doesNotThrow(() => refuseLinks(name, relinked(files[name]!, (j) => { j.images = [{ uri: "data:image/png;base64,AA==" }]; })));
  } finally { clean(); }
});

test("FA-E-35: Zweiter Lauf schreibt nichts, eine neue Fassung nennt ihre Änderungen und lässt Handarbeit stehen", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "figur-")), box = path.join(root, "eingang", ID), spec = path.join(root, `world3d/figuren/${ID}.json`);
  try {
    fs.mkdirSync(box, { recursive: true });
    for (const name of deliveryFiles(ID)) fs.copyFileSync(path.join(QUELLE, name), path.join(box, name));
    const files = () => openInbox(path.join(root, "eingang")).get(ID)!(), first = await adopt(root, ID, files(), "01.01.2027");
    assert.deepEqual([first.state, first.writes.size], ["neu", 9]);
    write(root, first);
    const second = await adopt(root, ID, files(), "02.01.2027");
    assert.deepEqual([second.state, [...second.writes.keys()]], ["gleich", []]);
    const own = JSON.parse(fs.readFileSync(spec, "utf8")) as { look: { yaw: number }; acquaintance: object };
    own.look.yaw = 40; own.acquaintance = { ...own.acquaintance, met: { flag: "begruesst" } };
    fs.writeFileSync(spec, JSON.stringify(own));
    const edit = (name: string, from: string, to: string) => fs.writeFileSync(path.join(box, name), fs.readFileSync(path.join(box, name), "utf8").replace(from, to));
    edit("steckbrief.json", "#ffcf6b", "#112233"); edit("figur.json", '"yaw": 12', '"yaw": 15');
    const third = await adopt(root, ID, files(), "03.01.2027");
    assert.deepEqual([third.state, third.changes, third.kept], ["geändert", ["Leuchtfarbe #ffcf6b → #112233"], ["look"]]);
    write(root, third);
    const now = JSON.parse(fs.readFileSync(spec, "utf8")) as typeof own;
    assert.deepEqual([now.look.yaw, now.acquaintance], [40, { soul: "#112233", met: { flag: "begruesst" } }]);
    assert.match(fs.readFileSync(path.join(root, `assets-src/${ID}/quelle/HERKUNFT.md`), "utf8"), /03\.01\.2027/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("FA-E-35: Geänderte Neulieferung: anpassung.json bleibt unberührt und wirkt auf die neue Fassung", async () => {
  const id = "domus-lignum-hausmeister", from = path.join(ROOT, "assets-src", id), root = fs.mkdtempSync(path.join(os.tmpdir(), "figur-")), own = path.join(root, "assets-src", id, "anpassung.json");
  const files = Object.fromEntries(deliveryFiles(id).map((n) => [n, fs.readFileSync(path.join(from, "quelle", n))])), edit = (name: string, change: (json: Record<string, Record<string, unknown>>) => void) => { const json = JSON.parse(files[name].toString()) as Record<string, Record<string, unknown>>; change(json); return { ...files, [name]: Buffer.from(JSON.stringify(json)) }; };
  try {
    write(root, await adopt(root, id, files, "01.01.2027"));
    const hand = JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(from, "anpassung.json"), "utf8")) as object, parts: { reisig: { separate: true, why: "Probe" } }, gait: { timing: { release: 0.57 }, why: "Probe" } });
    fs.writeFileSync(own, hand);
    const next = await adopt(root, id, edit("materialien.json", (m) => { m.reisig.color = "#123456"; }), "02.01.2027");
    write(root, next);
    assert.deepEqual([next.state, next.changes.length, fs.readFileSync(own, "utf8") === hand], ["geändert", 1, true]);
    assert.match(next.changes[0], /Farbe reisig .* → #123456/);
    assert.deepEqual([next.plan.nets.find((n) => n.parts.includes("reisig"))!.parts, next.plan.gait!.timing!.release, next.plan.lifts.length], [["reisig"], 0.57, 5]);
    // Nennt die Handarbeit ein Teil, das es nicht mehr gibt, fällt es auf, statt still zu verschwinden
    fs.writeFileSync(own, JSON.stringify({ schemaVersion: 1, parts: { besen: { why: "Probe" } } }));
    await assert.rejects(adopt(root, id, files, "03.01.2027"), /figure\.override-unused: .*besen/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("FA-E-35: Name, Textfarbe und Schleife aus anpassung.json gehen vor und überleben eine neue Lieferung", async () => {
  const { root, files, put, clean } = project(), content = (name: string) => JSON.parse(fs.readFileSync(path.join(root, "assets-src", ID, "inhalt", name), "utf8")) as Record<string, unknown> & Record<string, { loop: boolean }>;
  try {
    write(root, await adopt(root, ID, files, "01.01.2027"));
    assert.deepEqual([content("character.json").name, content("character.json").textColor, content("animations.json").winken.loop], ["Unbekannte Person", "#ffcf6b", false]);
    put({ character: { name: "Fremde", unknown: { name: "Eisen", until: { flag: "fremde.vorgestellt" } }, textColor: "#ffffff", loop: { winken: true, talk: false }, why: "Probe" } });
    // Ohne die Lieferung: Der Ordner der Figur im Projekt genügt
    const again = await adopt(root, ID, openInbox(path.join(root, "assets-src", ID)).get(ID)!(), "02.01.2027");
    assert.deepEqual([again.state, [...again.writes.keys()].sort()], ["gleich", [`assets-src/${ID}/inhalt/animations.json`, `assets-src/${ID}/inhalt/character.json`]]);
    write(root, again);
    const next = { ...files, "steckbrief.json": Buffer.from(files["steckbrief.json"].toString().replace("Unbekannte Person", "Jemand").replace("#ffcf6b", "#112233")) };
    write(root, await adopt(root, ID, next, "03.01.2027"));
    const { winken, talk, idle } = content("animations.json");
    assert.deepEqual([content("character.json").name, content("character.json").textColor, winken.loop, talk.loop, idle.loop], ["Fremde", "#ffffff", true, false, true]);
    assert.deepEqual(content("character.json").unknown, { name: "Eisen", until: { flag: "fremde.vorgestellt" } }, "FA-E-48: Ersatzname");
    put({ character: { loop: { winke: true }, why: "Tippfehler" } });
    await assert.rejects(adopt(root, ID, next, "04.01.2027"), /figure\.override-unused: .*character\.loop winke/);
    put({ character: { name: "ohne Begründung" } });
    await assert.rejects(adopt(root, ID, next, "04.01.2027"), /figure\.source-invalid: anpassung\.json: character\.why/);
  } finally { clean(); }
});

test("FA-E-35: soul von Hand bleibt und wird genannt, ein geändertes reach in anpassung.json greift", async () => {
  const { root, files, put, clean } = project(), file = path.join(root, `world3d/figuren/${ID}.json`), read = () => JSON.parse(fs.readFileSync(file, "utf8")) as { reach?: string; acquaintance: { soul: string } };
  try {
    put({ reach: "l" });
    write(root, await adopt(root, ID, files, "01.01.2027"));
    fs.writeFileSync(file, JSON.stringify({ ...read(), acquaintance: { soul: "leuchten-gruen" } }));
    put({ reach: "r" });
    const next = await adopt(root, ID, { ...files, "steckbrief.json": Buffer.from(files["steckbrief.json"].toString().replace("#ffcf6b", "#112233")) }, "02.01.2027");
    write(root, next);
    assert.deepEqual([next.kept, read().reach, read().acquaintance.soul], [["acquaintance.soul"], "r", "leuchten-gruen"]);
    // Gestrichen: Die Hand bleibt, aber der Lauf nennt sie
    put({});
    assert.deepEqual((await adopt(root, ID, files, "03.01.2027")).kept, ["acquaintance.soul", "reach"]);
  } finally { clean(); }
});

test("FA-E-35: Eine neue Lieferung ändert in HERKUNFT.md nur Datum, Summen und Überschrift, Ergänzungen bleiben", async () => {
  const { root, files, clean } = project(), file = path.join(root, `assets-src/${ID}/quelle/HERKUNFT.md`), names = deliveryFiles(ID);
  try {
    write(root, await adopt(root, ID, files, "01.01.2027"));
    const byHand = fs.readFileSync(file, "utf8").replace("Gelieferte Figur, unverändert", "Gelieferte Figur von Ada, der Autorin der Figur. Unverändert") + "\nNotiz am Ende.\n";
    fs.writeFileSync(file, byHand);
    const next = { ...files, "steckbrief.json": Buffer.from(files["steckbrief.json"].toString().replace("Unbekannte Person", "Jemand")) };
    write(root, await adopt(root, ID, next, "02.01.2027"));
    const text = fs.readFileSync(file, "utf8");
    assert.equal(text, byHand.replace("# Herkunft: Unbekannte Person", "# Herkunft: Jemand").replace("01.01.2027", "02.01.2027").replace(sha256(files["steckbrief.json"]), sha256(next["steckbrief.json"])));
    assert.deepEqual([...sumsOf(text)], names.map((n) => [n, sha256((next as Record<string, Buffer>)[n])]));
    // Fehlt eine Summe, wird die Datei nicht still ersetzt
    fs.writeFileSync(file, text.replace(/^\| `figur\.json`.*$/m, ""));
    await assert.rejects(adopt(root, ID, files, "03.01.2027"), /figure\.source-invalid: HERKUNFT\.md .*figur\.json/);
  } finally { clean(); }
});

test("FA-E-35: Unbekannte Angaben in der Begleitdatei fallen auf", () => {
  assert.throws(() => mergeFigure({ schemaVersion: 1, id: "x" }, { height: 1 }));
  assert.throws(() => openInbox(path.join(ROOT, "gibt-es-nicht")), /figure\.source-missing/);
});

test("FA-E-35: Ein eigenes Asset überschreibt der Import nicht, mit --alle übergeht er es und macht weiter", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "figur-")), box = path.join(root, "eingang"), index = path.join(root, "assets-src", ID, "index.ts"), files = Object.fromEntries(deliveryFiles(ID).map((n) => [n, fs.readFileSync(path.join(QUELLE, n))]));
  const run = (...args: string[]) => { const { status, stdout, stderr } = spawnSync(process.execPath, ["--import", "./tools/lib/alias.mjs", "tools/figuren/run.ts", box, "--nur-pruefen", ...args], { cwd: ROOT, encoding: "utf8" }); return { status, text: stdout + stderr }; };
  try {
    fs.mkdirSync(path.dirname(index), { recursive: true });
    fs.writeFileSync(index, "export default eigenes;\n");
    await assert.rejects(adopt(root, ID, files, "01.01.2027"), /figure\.own-asset: .*unbekannte-person/);
    // Die erzeugte Zeile gilt auch mit Windows-Zeilenenden als übernommen
    fs.writeFileSync(index, fs.readFileSync(path.join(ROOT, "assets-src", ID, "index.ts"), "utf8").replace(/\r?\n/g, "\r\n"));
    assert.equal((await adopt(root, ID, files, "01.01.2027")).state, "neu");
    // Mit eigenen Clips und Teilen bleibt sie eine Lieferung, und der Import lässt ihre Zeile stehen
    fs.writeFileSync(index, `import { mehr } from "./mehr.ts";\n\nexport default await importedFigure("${ID}", { extend: mehr });\n`);
    fs.writeFileSync(path.join(path.dirname(index), "mehr.ts"), "export const mehr = (source) => ({ source });\n");
    assert.equal((await adopt(root, ID, files, "01.01.2027")).writes.has(`assets-src/${ID}/index.ts`), false);
    for (const id of [ID, "vita"]) { fs.mkdirSync(path.join(box, id), { recursive: true }); for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(box, id, name.replace(ID, id)), data); }
    const all = run("--alle"), one = run("vita");
    assert.equal(all.status, 0, all.text);
    assert.match(all.text, /übergangen vita: /);
    assert.match(all.text, /gleich +unbekannte-person: /);
    assert.equal(one.status, 1, one.text);
    assert.match(one.text, /FEHLER +vita: figure\.own-asset/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

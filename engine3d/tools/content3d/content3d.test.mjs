// Prüfungen des abgeleiteten Inhalts (inhalt.md, „Tests“): derive, abweichungen, validate, walkthrough.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { ROOT } from "../lib/alias.mjs";
import { compareTrees, DeriveError, deriveContent, hotspotLine, isKept, locate, readInputs, readTree } from "./derive.mjs";
import { formatJson } from "./formatJson.mjs";
import { playContentDir, playWalkthrough } from "../../../tools/content/demoPlay.mjs";
import { readContent } from "../../../tools/content/readContent.mjs";
import { validateDir } from "../../../tools/content/validate.mjs";

const dir = path.join(ROOT, "content3d");
const inputs = readInputs(ROOT);
const actual = readTree(dir);

test("FA-E-38: derive: content3d/ entspricht einem frischen Lauf", () => {
  const diff = compareTrees(deriveContent(inputs), actual);
  assert.ok(diff.length === 0, `content3d/ weicht ab. Nicht von Hand ändern: overlay.json oder grundriss.json anpassen, dann „npm run content3d“.\n${diff.join("\n")}`);
});

/** Felder, die der Grundriss setzt, je Ordner. Alles andere muss in overlay.json stehen. */
const GEOMETRY = {
  rooms: [
    /^(walkable|depth|spawns)(\.|\[|$)/, /^layers\.[^.]+\.baseline$/, /^hotspots\.[^.]+\.(walkTo\.[xy]|facing)$/,
    /^(items|characters)\[\d+\]\.(x|y|facing|walkTo\.[xy])$/,
  ],
  cutscenes: [/^steps\[\d+\]\.[xy]$/],
  rounds: [/^(path\[\d+\]|tasks\.[^.]+)\.(x|y|facing|walkTo(\.[xy])?)$/, /^figures\[\d+\]\.zone\.(x|y|radius)$/],
};
const isGeometry = (file, at) => (GEOMETRY[file.split("/")[0]] ?? []).some((g) => g.test(at));

/** Alle abweichenden Blätter als „pfad: alt → neu“. */
function differences(a, b, at = "") {
  if (isDeepStrictEqual(a, b)) return [];
  const isNode = (v) => v !== null && typeof v === "object";
  if (!isNode(a) || !isNode(b) || Array.isArray(a) !== Array.isArray(b)) return [{ at, text: `${at}: ${JSON.stringify(a)} → ${JSON.stringify(b)}` }];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) =>
    differences(a[k], b[k], Array.isArray(a) ? `${at}[${k}]` : at ? `${at}.${k}` : k));
}

/** Nimmt die Einträge aus overlay.json zurück. Bewusst ohne deriveContent, damit ein Fehler dort hier auffällt. */
function undoOverlay(file, json) {
  const of = (list) => list.filter((e) => e.datei === file);
  for (const { id, hotspot } of of(inputs.overlay.hotspotsNeu)) {
    assert.deepEqual(differences(hotspot, json.hotspots[id], `hotspots.${id}`).filter((d) => !isGeometry(file, d.at)), [], `${file}: „${id}“ steht nicht wie in overlay.json`);
    delete json.hotspots[id];
  }
  for (const { pfad, neu } of of(inputs.overlay.einfuegen).reverse()) {
    const { parent, key } = locate(json, file, pfad);
    assert.deepEqual(parent.splice(key, neu.length), neu, `${file} ${pfad}: eingefügte Schritte stehen nicht wie in overlay.json`);
  }
  for (const [list, start] of [[of(inputs.overlay.anhaengen), (l, n) => l.length - n], [of(inputs.overlay.voranstellen), () => 0]]) {
    for (const { pfad, neu } of list) {
      const { parent, key } = locate(json, file, pfad);
      const removed = parent[key].splice(start(parent[key], neu.length), neu.length);
      // Den Platz einer ergänzten Figur setzt der Grundriss, wie bei allen anderen.
      assert.deepEqual(differences(neu, removed, pfad).filter((d) => !isGeometry(file, d.at)), [], `${file} ${pfad}: Ergänztes steht nicht wie in overlay.json`);
    }
  }
  for (const { pfad, alt, neu } of of(inputs.overlay.ersetzen)) {
    const { parent, key } = locate(json, file, pfad);
    assert.deepEqual(parent[key], neu, `${file} ${pfad}: weicht von „neu“ in overlay.json ab`);
    parent[key] = alt;
  }
  return json;
}

/** Eine Zeichnung ohne die Rechtecke der ergänzten Hotspots. */
function undoShapes(file, text) {
  for (const { datei, id, form } of inputs.overlay.hotspotsNeu) {
    if (datei.replace(/json$/, "svg") !== file) continue;
    const line = hotspotLine(id, form);
    assert.equal(text.split(line).length, 2, `${file}: Form von „${id}“ steht nicht genau einmal da`);
    text = text.replace(line, "");
  }
  return text;
}

test("FA-E-38: abweichungen: jeder Unterschied zur Demo ist Geometrie oder steht in overlay.json", () => {
  const unexplained = [];
  for (const [file, text] of actual) {
    const added = inputs.own.get(file);
    const original = inputs.source.get(file);
    if (added !== undefined) assert.equal(text, file.endsWith(".json") ? formatJson(JSON.parse(added)) : added, `${file}: weicht von eigene/ ab`);
    else if (original === undefined) unexplained.push(`${file}: gibt es weder in der Demo noch unter eigene/`);
    else if (!file.endsWith(".json")) assert.ok(undoShapes(file, text) === original, `${file}: muss bis auf ergänzte Hotspots unverändert aus der Demo kommen`);
    else {
      const rest = differences(JSON.parse(original), undoOverlay(file, JSON.parse(text)));
      unexplained.push(...rest.filter((d) => !isGeometry(file, d.at)).map((d) => `${file} ${d.text}`));
    }
  }
  for (const file of inputs.source.keys()) if (isKept(file, inputs.overlay.behalten) && !actual.has(file)) unexplained.push(`${file}: fehlt in content3d/`);
  assert.deepEqual(unexplained, []);
});

test("FA-E-38: validate: der Prüfer der Engine meldet 0 Fehler", () => {
  assert.deepEqual(validateDir(dir), { errors: [], warnings: [], count: 55 });
});

const codes = (result) => result.errors.map((e) => e.code);

test("FA-E-38: walkthrough: der Hauptweg ist der originale und endet mit endGame und vier Siegeln, einziger Fehler ist die Höchstmenge", () => {
  assert.equal(actual.get("walkthrough.json"), formatJson(JSON.parse(inputs.source.get("walkthrough.json"))));
  const result = playContentDir(dir);
  assert.equal(result.failure, undefined);
  assert.equal(result.ended, true);
  assert.deepEqual(codes(result), ["inventory.quest-limit"]);
  assert.equal(result.state.inventory.siegel, 4);
});

test("FA-E-38: walkthrough: der Nebenweg ohne Funkenpulver, Presse zuletzt, endet mit dem kleinen Feuerwerk und ohne Fehlerereignis", () => {
  const steps = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/content3d/nebenweg.json"), "utf8"));
  const result = playWalkthrough(readContent(dir).files, steps);
  assert.equal(result.failure, undefined);
  assert.equal(result.ended, true);
  assert.deepEqual(codes(result), []);
  assert.ok([...result.state.flags].includes("foyer.feuerwerk-klein"));
  assert.equal(result.state.inventory.siegel, 4);
});

test("FA-E-65: walkthrough: der Nebenweg wartet, bis die Sanduhr am Museumsschild abgelaufen ist", () => {
  const { steps } = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/content3d/nebenweg.json"), "utf8")), at = steps.findIndex((s) => s.do === "wait");
  const clock = (count) => { const { flags } = playWalkthrough(readContent(dir).files, { schemaVersion: 1, steps: steps.slice(0, count) }).state; return ["on", "10"].filter((name) => flags.includes(`clock.schild.${name}`)); };
  assert.deepEqual([clock(at), clock(at + 1)], [["on"], ["10"]]);
});

test("FA-E-38: walkthrough: Ausflug ins Gemälde und zurück, beim zweiten Mal kürzer, ohne Fehlerereignis", () => {
  const act = (verb, target) => ({ do: "interact", target, verb }), use = (target) => act("use", target);
  const trip = [use("hotspot-gemaelde"), ...["vorn", "mitte"].flatMap((w) => ["look", "talk"].map((v) => act(v, `hotspot-wanderer-${w}`)))];
  const play = (steps) => playWalkthrough(readContent(dir).files, { schemaVersion: 1, steps: [{ do: "exit", target: "hotspot-tuer-galerie" }, ...steps] });
  const inside = play(trip), back = play([...trip, use("hotspot-rahmen-rueckseite"), use("hotspot-gemaelde"), use("hotspot-rahmen-rueckseite")]);
  // Alle Schritte gelingen, es fehlt nur das Ende des Spiels.
  for (const r of [inside, back]) assert.deepEqual([r.failure.message, codes(r)], ["Nach dem letzten Schritt ist das Spiel nicht beendet (kein endGame), Raum „galerie“", []]);
  assert.ok(inside.state.player.y < -1000 && back.state.player.y > 200, `${inside.state.player.y}, ${back.state.player.y}`);
  assert.deepEqual(["galerie.im-bild-gewesen", "galerie.farbe-am-schuh"].map((f) => [...back.state.flags].includes(f)), [true, true]);
});

test("FA-E-38: walkthrough: ohne Huberts Erlaubnis bleibt die Tür zu", () => {
  const steps = [{ do: "exit", target: "hotspot-tuer-maschinenraum" }];
  const result = playWalkthrough(readContent(dir).files, { schemaVersion: 1, steps });
  assert.equal(result.state.room, "foyer");
  assert.equal(result.failure.code, "walkthrough.unsolvable");
});

test("FA-E-38: derive: eine Quelle mit Windows-Zeilenenden ergibt dasselbe wie eine mit LF", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inhalt-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const read = (text) => { fs.writeFileSync(path.join(dir, "room.svg"), text); return readTree(dir); };
  assert.deepEqual(read("<svg>\r\n</svg>\r\n"), read("<svg>\n</svg>\n"));
});

test("FA-E-38: derive: ein ergänzter Hotspot steht in room.json und room.svg, sonst ändert sich nichts", () => {
  const { overlay, plan } = structuredClone({ overlay: inputs.overlay, plan: inputs.plan }), datei = "rooms/werkstatt/room.json", svg = "rooms/werkstatt/room.svg", form = { x: 1, y: 2, width: 3, height: 4 };
  overlay.hotspotsNeu.push({ datei, id: "hotspot-probe", form, hotspot: { name: "Probe", walkTo: { x: 0, y: 0 }, facing: "front", verbs: { look: [{ type: "say", text: "Da." }] } } });
  plan.werkstatt.hotspots["hotspot-probe"] = { walkTo: [700, 800], facing: "left" };
  const files = deriveContent({ ...inputs, overlay, plan }), probe = JSON.parse(files.get(datei)).hotspots["hotspot-probe"];
  assert.deepEqual([probe.walkTo, probe.facing, probe.name], [{ x: 700, y: 800 }, "left", "Probe"]);
  assert.match(files.get(svg).split('<g id="hotspots">')[1], /<rect id="hotspot-probe" x="1" y="2" width="3" height="4"/);
  assert.equal(files.get(svg).replace(hotspotLine("hotspot-probe", form), ""), actual.get(svg));
  assert.deepEqual([...files].filter(([f, t]) => t !== actual.get(f)).map(([f]) => f), [datei, svg]);
});

test("FA-E-38: derive bricht mit Code ab, wenn Original oder Grundriss nicht passen", () => {
  const run = (change, own) => {
    const copy = structuredClone({ overlay: inputs.overlay, plan: inputs.plan });
    change(copy);
    return () => deriveContent({ source: inputs.source, own, ...copy });
  };
  const code = (c) => (e) => e instanceof DeriveError && e.code === c;
  assert.throws(run((c) => (c.overlay.ersetzen[3].alt += "x")), code("overlay.alt-mismatch"));
  assert.throws(run((c) => (c.overlay.ersetzen[3].pfad = "hotspots.hotspot-tor.name")), code("overlay.path-missing"));
  assert.throws(run((c) => (c.overlay.ersetzen[3].datei = "rooms/keller/room.json")), code("overlay.file-missing"));
  const added = { datei: "rooms/galerie/room.json", id: "hotspot-probe", hotspot: { verbs: {} }, form: { x: 0, y: 0, width: 1, height: 1 } };
  assert.throws(run((c) => c.overlay.hotspotsNeu.push({ ...added, id: "hotspot-bueste" })), code("overlay.hotspot-exists"));
  assert.throws(run((c) => c.overlay.hotspotsNeu.push(added, added)), code("overlay.hotspot-exists"));
  assert.throws(run((c) => c.overlay.hotspotsNeu.push({ ...added, datei: "rooms/keller/room.json" })), code("overlay.file-missing"));
  assert.throws(run((c) => c.overlay.hotspotsNeu.push(added)), code("grundriss.missing"));
  assert.throws(run((c) => delete c.plan.werkstatt.hotspots["hotspot-fass"]), code("grundriss.missing"));
  assert.throws(run((c) => delete c.plan.werkstatt.items.oelkanne), code("grundriss.missing"));
  assert.throws(run((c) => Object.values(c.plan.sequenzen)[0].walkTo.pop()), code("grundriss.sequence-mismatch"));
  assert.throws(run((c) => delete c.plan.sequenzen[Object.keys(c.plan.sequenzen)[0]]), code("grundriss.sequence-mismatch"));
  assert.throws(() => deriveContent({ ...inputs, own: new Map([["characters/lio/character.json", "{}"]]) }), code("overlay.file-exists"));
  assert.throws(run((c) => (c.plan.sequenzen.erfunden = { walkTo: [] })), code("grundriss.unknown"));
  assert.throws(run((c) => delete c.plan.runden.probegang, inputs.own), code("grundriss.missing"));
  assert.throws(run((c) => delete c.plan.runden.probegang.plaetze.kessel, inputs.own), code("grundriss.missing"));
  assert.throws(run((c) => (c.plan.runden.probegang.kreise = { kolben: { at: [0, 0], radius: 1 } }), inputs.own), code("grundriss.unknown"));
  assert.throws(run((c) => (c.plan.runden.erfunden = { plaetze: {} }), inputs.own), code("grundriss.unknown"));
  assert.throws(run((c) => (c.plan.maschinenraum.characters.hubert = { at: [0, 0] })), code("grundriss.unknown"));
});

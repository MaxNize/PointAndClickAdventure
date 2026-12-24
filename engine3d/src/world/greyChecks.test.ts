// Prüfung der Graukästen, je Regel eine fehlerhafte Datei. Dazu der Prüfschritt mit einem Raum, den nur Daten beschreiben.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import roomStep from "../../tools/check/steps/room3d.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { checkGrey, greyHome } from "./greyChecks.ts";
import { hotspotAsset } from "./greybox.ts";
import { formatIssue } from "./issues.ts";
import { composeRooms } from "./room3d.ts";
import { checkRoom, type CheckOptions } from "./roomChecks.ts";
import { content, worlds } from "./testWorld.ts";

const def = { id: "keller", hotspots: { "hotspot-fass": {}, "hotspot-kiste": {}, "hotspot-tuer": { exit: {} } }, parts: { "fass-offen": {} } } as unknown as Room;
const box = { box: [1, 1, 1], at: [0, 0.5, 0] };
const FASS = { id: "fass", grey: [{ ...box, hotspot: "hotspot-fass" }, { ...box, part: "fass-offen" }] }, KISTE = { id: "kiste", grey: [{ ...box, hotspot: "hotspot-kiste" }] };
const hotspots = Object.fromEntries(Object.keys(def.hotspots!).map((h) => [h, { node: `hotspot:${h}` }]));
function keller(assets: object[], more: object = {}) {
  const { rooms, issues } = composeRooms({ "world3d/keller/base.json": { schemaVersion: 1, id: "keller", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets, hotspots, doors: { "hotspot-tuer": { asset: "tuer", leaf: -100 } }, ...more } });
  assert.deepEqual(issues, []);
  return rooms.get("keller")!;
}
const check = (assets: object[], options?: CheckOptions) => checkGrey(keller(assets), def, options).map(formatIssue);
const built = (more: Record<string, string[]>) => ({ nodes: new Map(Object.entries(more)) });

test("FA-E-40: jeder Hotspot hat einen Kasten oder ein gebautes Asset, Türen brauchen keins von beiden", () => {
  assert.deepEqual(check([FASS, KISTE]), []);
  assert.deepEqual(check([FASS, { id: "kiste" }], built({ kiste: ["hotspot:hotspot-kiste"] })), []);
  assert.deepEqual(check([FASS, { id: "kiste" }]), [
    "world3d/keller/base.json › hotspots.hotspot-kiste: Klickkörper „hotspot:hotspot-kiste“ gibt es weder in einem Graukasten noch in einem gebauten Asset, erwartet unter „grey“ eines Assets { \"box\": […], \"at\": […], \"hotspot\": \"hotspot-kiste\" } (room3d.grey-missing)",
  ]);
});

test("FA-E-40: Hotspots und Raumteile in „grey“ müssen in room.json stehen, die Meldung nennt den nächsten Namen", () => {
  const found = check([FASS, { ...KISTE, grey: [...KISTE.grey, { ...box, hotspot: "hotspot-kist" }, { ...box, part: "fas-offen" }] }]);
  assert.deepEqual(found, [
    "world3d/keller/base.json › assets[1].grey[1].hotspot: „hotspot-kist“ gibt es in room.json nicht. Meintest du „hotspot-kiste“? (room3d.hotspot-unknown)",
    "world3d/keller/base.json › assets[1].grey[2].part: „fas-offen“ ist kein data-part von „keller“. Meintest du „fass-offen“? (room3d.part-unknown)",
  ]);
});

test("FA-E-40: die Kästen eines Hotspots stehen in einem Asset, sonst wäre nur eines davon anzuklicken", () => {
  const twice = { id: "deckel", grey: KISTE.grey };
  assert.match(check([FASS, KISTE, twice])[0]!, /in mehreren Assets: kiste, deckel\. .*\(room3d\.node-ambiguous\)$/);
  assert.match(check([FASS, KISTE, { id: "deckel" }], built({ deckel: ["hotspot:hotspot-kiste"] }))[0]!, /deckel, kiste\. .*\(room3d\.node-ambiguous\)$/);
});

test("FA-E-40: ersetzt ein Modell den Kasten, muss es den Klickkörper mitbringen", () => {
  const room = keller([FASS, KISTE, { id: "tuer" }]), options = { ...built({ fass: ["hotspot:hotspot-fass"], kiste: ["part:deckel"] }), hotspotAsset: (h: string) => greyHome(room.room, h) };
  assert.deepEqual(checkGrey(room, def, built({ kiste: ["part:deckel"] })), []);
  const codes = checkRoom(room, def, options).filter((i) => i.level === "error").map(formatIssue);
  assert.equal(codes.length, 1);
  assert.match(codes[0]!, /^kiste\.glb: Klickkörper „hotspot:hotspot-kiste“ fehlt.*\(room3d\.node-missing\)$/);
});

test("FA-E-40: die fünf Räume der Demo haben ihre Kästen im Code und melden nichts", () => {
  for (const [id, room] of worlds) assert.deepEqual(checkGrey({ room, origins: new Map() }, content.rooms.get(id)!.def, { hotspotAsset: (h) => hotspotAsset(id, h) }), [], id);
});

test("FA-E-40: der Prüfschritt sieht auch unter „grey“ nach", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "grau-")), file = path.join(dir, "world3d/werkstatt/base.json");
  t.after(() => fs.rmSync(dir, { recursive: true }));
  for (const d of ["content3d", "world3d"]) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
  assert.deepEqual((await roomStep.run({ root: dir })).errors, []);
  const base = JSON.parse(fs.readFileSync(file, "utf8"));
  base.assets[0].grey = [{ ...box, hotspot: "hotspot-fas" }];
  fs.writeFileSync(file, JSON.stringify(base));
  const { errors } = await roomStep.run({ root: dir });
  assert.equal(errors.length, 1);
  assert.match(errors[0]!, /assets\[0\]\.grey\[0\]\.hotspot: .*Meintest du „hotspot-fass“\? \(room3d\.hotspot-unknown\)$/);
});

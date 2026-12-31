import assert from "node:assert/strict";
import { test } from "node:test";
import { validateContent } from "@engine/core/content/validate.ts";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { ROOT } from "../../../tools/lib/alias.mjs";
import { readWorld } from "../../../tools/world3d/readWorld.mjs";
import { createSettings } from "../../app/settings.ts";
import { createRoomDrives } from "../../world/drives.ts";
import { composeRooms } from "../../world/room3d.ts";
import type { Passage } from "../../world/passageSchema.ts";
import type { Room3D } from "../../world/schema.ts";
import { checkCues, cueFor, interactionNames, ownerOf, passed, planRoom } from "./cues.ts";
import { doorSound } from "./hearing.ts";
import { CEILING, KNEE, softLimit } from "./mixer.ts";
import { isMuteKey, keepSettings, loudness, readSaved, SOUND_STORE } from "./store.ts";

const { content } = validateContent(readContent(`${ROOT}content3d`).files);
const { rooms } = composeRooms(readWorld(ROOT).files);
const known = { cutscenes: [...content.cutscenes.keys()], animations: [...content.characters.values()].flatMap((c) => Object.keys((c as { animations?: object }).animations ?? {})), items: [...content.items.keys()] };

test("FA-E-36: sounds.json nennt nur Bausteine, die es gibt, und nichts, was nie erklingt", () => {
  for (const [id, { room }] of rooms) assert.deepEqual(checkCues(room, content.rooms.get(id)!.def, known), [], id);
});

test("FA-E-36: die Prüfung findet Tippfehler und auseinanderlaufende Phasen", () => {
  const room = structuredClone(rooms.get("werkstatt")!.room) as Room3D;
  room.sounds["hotspot-spendr-use"] = { sound: "kurbel", gain: 1 };
  room.sounds.x = { sound: "stampfn", gain: 1 };
  room.phases["klang-presse"] = { part: "presse-laeuft", rpm: 40, upSec: 2.4, downSec: 3 };
  const found = checkCues(room, content.rooms.get("werkstatt")!.def, known).join("\n");
  for (const part of ["hotspot-spendr-use: erklingt nie", "„stampfn“ gibt es nicht", "„klang-presse“ und „presse“"]) assert.match(found, new RegExp(part));
});

test("FA-E-36: Stampfen sitzt auf Phase 0,28, die Uhr tickt zweimal je Sekunde", () => {
  const { room } = rooms.get("werkstatt")!, drives = createRoomDrives(room, content.rooms.get("werkstatt")!.def), cues = planRoom(room);
  drives.sync({ flags: new Set(["werkstatt.presse-repariert"]), inventory: new Map() }, { snap: true });
  const hits = new Map<string, number[]>();
  const turns = (phase: string) => drives.phase(phase).turns;
  for (let i = 0; i < 60 * 16; i++) {
    const before = new Map(cues.timed.map((c) => [c.key, turns(c.def.phase!)]));
    drives.update(1 / 60);
    for (const c of cues.timed) if (c.def.at!.some((at) => passed(before.get(c.key)!, turns(c.def.phase!), at))) hits.set(c.key, [...(hits.get(c.key) ?? []), turns(c.def.phase!) % 1]);
  }
  assert.equal(hits.get("stampfen")!.length, 10);
  for (const at of hits.get("stampfen")!) assert.ok(at >= 0.28 && at < 0.28 + 37.5 / 3600 + 1e-6, `Schlag bei ${at}`);
  assert.equal(hits.get("uhr-tick")!.length + hits.get("uhr-tack")!.length, 32);
});

test("FA-E-36: der genaueste Zuruf gewinnt, die längste Asset-ID auch", () => {
  const cues = planRoom(rooms.get("werkstatt")!.room);
  assert.equal(cueFor(cues, ...interactionNames("hotspot-siegelpresse", "zahnrad"))?.key, "hotspot-siegelpresse-zahnrad");
  assert.equal(cueFor(cues, ...interactionNames("hotspot-siegelpresse", "open")), undefined);
  assert.equal(ownerOf("uhr-tick", ["uhr", "uhrwerkvogel"]), "uhr");
  assert.equal(ownerOf("tuerbogen-knarrt", ["tuer", "tuerbogen"]), "tuerbogen");
});

test("FA-E-36: An der Tür klingt es bei der Fahrt auf und zu, beim Schnitt nur zu, auch im Dunkeln nach einer Abblende, mit „Bewegung verringern“ genauso, sonst gar nicht", () => {
  const all = new Map([...rooms].map(([id, { room }]) => [id, room])), { foyer, werkstatt } = Object.fromEntries(all) as Record<string, Room3D>;
  const doors = (room: Room3D, more: object) => ({ ...room, doors: Object.fromEntries(Object.entries(room.doors).map(([h, d]) => [h, { ...d, ...more }])) });
  const closing = { open: false }, cut = { ...closing, how: "schnitt" };
  const heard = (here: object, there: object, way?: Passage, to = "werkstatt", from = "foyer", calm = false) => {
    const worlds = new Map([...all, ["foyer", doors(foyer!, here)], ["werkstatt", doors(werkstatt!, there)]]);
    return (["start", "threshold", "end"] as const).map((phase) => doorSound(worlds, { phase, from, to, ...(way && { passage: way }) }, calm) ?? "");
  };
  const schnitt: Passage = { how: "schnitt" }, none = ["", "", ""];
  assert.deepEqual(heard(closing, closing), ["tuer-auf", "", "tuer-zu"], "Fahrt");
  assert.deepEqual(heard(cut, closing, schnitt), ["", "", "tuer-zu"], "Türschnitt");
  assert.deepEqual([heard(closing, closing, schnitt), heard(closing, cut, schnitt)], [["", "", "tuer-zu"], ["", "", "tuer-zu"]], "Schnitt nach einer Abblende, die Tür selbst nennt kein `how`");
  const blende: Passage = { how: "blende", ms: 800 }, calm = (here: object, there: object, to?: string, from?: string) => heard(here, there, blende, to, from, true);
  assert.deepEqual(calm(closing, closing), ["tuer-auf", "", "tuer-zu"], "„Bewegung verringern“ statt der Fahrt");
  assert.deepEqual(calm(cut, closing), ["", "", "tuer-zu"], "„Bewegung verringern“ statt des Schnitts");
  assert.deepEqual(calm(closing, cut), ["tuer-auf", "", "tuer-zu"], "zurück durch dieselbe Tür");
  assert.deepEqual([calm({ open: true }, { open: true }), calm(closing, closing, "galerie", "werkstatt")], [none, none], "offener Durchgang, keine Tür");
  assert.deepEqual(heard(closing, closing, blende), none, "eine Blende, die `passages` nennt");
  assert.deepEqual([heard({ open: true }, { open: true }), heard({ ...cut, open: true }, { open: true }, schnitt)], [none, none], "steht immer offen");
  assert.deepEqual([heard(cut, cut, schnitt, "galerie", "werkstatt"), heard(cut, cut, schnitt, "foyer")], [none, none], "keine Tür, derselbe Raum");
});

test("FA-E-36: Begrenzung lässt Leises unverändert und bleibt unter 1", () => {
  assert.equal(softLimit(-KNEE), -KNEE);
  assert.equal(softLimit(0.3), 0.3);
  for (let x = 0; x < 4; x += 0.05) assert.ok(softLimit(x) <= CEILING && softLimit(x + 0.05) >= softLimit(x));
});

test("FA-E-36: Lautstärke, Musik und Stummschaltung überleben einen Neustart", () => {
  const disk = new Map<string, string>(), storage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) };
  const first = createSettings();
  keepSettings(first, storage);
  first.set({ volume: 0.35, music: false, muted: true });
  const second = createSettings();
  keepSettings(second, storage);
  assert.deepEqual([second.values.volume, second.values.music, second.values.muted], [0.35, false, true]);
  assert.equal(loudness(second.values), 0);
  assert.deepEqual(readSaved(`{"volume":7,"muted":"ja","music":true}`), { music: true });
  assert.deepEqual(readSaved("{kaputt"), {});
  disk.set(SOUND_STORE, "null");
  assert.doesNotThrow(() => keepSettings(createSettings(), storage));
  // Gesperrt: Es gibt gar keinen Speicher (app/graphicsStore.ts, browserStorage), die Wahl gilt nur für diese Sitzung.
  const locked = createSettings();
  assert.doesNotThrow(() => { keepSettings(locked, undefined); locked.set({ muted: true }); });
});

test("FA-E-36: M schaltet stumm, aber nicht in Eingabefeldern oder mit Strg", () => {
  const key = { key: "m", ctrlKey: false, altKey: false, metaKey: false, repeat: false, target: { tagName: "BODY" } };
  assert.ok(isMuteKey(key) && isMuteKey({ ...key, key: "M" }) && isMuteKey({ ...key, target: { tagName: "INPUT", type: "range" } }), "auch mit dem Fokus auf dem Lautstärkeregler");
  assert.ok(!isMuteKey({ ...key, ctrlKey: true }) && !isMuteKey({ ...key, target: { tagName: "INPUT" } }) && !isMuteKey({ ...key, repeat: true }));
});

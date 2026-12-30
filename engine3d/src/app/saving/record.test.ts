import assert from "node:assert/strict";
import test from "node:test";
import type { SavedState } from "@engine/core/schema/state.ts";
import { content } from "../../world/testWorld.ts";
import { fitState, unknownFlags } from "./fit.ts";
import { FORMAT, readRecord } from "./record.ts";
import { createSlots, SHORT_GAME_MS, slotKey } from "./slots.ts";
import { memoryStorage, recordOf } from "./testing.ts";

const spawn = Object.values(content.rooms.get("werkstatt")!.def.spawns)[0]!;
const STATE: SavedState = { schemaVersion: 1, room: "werkstatt", player: { x: spawn.x, y: spawn.y, facing: "left" }, inventory: [], flags: ["a.b"] };
const codeOf = (value: unknown) => { const read = readRecord(typeof value === "string" ? value : JSON.stringify(value), "demo"); return read.ok ? "ok" : read.error.code; };

test("FA-E-58: Beschädigte, ältere, neuere und fremde Stände tragen je ihren Code", () => {
  const good = recordOf(STATE);
  assert.equal(codeOf(good), "ok");
  for (const bad of ["", "{", "null", "[]", "3", { ...good, format: undefined }, { ...good, state: undefined }, { ...good, state: { ...STATE, room: 5 } }]) assert.equal(codeOf(bad), "stand.unreadable", JSON.stringify(bad));
  assert.equal(codeOf({ format: FORMAT + 1, ganzAnders: true }), "stand.newer");
  assert.equal(codeOf({ ...good, state: { ...STATE, schemaVersion: 2 } }), "stand.newer");
  for (const old of [{ ...good, format: FORMAT - 1 }, { ...good, state: { ...STATE, schemaVersion: 0 } }]) assert.equal(codeOf(old), "stand.older", JSON.stringify(old));
  assert.equal(codeOf({ ...good, format: FORMAT - 1, state: { ...STATE, schemaVersion: 2 } }), "stand.newer");
  assert.equal(codeOf({ ...good, game: "hauptspiel" }), "stand.other-game");
});

test("FA-E-58: Unbekannte Felder bleiben erhalten, fehlende Anzeige macht keinen Stand unbrauchbar", () => {
  const more = readRecord(JSON.stringify({ ...recordOf(STATE), neu: [1] }), "demo");
  assert.ok(more.ok);
  assert.deepEqual(more.record.neu, [1]);
  const bare = readRecord(JSON.stringify({ format: FORMAT, game: "demo", state: STATE, label: 3, playedMs: "lang" }), "demo");
  assert.ok(bare.ok);
  assert.deepEqual([bare.record.label, bare.record.playedMs, bare.record.run, bare.record.state], [{ chapter: "", place: "" }, 0, "", STATE]);
});

test("FA-E-94: Ein Kapitelanfang ist mit `opens` markiert. Ohne lädt jeder ältere Stand, kaputt lädt er nicht", () => {
  const read = readRecord(JSON.stringify({ ...recordOf(STATE), opens: true }), "demo"), old = readRecord(JSON.stringify(recordOf(STATE)), "demo");
  assert.deepEqual([read.ok && read.record.opens, old.ok && old.record.opens], [true, undefined]);
  for (const opens of ["true", 1, null, {}, false]) assert.equal(codeOf({ ...recordOf(STATE), opens }), "stand.unreadable", JSON.stringify(opens));
});

test("FA-E-58: Ein passender Stand bleibt, wie er ist, auch mit unbekanntem Flag", () => {
  const inventory = [...content.items].slice(0, 2).map(([item]) => ({ item, count: 1 })), state = { ...STATE, inventory };
  assert.deepEqual(fitState(content, state), { ok: true, state, lost: [] });
  assert.deepEqual(unknownFlags(content, STATE), ["a.b"]);
});

test("FA-E-58: Fehlt der Raum, geht Laden nicht. Gegenstände, Höchstmenge und Standort passen sich an", () => {
  const gone = fitState(content, { ...STATE, room: "abgerissen" });
  assert.equal(gone.ok || gone.error.code, "stand.room-gone");

  const [id, entry] = [...content.items][0]!, { def } = entry;
  const limited = { ...content, items: new Map(content.items).set(id, { ...entry, def: { ...def, maxCount: 1 } }) };
  const less = fitState(limited, { ...STATE, inventory: [{ item: "weg", count: 1 }, { item: id, count: 3 }] });
  assert.ok(less.ok);
  assert.deepEqual([less.state.inventory, less.lost], [[{ item: id, count: 1 }], ["weg", def.name]]);

  const outside = fitState(content, { ...STATE, player: { x: -9000, y: 9000, facing: "left" } });
  assert.ok(outside.ok);
  assert.deepEqual([outside.lost, outside.state.player.facing], [[], "left"]);
  assert.notEqual(outside.state.player.x, -9000);
});

const text = (room: string, game = "demo") => JSON.stringify({ ...recordOf({ ...STATE, room }), game });
const start = (texts: Record<string, string>, limit?: number) => {
  const storage = memoryStorage(Object.fromEntries(Object.entries(texts).map(([slot, t]) => [slotKey("demo", slot as "auto"), t])), limit);
  return { storage, slots: createSlots({ storage, game: "demo" }), at: (slot: string) => storage.map.get(slotKey("demo", slot as "auto")) };
};

test("FA-E-56: Der bisherige Stand liegt an seinem neuen Platz, bevor ihn ein anderer ersetzt", () => {
  const { slots, at } = start({ auto: text("foyer"), vorher: text("buehne") }), next = recordOf(STATE);
  assert.equal(slots.save(next, "raum"), undefined);
  assert.deepEqual([at("auto"), at("raum"), at("vorher")], [JSON.stringify(next), text("foyer"), text("buehne")]);
  assert.equal(slots.save(next), undefined);
  assert.equal(at("raum"), text("foyer"));
  assert.equal(slots.save(next, "vorher"), undefined);
  assert.equal(at("vorher"), JSON.stringify(next));
});

test("FA-E-58: Ein beschädigter Stand verdrängt keinen brauchbaren, ein neuerer bleibt Zeichen für Zeichen erhalten", () => {
  const newer = JSON.stringify({ format: FORMAT + 1, geheim: 1 }), kept = start({ auto: "{kaputt", vorher: text("buehne") }), moved = start({ auto: newer, vorher: text("buehne") }), only = start({ auto: "{kaputt" });
  for (const { slots } of [kept, moved, only]) assert.equal(slots.save(recordOf(STATE), "vorher"), undefined);
  assert.deepEqual([kept.at("vorher"), moved.at("vorher"), only.at("vorher")], [text("buehne"), newer, "{kaputt"]);
});

test("FA-E-56: Ein kurzes Spiel verdrängt in „vorher“ kein längeres, sonst gilt immer das letzte", () => {
  const played = (room: string, playedMs: number) => JSON.stringify({ ...recordOf({ ...STATE, room }), playedMs }), short = played("foyer", SHORT_GAME_MS - 1), long = played("buehne", SHORT_GAME_MS);
  const after = (auto: string, vorher: string, next = recordOf(STATE)) => { const g = start({ auto, vorher }); assert.equal(g.slots.save(next, "vorher"), undefined); assert.equal(g.at("auto"), JSON.stringify(next)); return g.at("vorher"); };
  assert.equal(after(short, long), long, "kurz gegen lang");
  assert.equal(after(long, played("galerie", SHORT_GAME_MS * 9)), long, "lang gegen länger");
  assert.equal(after(played("foyer", 2000), played("galerie", 1000)), played("foyer", 2000), "kurz gegen kürzer");
  assert.equal(after(played("foyer", 1000), played("galerie", 2000)), played("galerie", 2000), "kurz gegen etwas länger");
  assert.equal(after(short, "{kaputt"), short, "kurz gegen beschädigt");
  const newer = JSON.stringify({ format: FORMAT + 1 });
  assert.equal(after(short, newer), newer, "kurz gegen eine neuere Fassung");
  const older = JSON.stringify({ format: FORMAT - 1 });
  assert.deepEqual([after(short, older), after(older, long)], [older, older], "eine ältere Fassung ist nicht beschädigt");
  // Geladen aus `vorher`: Der lange Stand spielt in `auto` weiter und bleibt auch liegen, wie er war. Der kurze ist weg.
  assert.equal(after(short, long, { ...recordOf({ ...STATE, room: "buehne" }), playedMs: SHORT_GAME_MS + 1 }), long, "Tausch, kurz gegen lang");
  assert.equal(after(long, short, { ...recordOf(STATE), playedMs: SHORT_GAME_MS }), long, "Tausch, lang gegen kurz");
  // `raum` gehört zum laufenden Spiel, dort gilt immer der letzte.
  const g = start({ auto: short, raum: long });
  assert.equal(g.slots.save(recordOf(STATE), "raum"), undefined);
  assert.equal(g.at("raum"), short);
});

test("FA-E-56: Voller oder gesperrter Speicher meldet sich und verliert nichts", () => {
  const old = { auto: text("foyer"), vorher: "kurz" }, size = Object.entries(old).reduce((n, [slot, t]) => n + slotKey("demo", slot as "auto").length + t.length, 0);
  // Platz genau für das Alte: Der bisherige Stand passt nicht nach `vorher`, also bleibt er in `auto`, auch wenn der neue hineinpasste.
  const same = JSON.parse(old.auto) as ReturnType<typeof recordOf>, full = start(old, size), error = full.slots.save({ ...same, build: "" }, "vorher");
  assert.deepEqual([error?.code, error?.message.includes("voll"), full.at("auto"), full.at("vorher")], ["stand.storage", true, old.auto, old.vorher]);
  // Platz auch für `vorher`, aber nicht für einen größeren neuen Stand: Beides steht danach wieder wie zuvor.
  const tight = start(old, size + old.auto.length), big = { ...recordOf(STATE), extra: "x".repeat(400) };
  assert.equal(tight.slots.save(big, "vorher")?.code, "stand.storage");
  assert.deepEqual([tight.at("auto"), tight.at("vorher")], [old.auto, old.vorher]);
  // Für `raum` fehlt der Platz, der laufende Stand geht vor.
  assert.equal(start(old, size).slots.save(same, "raum"), undefined);

  const denied = () => { throw new Error("gesperrt"); };
  for (const storage of [undefined, { getItem: denied, setItem: denied, removeItem: denied }]) {
    const slots = createSlots({ storage, game: "demo" });
    assert.deepEqual([slots.read("auto"), slots.save(recordOf(STATE))?.message], [undefined, "Dieser Browser lässt kein Speichern zu."]);
  }
});

const played = (minutes: number, run = "a", room = "foyer") => ({ ...recordOf({ ...STATE, room }), run, playedMs: minutes * 60_000 });

test("FA-E-56: Was ein anderer Tab geschrieben hat, geht nach „vorher“, bevor dieser Tab es ersetzt, auch beim Raumwechsel", () => {
  for (const keep of [undefined, "raum"] as const) {
    const begun = JSON.stringify(played(10)), { storage, slots, at } = start({ auto: begun, vorher: JSON.stringify(played(90, "alt")) }), hour = JSON.stringify(played(70));
    assert.equal(slots.overtaken(), false);
    storage.setItem(slotKey("demo", "auto"), hour);
    assert.equal(slots.overtaken(), true);
    assert.equal(slots.save(played(11), keep), undefined);
    assert.deepEqual([slots.overtaken(), at("vorher"), at("raum")], [false, hour, keep && begun], "in raum gehört nur der eigene Stand");
  }
  // Lässt er sich nicht aufheben, bleibt er in `auto`.
  const auto = JSON.stringify(played(10)), hour = JSON.stringify(played(70)), full = start({ auto }, slotKey("demo", "auto").length + hour.length);
  full.storage.setItem(slotKey("demo", "auto"), hour);
  assert.deepEqual([full.slots.save(played(11))?.code, full.at("auto")], ["stand.storage", hour]);
});

test("FA-E-56: Zwei Tabs, die zugleich spielen, schreiben „vorher“ nicht bei jedem Sichern neu", () => {
  const { storage, slots: a, at } = start({ auto: JSON.stringify(played(10)) }), b = createSlots({ storage, game: "demo" }), kept = new Set<string | undefined>();
  for (let i = 1; i <= 20; i++) {
    a.save(played(10 + i / 60));
    b.save(played(70 + i / 60));
    if (i > 1) kept.add(at("vorher"));
  }
  assert.equal(a.save(played(11)), undefined);
  assert.deepEqual([kept.size, at("vorher")], [1, JSON.stringify(played(70 + 1 / 60))], "das weiteste Spiel, einmal kopiert");
  // Erst wenn der andere Tab 5 Minuten weiter ist, lohnt eine neue Kopie. Ein anderer Durchgang ist immer eine wert.
  b.save(played(76));
  a.save(played(12));
  assert.equal(at("vorher"), JSON.stringify(played(76)));
  b.save(played(20, "b"));
  a.save(played(13));
  assert.equal(at("vorher"), JSON.stringify(played(20, "b")));
});

test("FA-E-56: Passt nach der Kopie in „raum“ der laufende Stand nicht mehr, sichert das Spiel ohne sie", () => {
  const old = text("foyer"), next = { ...recordOf(STATE), extra: "x".repeat(100) }, size = slotKey("demo", "auto").length + JSON.stringify(next).length;
  for (const raum of [undefined, "kurz"]) {
    const g = start({ auto: old, ...(raum && { raum }) }, size + slotKey("demo", "raum").length + old.length - 1);
    assert.deepEqual([g.slots.save(next, "raum"), g.at("auto"), g.at("raum")], [undefined, JSON.stringify(next), raum]);
  }
});

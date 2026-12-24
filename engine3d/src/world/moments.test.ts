// Stellen in der Demo, an denen die Bildstimmung mitspielt (docs/effekte.md, „In der Demo“), an den echten Daten.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { figureSchema } from "./characterRig.ts";
import { createRoomDrives } from "./drives.ts";
import { content, worlds } from "./testWorld.ts";

const state = (...f: string[]) => ({ flags: new Set(f), inventory: new Map<string, number>() });
const drivesOf = (room: string) => createRoomDrives(worlds.get(room)!, content.rooms.get(room)!.def);
const near = (a: number | undefined, b: number, what: string) => assert.ok(Math.abs(a! - b) < 1e-6, `${what}: ${a} statt ${b}`);

test("FA-E-31: Die Maschine erwacht: Ruhe ohne Stimmung, der Start kippt das Bild mit kurzem Ausschlag, ein Hebel stellt es in 2 s zurück", () => {
  const d = drivesOf("maschinenraum"), level = () => d.moods.get("werk"), surge = () => d.moods.get("anlauf"), levers = ["maschinenraum.hebel-a", "maschinenraum.hebel-b"];
  assert.equal(worlds.get("maschinenraum")!.mood, undefined, "Das ruhende Bild ist so freigegeben, wie es ohne Stimmung ist");
  d.sync(state(), { snap: true });
  for (const s of [state(), state(...levers), state("maschinenraum.hebel-c")]) { d.sync(s); d.update(3); assert.deepEqual([level(), surge()], [0, 0]); }
  d.sync(state(...levers, "maschinenraum.laeuft"));
  d.update(0.6); near(level(), 0.5, "auf halbem Weg"); near(surge(), 1, "der Ausschlag ist da");
  d.update(0.6); near(level(), 1, "nach 1,2 s");
  d.update(1.6); near(surge(), 0, "der Ausschlag ist nach 2,8 s vorbei"); near(level(), 1, "und lässt den Endwert zurück");
  d.sync(state("maschinenraum.hebel-b", "maschinenraum.gelaufen"));
  d.update(1); near(level(), 0.5, "Rückweg");
  d.update(1); near(level(), 0, "wieder in Ruhe");
  d.sync(state(...levers, "maschinenraum.laeuft"), { snap: true });
  near(level(), 1, "Wer später hereinkommt, sieht die laufende Maschine");
  d.update(0.6); near(surge(), 0, "ohne den Ausschlag");
});

test("FA-E-31: Blick in den Kolben: Jede Frage danach löst ihn aus, Bild und Trank gehen zugleich, nur beim ersten Mal", () => {
  const FLAG = "vita.kolben-gezeigt", options = Object.values(content.dialogs.get("vita-foyer")!.nodes).flatMap((n) => n.options ?? []);
  const asks = options.filter((o) => o.next === "kolben");
  assert.equal(asks.length, 4);
  for (const o of options) assert.equal(JSON.stringify(o.effects ?? []).includes(FLAG), o.next === "kolben", o.id);
  const { liquids } = figureSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figuren/vita.json", import.meta.url), "utf8"))), swell = liquids![0]!.swell!;
  const drive = worlds.get("foyer")!.signals["blick-in-den-kolben"]!.drives.find((d) => d.do === "mood")!;
  assert.deepEqual(swell.when, { flag: FLAG });
  assert.equal(swell.forMs, drive.forMs, "Trank und Bild kehren zugleich zurück");
  const d = drivesOf("foyer"), level = () => d.moods.get("kolben");
  d.sync(state("vita.hat-gegruesst"), { snap: true });
  near(level(), 0, "vorher");
  d.sync(state("vita.hat-gegruesst", FLAG));
  d.update(2); near(level(), 1, "mitten in der Antwort");
  d.sync(state("vita.hat-gegruesst", FLAG, "vita.vorgestellt"));
  d.update(4); near(level(), 0, "danach");
  d.sync(state(FLAG), { snap: true });
  d.update(1); near(level(), 0, "nach dem Laden");
});

test("FA-E-31: Der Putto wird zu Gold: Er beginnt mit jedem Feuerwerk, läuft 3 s, bleibt bis zum Schluss und ist nach dem Laden sofort golden", () => {
  for (const flag of ["foyer.feuerwerk-klein", "foyer.feuerwerk-gross"]) {
    const d = drivesOf("foyer"), level = () => d.changed.get("putto") ?? 0;
    d.sync(state("foyer.tor-offen"), { snap: true });
    d.update(5); near(level(), 0, "vor dem Feuerwerk Stein");
    d.sync(state("foyer.tor-offen", flag));
    d.update(1.5); near(level(), 0.5, "auf halbem Weg");
    d.sync(state("foyer.tor-offen", flag, "foyer.vita-jubelt"));
    d.update(1.5); near(level(), 1, "nach 3 s");
    d.sync(state("foyer.tor-offen", flag)); d.update(60); near(level(), 1, "beim Schlussbild");
    const loaded = drivesOf("foyer");
    loaded.sync(state("foyer.tor-offen", flag), { snap: true });
    near(loaded.changed.get("putto"), 1, "nach dem Laden");
  }
});

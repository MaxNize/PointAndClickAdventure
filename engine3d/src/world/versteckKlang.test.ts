// Klang im Versteck (`druckerei`): Er folgt dem Licht, kommt vom richtigen Ort und klingt je Anlass einmal. Dazu, was der neue Zettel zeigt. Ohne Browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { BLOCKS } from "../features/sound/blocks/index.ts";
import { cueFor, planRoom } from "../features/sound/cues.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel3), room = worlds.get("druckerei")!, { def } = content.rooms.get("druckerei")!;
const FIRST = ["zeit.s5w1", "k3.r02.begonnen"], SECOND = ["zeit.s6w4"], REPORT = [...SECOND, "k3.w4.bericht"], OUT = "k3.druckerei.laterne-aus";
/** Was mit diesen Flags angeschaltet ist, ohne das, was immer klingt */
function on(...flags: string[]): string[] {
  const drives = createRoomDrives(room, def);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  const driven = new Set(Object.values(room.signals!).flatMap((s) => s.drives).flatMap((d) => (d.do === "sound" ? [d.sound] : [])));
  return Object.keys(room.sounds!).filter((k) => driven.has(k) && drives.isOn("sounds", k)).sort();
}
const text = (dir: string) => fs.readdirSync(path.join(ROOT, "kapitel3/content", dir), { recursive: true }).filter((f) => String(f).endsWith(".json")).map((f) => fs.readFileSync(path.join(ROOT, "kapitel3/content", dir, String(f)), "utf8")).join("\n");

test("FA-E-36: Im Versteck ist die Laterne zu hören, solange sie brennt, und ihr Ausgehen genau im Spielstand ohne ihr Licht", () => {
  for (const time of [FIRST, SECOND, REPORT]) for (const off of [[], [OUT]]) {
    const lit = createRoomDrives(room, def);
    lit.sync({ flags: new Set([...time, ...off]), inventory: new Map() }, { snap: true });
    const heard = on(...time, ...off);
    assert.deepEqual([heard.includes("laterne"), heard.includes("laterne-erlischt")], [lit.isOn("lights", "laterne"), !lit.isOn("lights", "laterne")], [...time, ...off].join(" "));
  }
  assert.equal(BLOCKS[room.sounds!.laterne!.sound]!.kind, "loop");
  assert.notEqual(BLOCKS[room.sounds!["laterne-erlischt"]!.sound]!.kind, "loop");
});
test("FA-E-36: Zettel, Treppentür und Klopfen klingen je Anlass einmal und kommen von ihrem Klickziel", () => {
  assert.deepEqual([on(...FIRST), on(...FIRST, "k3.r02.oben"), on(...FIRST, "k3.r02.oben", "k3.r02.treppe"), on(...FIRST, "k3.druckerei.wand"), on(...REPORT)],
    [["laterne"], ["laterne", "treppentuer"], ["laterne"], ["laterne", "zettel"], ["klopfen", "laterne"]]);
  const ends = { "laterne": "laterne", "laterne-erlischt": "laterne", "zettel": "wand", "treppentuer": "tuer", "klopfen": "tuer" };
  for (const [key, spot] of Object.entries(ends)) assert.equal(room.sounds![key]!.node, `hotspot:hotspot-${spot}`, key);
  for (const key of ["zettel", "treppentuer", "klopfen"]) assert.notEqual(BLOCKS[room.sounds![key]!.sound]!.kind, "loop", key);
  assert.ok(cueFor(planRoom(room), "hotspot-brief-use"), "Der Brief raschelt beim Aufheben");
});
test("FA-E-36: Jedes Flag, das im Versteck einen Klang auslöst, setzt das Kapitel auch", () => {
  const sounds = JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/druckerei/sounds.json"), "utf8")) as { signals: object }, asked = [...new Set([...JSON.stringify(sounds.signals).matchAll(/"flag":"([^"]+)"/g)].map((m) => m[1]!))];
  const all = text("."), missing = asked.filter((f) => !new RegExp(`"setFlag",\\s*"flag":\\s*"${f.replaceAll(".", "\\.")}"`).test(all));
  assert.ok(asked.length >= 5);
  assert.deepEqual(missing, []);
});
test("FA-E-86: Der neue Zettel hängt genau dann an der Wand, wenn der Satz ihn nennt", () => {
  const shows = (...flags: string[]) => { const d = createRoomDrives(room, def); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return (d.shown.get("part:zettel-neu") ?? 1) > 0; };
  assert.deepEqual([shows(), shows("rettung.regina")], [true, false]);
  assert.match(JSON.stringify(def.hotspots!["hotspot-wand"]!.verbs), /"k3\.druckerei\.wand-2"\},\{"not":\{"flag":"rettung\.regina"\}\}\]\},"then":\[\{"type":"say","text":"Ein neuer Zettel/);
});

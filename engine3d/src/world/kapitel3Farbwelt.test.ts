// Farbwelt von Kapitel 3 (Rubedo): letzte Sonne auf Kupfer und warmem Stein, Schatten in Umbra. Zimmer und Korridor kommen aus früheren Kapiteln.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { readAssetNodes } from "../../tools/world3d/readWorld.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import { composePalettes, factorOf, linearOf, paletteNow, PLASTER, type Rgb, type Role } from "./palettes.ts";

const game = loadGame(GAMES.kapitel3), { worlds } = game, { palettes, rules, issues } = composePalettes(game.world.files), red = palettes.get("rubedo")!;
const now = (...flags: string[]) => paletteNow(rules, { flags: new Set(flags), inventory: new Map() });
/** `kapitel<n>.begonnen` */
const begun = (...chapters: number[]) => chapters.map((n) => `kapitel${n}.begonnen`);
/** Diesen Raum gibt es nur in Kapitel 3. Was dort gemalt ist, steht schon in den Tönen von Rubedo (`assets-src/platz-abend-himmel/tones.ts`). */
const ONLY_HERE = "platz-abend";
const times = (a: Rgb, b: Rgb) => a.map((v, i) => v * b[i]!) as unknown as Rgb;

test("FA-E-55: In Kapitel 3 gilt überall Rubedo, auch mit den Zeitflags, die von früher übrig sind, in den Kapiteln davor nie", () => {
  assert.deepEqual(issues, []);
  const left = new Set(JSON.stringify(rules).match(/zeit\.[\w-]+/g));
  assert.ok(left.size >= 7, [...left].join());
  for (const time of ["", ...left]) {
    assert.equal(now(...begun(1, 2, 3), time), "rubedo", time);
    for (const before of [begun(), begun(1), begun(1, 2)]) assert.notEqual(now(...before, time), "rubedo", `${before.join()} ${time}`);
  }
});

test("FA-E-55: Tages- und Nachtlicht aus der blassen Vorlage wird in Kapitel 3 kupfern, der Schatten braun statt violett", () => {
  for (const [role, color] of [["sonne", "#f2e0e8"], ["himmel", "#f0e4f0"], ["nacht", "#a8b4ec"], ["dunst", "#f0e0e0"]] as const) {
    const [r, g, b] = times(linearOf(color), factorOf(red, palettes.get("vorlage")!, role));
    assert.ok(r > 2 * g && g > 0.2 * r && b < g, `${role}: ${r} ${g} ${b}`);
  }
  const [r, g, b] = red.roles.schatten, [pr, , pb] = palettes.get("nigredo")!.roles.schatten;
  assert.ok(r > 2 * b && g >= b, `Umbra: ${r} ${g} ${b}`);
  assert.ok(pb > 2 * pr, "im Prolog ist er violett");
});

test("FA-E-55: Der Putz wird in Kapitel 3 warmer Stein statt Lachs", () => {
  const [r, g, b] = times(PLASTER, red.plaster!);
  assert.ok(g / r > 0.5 && g / r < 0.9 && b < g, `${r} ${g} ${b}`);
  assert.ok(PLASTER[1] / PLASTER[0] < 0.45, "ungetönt ist er Lachs");
});

test("FA-E-55: Auch in Kapitel 3 haben Leuchtsteine, Kolben und Splitter keine Rolle, Feuer und Lampen behalten ihre Farbe", () => {
  for (const [id, room] of worlds) for (const [name, { role }] of Object.entries(room.lights) as [string, { role?: Role }][]) {
    if (/splitter|leuchtstein|kessel(-nacht)?$|kolben/.test(name)) assert.equal(role, undefined, `${id}, ${name}`);
    if ((role === "lampe" || role === "glas") && room.look?.palette) { const [r, g, b] = factorOf(red, palettes.get(room.look.palette)!, role); assert.ok(r === g && g === b, `${id}, ${name}`); }
  }
});

test("FA-E-55: Auf allen Wegen durch Kapitel 3 steht hinter jedem Fenster eine kupferne Aussicht, nie die silberne", () => {
  const { painted } = readAssetNodes(ROOT), seen = new Map<string, Set<string>>();
  /** Farbwelten, in denen ein Teil gemalt ist, je Asset des Raums */
  const versions = (room: string, node: string) => worlds.get(room)!.assets.flatMap(({ id }) => { const names = painted.get(id)?.[node]; return names ? [{ id, names }] : []; });
  for (const { way } of readWays(path.join(ROOT, "kapitel3/wege"))) playWay(game, way, ({ room, flags }: { room: string; flags: string[] }) => {
    const world = worlds.get(room)!;
    if (!world.look?.palette) return;
    const state = { flags: new Set(flags), inventory: new Map<string, number>() }, drives = createRoomDrives(world, game.content.rooms.get(room)!.def);
    drives.sync(state, { snap: true });
    assert.equal(paletteNow(rules, state), "rubedo", room);
    const parts = seen.get(room) ?? seen.set(room, new Set()).get(room)!;
    for (const [node, shown] of drives.shown) if (shown > 0 && versions(room, node).length) parts.add(node);
  });
  // Das Versteck liegt im Keller und hat kein Fenster
  assert.equal(seen.get("druckerei")?.size, 0);
  seen.delete("druckerei");
  // Das Labor liegt im Keller und hat kein Fenster
  assert.equal(seen.get("kellerraum")?.size, 0);
  seen.delete("kellerraum");
  // Die Aussicht im Büro ist gebaut, nicht gemalt: Sie färbt sich über ihre Lampen.
  assert.equal(seen.get("buero")?.size, 0);
  seen.delete("buero");
  // Der Ausgang hat kein Fenster nach draußen, die Halle Milchglas: Dort ist nichts gemalt.
  for (const room of ["rampe", "halle"]) { assert.deepEqual([...(seen.get(room) ?? ["fehlt"])], [], room); seen.delete(room); }
  // Der Kellerflügel hat nur den Schacht, durch den der Mond fällt. Gemalt ist dort auch nichts.
  assert.deepEqual([...(seen.get("kellerfluegel") ?? ["fehlt"])], []);
  seen.delete("kellerfluegel");
  assert.deepEqual([...seen.keys()].sort(), ["korridor", ONLY_HERE, "zimmer"], "Ein weiterer Raum mit Farbwelt: Hat seine Aussicht eine Fassung?");
  for (const [room, parts] of seen) {
    if (room === ONLY_HERE) { assert.equal(parts.size, 0, "Der Abendplatz ist gleich in Kupfer gemalt und braucht keine Fassung"); continue; }
    assert.ok(parts.has("part:aussicht-abend"), room);
    for (const node of parts) for (const { id, names } of versions(room, node)) assert.ok(names.includes("rubedo"), `${room}, ${id}, ${node}`);
  }
});

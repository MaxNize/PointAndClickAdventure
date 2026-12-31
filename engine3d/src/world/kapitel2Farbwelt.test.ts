// Farbwelt von Kapitel 2 (Citrinitas): Schwefelgelb mit schieferblauen Schatten, in denselben Räumen wie Kapitel 1.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import { composePalettes, factorOf, linearOf, paletteNow, PLASTER, type Rgb, type Role } from "./palettes.ts";

const { world, worlds } = loadGame(GAMES.kapitel2), { palettes, rules, issues } = composePalettes(world.files), yellow = palettes.get("citrinitas")!;
const now = (...flags: string[]) => paletteNow(rules, { flags: new Set(flags), inventory: new Map() });
/** `kapitel<n>.begonnen` */
const begun = (...chapters: number[]) => chapters.map((n) => `kapitel${n}.begonnen`);
const times = (a: Rgb, b: Rgb) => a.map((v, i) => v * b[i]!) as unknown as Rgb;
/** Lampe mal Faktor von Kapitel 2, linear */
const shown = (home: string, color: string, role: Role): Rgb => times(linearOf(color), factorOf(yellow, palettes.get(home)!, role));

/** Drei Wochen haben eine eigene Abstufung der Farbwelt: Schnee, Abend und die Nacht im Keller */
const SHADES: Record<string, string> = { "zeit.s3w17": "citrinitas-winter", "zeit.s4w6": "citrinitas-abend", "zeit.s4w7": "citrinitas-nacht" };

test("FA-E-55: In Kapitel 2 gilt überall Citrinitas oder ihre Abstufung der Woche, auch mit den Zeitflags, die von Kapitel 1 übrig sind, in Kapitel 1 nie", () => {
  assert.deepEqual(issues, []);
  const times = new Set(JSON.stringify(rules).match(/zeit\.[\w-]+/g));
  assert.ok(times.size >= 7, [...times].join());
  for (const time of ["", ...times]) {
    assert.equal(now(...begun(1, 2), time), SHADES[time] ?? "citrinitas", time);
    if (!(time in SHADES)) assert.ok(!now(...begun(1), time)?.startsWith("citrinitas"), time);
  }
});

test("FA-E-55: Der Putz wird in Kapitel 2 aus dem rötlichen Ton ein gelblicher Kalk, sein Licht bleibt unter 80 %", () => {
  const [r, g, b] = times(PLASTER, yellow.plaster!);
  assert.ok(g / r > 0.6 && g / r < 0.95 && b < 0.8 * g, `${r} ${g} ${b}`);
  assert.ok(PLASTER[1] / PLASTER[0] < 0.45, "ungetönt ist er Lachs");
});

test("FA-E-55: Tageslicht aus Silber und aus der blassen Vorlage wird in Kapitel 2 gelb, der Schatten bleibt kühl", () => {
  for (const [home, color] of [["albedo", "#c6dcff"], ["vorlage", "#f2e0e8"]] as const) {
    const [r, g, b] = shown(home, color, "sonne");
    assert.ok(r > g && g > 0.6 * r && b < 0.45 * g, `${home}: ${r} ${g} ${b}`);
  }
  const [r, g, b] = yellow.roles.schatten;
  assert.ok(b > 1.8 * r && b > 1.8 * g, "Schiefer");
});

test("FA-E-55: Kein Raum von Kapitel 2 gibt Leuchtsteinen, Kolben oder Splittern eine Rolle, Feuer und Lampen behalten ihre Farbe", () => {
  for (const [id, room] of worlds) for (const [name, { role, color }] of Object.entries(room.lights) as [string, { role?: Role; color: string }][]) {
    if (/splitter|leuchtstein|kessel(-nacht)?$|kolben/.test(name)) assert.equal(role, undefined, `${id}, ${name}`);
    if (role === "lampe" && room.look?.palette) { const [r, g, b] = factorOf(yellow, palettes.get(room.look.palette)!, role); assert.ok(r === g && g === b, `${id}, ${name}, ${color}`); }
  }
});

test("FA-E-55: Bibliothek und Professorenzimmer folgen der Farbwelt von Kapitel 2 und bleiben in Kapitel 1 zu jeder Zeit, in der man hineinkommt, unverändert", () => {
  // Bibliothek nur im Herbst (`albedo`), Professorenzimmer auch im Frühling
  for (const [id, times] of [["bibliothek", ["zeit.s1w4"]], ["professorenzimmer", ["zeit.s1w1-techniken", "zeit.s2w5"]]] as const) {
    const room = worlds.get(id)!, home = palettes.get(room.look!.palette!)!, used = new Set<Role>(["schatten", "dunst", ...Object.values(room.lights).flatMap((l) => (l as { role?: Role }).role ?? [])]);
    for (const time of times) for (const role of used) assert.deepEqual(factorOf(palettes.get(now(...begun(1), time)!)!, home, role), [1, 1, 1], `${id}, ${time}, ${role}`);
    assert.ok([...used].some((role) => factorOf(yellow, home, role)[0] > 1.5), id);
  }
});

type State = { room: string; flags: string[] };
/** Auf allen Wegen eines Kapitels: Farbwelt und eingeschaltete Lampen eines Raums, sooft jemand darin steht */
function visits(chapter: "kapitel1" | "kapitel2", id: string) {
  const game = loadGame(GAMES[chapter]!), known = composePalettes(game.world.files), out: { flags: Set<string>; palette: string; lit: string[]; shown(node: string): boolean }[] = [];
  for (const { way } of readWays(path.join(ROOT, chapter, "wege"))) playWay(game, way, ({ room, flags }: State) => {
    if (room !== id) return;
    const state = { flags: new Set(flags), inventory: new Map<string, number>() }, drives = createRoomDrives(game.worlds.get(id)!, game.content.rooms.get(id)!.def);
    drives.sync(state, { snap: true });
    out.push({ flags: state.flags, palette: paletteNow(known.rules, state)!, lit: Object.keys(game.worlds.get(id)!.lights).filter((l) => drives.isOn("lights", l)), shown: (node) => (drives.shown.get(node) ?? 1) > 0 });
  });
  assert.ok(out.length > 0, `${chapter}: ${id}`);
  return { room: game.worlds.get(id)!, palettes: known.palettes, out };
}
const roleOf = (lamp: unknown) => (lamp as { role?: Role }).role;

test("FA-E-55: Lehrgang und Platz bleiben in Kapitel 1 unverändert: Was dort eine Rolle hat, leuchtet nur, solange ihr Faktor 1 ist", () => {
  for (const id of ["lehrgang", "platz"]) {
    const { room, palettes: known, out } = visits("kapitel1", id), home = known.get(room.look!.palette!)!;
    for (const { palette, lit } of out) for (const name of lit) { const role = roleOf(room.lights[name]); if (role) assert.deepEqual(factorOf(known.get(palette)!, home, role), [1, 1, 1], `${id}, ${palette}, ${name}`); }
  }
});

test("FA-E-55: Am Abend von Woche 6 scheint im Lehrgang nur noch das Abendlicht, vor dem Fenster ist es Abend", () => {
  const evenings = visits("kapitel2", "lehrgang").out.filter(({ flags }) => flags.has("zeit.s4w6"));
  assert.ok(evenings.length > 0);
  for (const { palette, lit, shown: seen } of evenings) {
    assert.equal(palette, "citrinitas-abend");
    assert.deepEqual(["sonne", "mond", "mond-sommer"].filter((name) => lit.includes(name)), ["mond"]);
    assert.ok(seen("part:aussicht-abend"));
  }
});

test("FA-E-55: In Kapitel 2 leuchtet das Tageslicht in Lehrgang und auf dem Platz gelb, außer am Abend von Woche 6. Hinter dem Fenster des Lehrgangs steht immer eine gemalte Aussicht", () => {
  for (const [id, daylight] of [["lehrgang", ["sonne", "himmel-herbst"]], ["platz", ["himmel", "torlicht"]]] as const) {
    const { room, out } = visits("kapitel2", id);
    for (const { flags, palette, lit, shown: seen } of out) {
      if (flags.has("zeit.s4w6")) continue;
      assert.equal(palette, "citrinitas");
      for (const name of daylight) { const [r, g, b] = shown("albedo", (room.lights[name] as { color: string }).color, roleOf(room.lights[name])!); assert.ok(lit.includes(name) && b < 0.6 * Math.min(r, g), `${id}, ${name}: ${r} ${g} ${b}`); }
      if (id === "lehrgang") assert.ok(["part:aussicht-herbst", "part:aussicht-fruehling"].some(seen), "schwarzes Fenster");
    }
  }
});

test("FA-E-83: In der Nacht von Woche 7 bleibt der Mond im Kellerflügel kühl, sonst gleicht die Farbwelt Citrinitas", () => {
  const { lights, look } = worlds.get("kellerfluegel")!, night = palettes.get("citrinitas-nacht")!, { nacht, ...rest } = night.roles, { nacht: usual, ...same } = yellow.roles;
  assert.notDeepEqual(nacht, usual);
  assert.deepEqual([rest, night.plaster], [same, yellow.plaster]);
  const [r, g, b] = times(linearOf((lights.mond as { color: string }).color), factorOf(night, palettes.get(look!.palette!)!, "nacht"));
  assert.ok(b > 1.3 * g && g > 1.2 * r, `${r} ${g} ${b}`);
});

test("FA-E-55: An den Toren hat jede Lampe eine Rolle, im Winter von Kapitel 1 ändert keine etwas, in Kapitel 2 wird Silber warm", () => {
  const { lights, look } = worlds.get("tore")!, home = look!.palette!, winter = palettes.get(now(...begun(1), "zeit.s1w20-morgen")!)!;
  for (const time of ["zeit.s1w19", "zeit.s1w20", "zeit.s1w20-morgen"]) assert.equal(now(...begun(1), time), home, time);
  for (const [name, { role, color }] of Object.entries(lights)) {
    assert.ok(role, name);
    assert.deepEqual(factorOf(winter, palettes.get(home)!, role).map((v) => +v.toFixed(6)), [1, 1, 1], name);
    const [r, g, b] = shown(home, color, role);
    assert.ok(r > g && g > b, `${name}: ${r} ${g} ${b}`);
  }
});

test("FA-E-55: Die Abendlampen von Lehrgang und Professorenzimmer sehen in jeder Jahreszeit von Kapitel 1 aus wie gebacken, am Abend von Woche 6 werden sie orange und dunkler", () => {
  for (const [id, names] of [["lehrgang", ["mond", "himmel-abend", "wand-abend", "saum-abend"]], ["professorenzimmer", ["lagerlampe", "fensterschein", "netzschein", "raumluft", "saum-lager"]]] as const) {
    const { lights, look } = worlds.get(id)!, home = palettes.get(look!.palette!)!;
    for (const name of names) {
      const role = roleOf(lights[name])!;
      assert.equal(role, "nacht", name);
      for (const time of ["", "zeit.s1w19", "zeit.s1w20", "zeit.s2w1", "zeit.s2w14"]) assert.deepEqual(factorOf(palettes.get(now(...begun(1), time)!)!, home, role).map((v) => +v.toFixed(6)), [1, 1, 1], `${name} ${time}`);
      const [r, g, b] = factorOf(palettes.get("citrinitas-abend")!, home, role);
      assert.ok(r! > 1 && g! < 0.6 && b! < 0.2, `${name}: ${r} ${g} ${b}`);
    }
  }
});

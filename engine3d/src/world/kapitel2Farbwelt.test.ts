// Farbwelt von Kapitel 2 (Citrinitas): Schwefelgelb mit schieferblauen Schatten, in denselben Räumen wie Kapitel 1.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { composePalettes, factorOf, linearOf, paletteNow, PLASTER, type Rgb, type Role } from "./palettes.ts";

const { world, worlds } = loadGame(GAMES.kapitel2), { palettes, rules, issues } = composePalettes(world.files), yellow = palettes.get("citrinitas")!;
const now = (...flags: string[]) => paletteNow(rules, { flags: new Set(flags), inventory: new Map() });
/** `kapitel<n>.begonnen` */
const begun = (...chapters: number[]) => chapters.map((n) => `kapitel${n}.begonnen`);
const times = (a: Rgb, b: Rgb) => a.map((v, i) => v * b[i]!) as unknown as Rgb;
/** Lampe mal Faktor von Kapitel 2, linear */
const shown = (home: string, color: string, role: Role): Rgb => times(linearOf(color), factorOf(yellow, palettes.get(home)!, role));

test("FA-E-55: In Kapitel 2 gilt überall Citrinitas, auch mit den Zeitflags, die von Kapitel 1 übrig sind, in Kapitel 1 nie", () => {
  assert.deepEqual(issues, []);
  const times = new Set(JSON.stringify(rules).match(/zeit\.[\w-]+/g));
  assert.ok(times.size >= 7, [...times].join());
  for (const time of ["", ...times]) {
    assert.equal(now(...begun(1, 2), time), "citrinitas", time);
    assert.notEqual(now(...begun(1), time), "citrinitas", time);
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

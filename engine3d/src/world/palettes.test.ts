// Farbwelten als Daten: welche gilt, was sie kostet, wenn etwas fehlt, und der Faktor beim Umrechnen.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Color } from "three";
import { GAMES } from "../../tools/lib/games.mjs";
import { composeEffects } from "./effects.ts";
import { joinWorld } from "./layerWorld.ts";
import { loadGame } from "./loadGame.ts";
import { composePalettes, factorOf, linearOf, PALETTE_FILE, paletteNow, PLASTER, ROLES, versionOf, type Rgb, type Role } from "./palettes.ts";

const FULL = { sonne: ["#f2e0e8", 1], himmel: ["#f0e4f0", 1], nacht: ["#a8b4f4", 1], schatten: ["#8c84c8", 1], dunst: ["#f0e0e0", 1], lampe: 1, glas: 1 };
const RED = { ...FULL, sonne: ["#d8502a", 0.5], lampe: 1.1 }, state = (...flags: string[]) => ({ flags: new Set(flags), inventory: new Map<string, number>() });
const file = (palettes: object, rules: object[] = []) => ({ [PALETTE_FILE]: { schemaVersion: 1, palettes, rules } }), codes = (issues: readonly { code: string; path?: string }[]) => issues.map((i) => `${i.code} ${i.path}`);

test("FA-E-55: Die letzte erfüllte Regel gilt, eine Regel ohne Bedingung immer", () => {
  const { rules, issues } = composePalettes(file({ rot: RED, silber: FULL, winter: { base: "silber" } }, [{ palette: "rot" }, { palette: "silber", when: { flag: "kapitel" } }, { palette: "winter", when: { any: [{ flag: "w19" }, { flag: "w20" }] } }]));
  assert.deepEqual(issues, []);
  assert.deepEqual([[], ["w3"], ["kapitel"], ["kapitel", "w20"], ["w19"]].map((flags) => paletteNow(rules, state(...flags))), ["rot", "rot", "silber", "winter", "winter"]);
  assert.equal(paletteNow([{ palette: "silber", when: { flag: "kapitel" } }], state()), undefined, "keine Regel erfüllt");
});

test("FA-E-55: In einer Schicht folgen die Regeln des Kapitels auf die des Prologs und gewinnen, dieselbe Farbwelt gibt es nur einmal", () => {
  const prolog = file({ rot: RED }, [{ palette: "rot" }]), chapter = file({ silber: FULL }, [{ palette: "silber", when: { flag: "kapitel" } }]);
  const { files, issues } = joinWorld(prolog, chapter), { palettes, rules } = composePalettes(files);
  assert.deepEqual([issues, [...palettes.keys()].sort(), rules.map((r) => r.palette)], [[], ["rot", "silber"], ["rot", "silber"]]);
  assert.deepEqual([paletteNow(rules, state()), paletteNow(rules, state("kapitel"))], ["rot", "silber"]);
  assert.deepEqual(codes(joinWorld(prolog, file({ rot: FULL })).issues), ["room3d.duplicate-key palettes.rot"]);
});

test("FA-E-55: Falsche Farbwelten haben je einen Code mit Fundstelle, und jeder Fehler steht genau einmal da", () => {
  const noGlass = { ...FULL, glas: undefined }, found = (palettes: object, rules?: object[]) => codes(composePalettes(file(palettes, rules)).issues);
  assert.deepEqual(found({ silber: FULL, winter: { base: "silver" } }), ["palette.unknown palettes.winter.base"]);
  assert.deepEqual(found({ silber: FULL }, [{ palette: "silver" }]), ["palette.unknown rules[0].palette"]);
  assert.deepEqual(found({ silber: FULL, winter: { base: "silber" }, frost: { base: "winter" } }), ["palette.base-nested palettes.frost.base"]);
  assert.deepEqual(found({ silber: { base: "silber" } }), ["palette.base-nested palettes.silber.base"], "auf sich selbst");
  assert.deepEqual(found({ silber: noGlass, winter: { base: "silber" } }, [{ palette: "silber" }]), ["palette.role-missing palettes.silber", "palette.role-missing palettes.winter"]);
  assert.deepEqual(found({ silber: noGlass, winter: { base: "silber", glas: 1 } }), ["palette.role-missing palettes.silber"], "die Ableitung ergänzt es selbst");
  for (const wrong of [{ lampe: ["#ffffff", 1] }, { sonne: "#ffffff" }, { sonne: ["#ffffff", 0] }, { lampe: 0 }, { mond: ["#ffffff", 1] }, { kante: "#ffffff" }, { kante: 1 }, { kante: ["silber", 1] }, { kante: ["#ffffff", 0] }, { putz: "#ffffff" }, { putz: 1 }, { putz: ["kalk", 1] }, { putz: ["#ffffff", 0] }]) assert.match(found({ silber: { ...FULL, ...wrong } }).join(), /^room3d\.invalid palettes\.silber/, JSON.stringify(wrong));
});

test("FA-E-55: Die Demo hat keine Farbwelten, Hauptspiel und Kapitel 1 haben fehlerfreie, und eine unbekannte Datei bleibt ein Fehler", () => {
  assert.deepEqual(composePalettes({}), { palettes: new Map(), rules: [], issues: [] });
  assert.equal(composePalettes(loadGame(GAMES.demo).world.files).palettes.size, 0);
  const prolog = composePalettes(loadGame(GAMES.hauptspiel).world.files), chapter = composePalettes(loadGame(GAMES.kapitel1).world.files);
  assert.deepEqual([prolog.issues, chapter.issues], [[], []]);
  assert.deepEqual([paletteNow(prolog.rules, state()), ...[["prolog.ende"], ["kapitel1.begonnen"], ["kapitel1.begonnen", "zeit.s1w19"], ["kapitel1.begonnen", "zeit.s2w1"]].map((f) => paletteNow(chapter.rules, state(...f)))], ["nigredo", "nigredo", "albedo", "albedo-winter", "albedo-fruehling"]);
  assert.deepEqual([...composePalettes(loadGame(GAMES.hauptspiel).world.files).rules].some((r) => r.palette === "vorlage"), false, "nur zum Backen");
  assert.deepEqual(composeEffects(file({ silber: FULL })).issues, []);
  assert.deepEqual(codes(composeEffects({ "world3d/effekte/farben.json": {} }).issues), ["effects.file-unknown undefined"]);
});

test("FA-E-55: Der Faktor ist in der eigenen Farbwelt genau 1, sonst das Verhältnis je Kanal, linear", () => {
  const { palettes } = composePalettes(file({ blass: FULL, rot: RED, gleich: { base: "blass" }, dunkel: { ...FULL, sonne: ["#ff0000", 1] } })), of = (name: string) => palettes.get(name)!;
  for (const role of ROLES) for (const name of ["blass", "gleich"]) assert.deepEqual(factorOf(of(name), of("blass"), role), [1, 1, 1], `${name}, ${role}`);
  const [r, g, b] = factorOf(of("rot"), of("blass"), "sonne"), near = (a: number, e: number) => assert.ok(Math.abs(a - e) < 1e-4, `${a} statt ${e}`);
  // three rechnet Farben selbst linear um. Mit sRGB statt linear käme für Rot 0,446 heraus.
  const to = new Color("#d8502a"), from = new Color("#f2e0e8");
  near(r, 0.5 * to.r / from.r); near(g, 0.5 * to.g / from.g); near(b, 0.5 * to.b / from.b);
  assert.deepEqual(factorOf(of("rot"), of("blass"), "lampe"), [1.1, 1.1, 1.1], "Feuer ändert nur die Stärke");
  assert.deepEqual(factorOf(of("rot"), of("blass"), "himmel"), [1, 1, 1], "gleiche Rolle in beiden");
  assert.ok(factorOf(of("blass"), of("dunkel"), "sonne").every(Number.isFinite), "auch, wo die Raum-Farbwelt einen Kanal nicht hat");
  assert.deepEqual(linearOf("#ffffff"), [1, 1, 1]);
});

test("FA-E-55: Die Lichtkante `kante` darf fehlen, kommt sonst von der Basis und bleibt eine feste Farbe mal Stärke", () => {
  const { palettes, issues } = composePalettes(file({ silber: { ...FULL, kante: ["#b4c4e4", 0.5] }, winter: { base: "silber" }, gold: { base: "silber", kante: ["#ffffff", 2] }, rot: RED, glut: { base: "rot" } })), edge = (name: string) => palettes.get(name)!.edge;
  assert.deepEqual(issues, [], "Ohne `kante` fehlt keine Rolle");
  const silver = linearOf("#b4c4e4").map((c) => c * 0.5);
  assert.deepEqual(["silber", "winter", "gold", "rot", "glut"].map(edge), [silver, silver, [2, 2, 2], undefined, undefined]);
  assert.ok(!(ROLES as readonly string[]).includes("kante"), "Umgerechnet wird sie nie");
});

test("FA-E-55: Der Ton des Putzes `putz` darf fehlen, kommt sonst von der Basis und gibt höchstens 80 % des Lichts zurück", () => {
  const { palettes, issues } = composePalettes(file({ kalk: { ...FULL, putz: ["#c8ffe8", 1.4] }, winter: { base: "kalk" }, weiss: { base: "kalk", putz: ["#ffffff", 1] }, rot: RED })), tone = (name: string) => palettes.get(name)!.plaster;
  assert.deepEqual(issues, []);
  const lime = linearOf("#c8ffe8").map((c) => c * 1.4);
  assert.deepEqual(["kalk", "winter", "weiss", "rot"].map(tone), [lime, lime, [1, 1, 1], undefined]);
  assert.ok(!(ROLES as readonly string[]).includes("putz"), "Keine Lampe kann diese Rolle haben");
  const strong = (by: number) => codes(composePalettes(file({ kalk: { ...FULL, putz: ["#ffffff", by] }, winter: { base: "kalk" } })).issues), limit = 0.8 / PLASTER[0];
  assert.deepEqual(strong(limit * 0.99), []);
  assert.deepEqual(strong(limit * 1.01), ["palette.plaster-bright palettes.kalk.putz"], "nur dort, wo es steht");
  const measured = JSON.parse(fs.readFileSync(new URL("../../tools/licht/albedo.json", import.meta.url), "utf8")) as { putz: { color: number[] } };
  assert.deepEqual([...PLASTER], measured.putz.color, "gemessener Putz");
});

test("FA-E-55: Der Prolog behält die Vorgabe der Lichtkante, in Kapitel 1 ist sie zu jeder Zeit kühl und so hell wie die Vorgabe", () => {
  const { palettes, rules } = composePalettes(loadGame(GAMES.kapitel1).world.files), light = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  assert.equal(palettes.get("nigredo")!.edge, undefined);
  for (const name of new Set(rules.map((r) => r.palette).filter((p) => p !== "nigredo"))) {
    const edge = palettes.get(name)!.edge!;
    assert.ok(edge[2] > edge[1] && edge[1] > edge[0], `${name}: ${edge.join()}`);
    assert.ok(Math.abs(light(edge) / light(linearOf("#d98a62")) - 1) < 0.02, `${name}: Helligkeit ${light(edge)}`);
  }
});

test("FA-E-55: Gezeigt wird die gemalte Fassung der Farbwelt selbst, sonst die ihrer Basis, sonst keine", () => {
  const { palettes } = composePalettes(file({ silber: FULL, winter: { base: "silber" }, rot: RED })), of = (name: string, ...painted: string[]) => versionOf(name, palettes, painted);
  assert.deepEqual([of("winter", "silber", "winter"), of("winter", "silber", "rot"), of("winter", "rot"), of("silber", "winter"), of("nichts", "silber")], ["winter", "silber", undefined, undefined, undefined]);
  assert.equal(new Set<Role>(ROLES).size, 7);
});

// Licht und Klang am Abendplatz, ohne Browser: was die Erinnerung ins gebackene Licht trägt, welche Lampen in ihr brennen, was wann klingt.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { collectRoom } from "../../tools/licht/scene.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { planRoom } from "../features/sound/cues.ts";
import { BREAKS_AT } from "../features/sound/blocks/ausklang.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel3), world = worlds.get("platz-abend")!, { def } = content.rooms.get("platz-abend")!;
const PAST = "k3.platz.frueher", A = "k3.platz.a", B = "k3.platz.b";
const drivesWith = (...flags: string[]) => {
  const drives = createRoomDrives(world, def);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  return drives;
};
const loops = (...flags: string[]) => { const drives = drivesWith(...flags); return planRoom(world).loops.filter((c) => drives.isOn("sounds", c.key)); };
const hum = (...flags: string[]) => loops(...flags).filter((c) => c.def.sound === "glut-summt");

test("FA-E-34: Der Stein von früher gibt dem gebackenen Licht am Abendplatz weder Schatten noch Farbe", () => {
  const dir = path.join(ROOT, "assets-out"), only = (id: string) => collectRoom({ ...world, assets: world.assets.filter((a) => a.id === id) }, { dir });
  const past = only("platz-abend-frueher");
  assert.deepEqual(past.missing, []);
  assert.equal(past.tri.length, 0, "Dreiecke, die Licht fangen oder Schatten werfen");
  assert.ok(only("platz-abend-huelle").lit > 0, "der Boden fängt Licht");
  assert.equal(drivesWith().shown.get("part:frueher"), 0, "und beim Betreten steht er nicht da");
});

test("FA-E-34: In der Erinnerung am Abendplatz steht der Stein vor der Sonne, es leuchten nur seine Risse", () => {
  assert.equal(drivesWith(PAST).lightLevel("rissschein"), 1);
  for (const flags of [[], [A], [B]]) assert.equal(drivesWith(...flags).lightLevel("rissschein"), 0, `Risse heute, ${flags.join() || "Anfang"}`);
  for (const lamp of ["sonne", "saum-sonne"]) {
    assert.equal(drivesWith(PAST).lightLevel(lamp), 0, `${lamp} früher`);
    for (const flags of [[], [A], [B]]) assert.equal(drivesWith(...flags).lightLevel(lamp), 1, `${lamp} heute, ${flags.join() || "Anfang"}`);
  }
});

test("FA-E-34: Am Abendplatz steht am Morgen nur der Morgenhimmel, und jedes andere Bild zeigt den Abend", () => {
  const seen = (...flags: string[]) => { const { shown } = drivesWith(...flags); return ["part:himmel-abend", "part:krater-m", "part:ring-m"].map((n) => shown.get(n)); };
  for (const flags of [[], [PAST], [A], [B]]) assert.deepEqual(seen(...flags), [1, 0, 0], flags.join() || "Anfang");
  assert.deepEqual(seen(B, "k3.platz.m"), [0, 1, 1]);
});

test("FA-E-34: In Zustand a kommt zur Sonne am Abendplatz eine zweite Farbe aus derselben Richtung, sonst nie", () => {
  assert.equal(world.lights["sonne-a"]!.with, "sonne");
  for (const flags of [[], [PAST], [B], [A, B]]) assert.equal(drivesWith(...flags).lightLevel("sonne-a"), 0, flags.join() || "Anfang");
  assert.equal(drivesWith(A).lightLevel("sonne-a"), 1);
});

test("FA-E-36: Am Abendplatz summt der große Stein von früher lauter als sein Rest, und in Zustand a und b ist er still", () => {
  const past = hum(PAST), today = hum();
  assert.equal(past.length, 1);
  assert.equal(today.length, 1);
  assert.ok(today[0]!.def.gain < past[0]!.def.gain / 2, `heute ${today[0]!.def.gain}, früher ${past[0]!.def.gain}`);
  for (const quiet of [A, B]) assert.deepEqual(hum(quiet), []);
  for (const flags of [[PAST], [], [A], [B]]) assert.equal(loops(...flags).filter((c) => c.def.sound.includes("wind")).length, 1, "der Wind weht");
  for (const still of [[A, "k3.platz.a5"], [B, "k3.platz.f"]]) assert.deepEqual(loops(...still).map((c) => c.key), [], `${still}: Stille`);
  const morning = loops(B, "k3.platz.f", "k3.platz.m");
  assert.ok(morning.length === 1 && morning[0]!.def.gain < world.sounds.wind!.gain / 2, "am Morgen nur leiser Wind");
});

test("FA-E-36: Am Abendplatz rieselt Staub nur zwischen seinen Marken, danach kommt er einmal zur Ruhe, und nach dem Laden schweigt er", () => {
  const dust = (...flags: string[]) => loops(...flags).filter((c) => c.def.sound === "staub-rieselt-b").map((c) => c.key);
  const marks: [string, string, string, string][] = [["s6w5-b", "staub", "ruht", "1"], ["s6w5-b", "m11", "ruht2", "2"], ["s6w5-b-still", "m1", "ruht", "3"]];
  for (const [scene, from, to, n] of marks) {
    const start = `szene.${scene}.${from}`, end = `szene.${scene}.${to}`;
    assert.deepEqual(dust(start), [`staub-${n}`]);
    assert.deepEqual(dust(start, end), []);
    assert.ok(!drivesWith(start).isOn("sounds", `ruht-${n}`) && drivesWith(start, end).isOn("sounds", `ruht-${n}`));
  }
  assert.deepEqual(dust(...["b", "c", "d", "e", "f"].map((f) => `k3.platz.${f}`)), []);
});

test("FA-E-36: Am Abendplatz bricht das Lied ab, bevor seine Sequenz endet, und danach bleibt Zeit für Stille", () => {
  const steps = content.cutscenes.get("s6w5-a-schluss")!.steps as { ms?: number }[], seconds = steps.reduce((sum, s) => sum + (s.ms ?? 0), 0) / 1000;
  assert.ok(seconds > BREAKS_AT + 1.5 && seconds < BREAKS_AT + 3, `${seconds} s`);
});

test("FA-E-36: Am Abendplatz spielt keine Musik, auch nicht im Gespräch", () => {
  assert.deepEqual(Object.entries(world.sounds).filter(([, s]) => /^(musik|lied)/.test(s.sound)).map(([key]) => key), ["s6w5-a-schluss"], "nur in dieser Sequenz");
});

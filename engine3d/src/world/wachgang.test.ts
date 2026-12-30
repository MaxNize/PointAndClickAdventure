// Wachgang: Was die Bilder nicht zeigen, wenn sich eine Lampe, ein Pfeiler oder ein Flag verschiebt.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { GAPS, PIER, PIERS } from "../../assets-src/wachgang-huelle/plan.ts";

type Lamp = { position: [number, number, number]; range: number; role?: string; layer?: string; flicker?: unknown; shadow?: string; figures?: true };
type Drive = { do: string; light?: string; node?: string; mood?: string };
type Signal = { when: unknown; drives: Drive[] };
const url = (path: string) => new URL(`../../kapitel2/${path}`, import.meta.url), read = (path: string) => JSON.parse(readFileSync(url(path), "utf8"));
const lights = read("world3d/wachgang/lights.json").lights as Record<string, Lamp>, room = read("content/rooms/wachgang/room.json"), round = read("content/rounds/r05-wache.json");
const signals = ["licht", "effekte"].flatMap((file) => Object.values(read(`world3d/wachgang/${file}.json`).signals as Record<string, Signal>));
const CRACKS = Object.keys(lights).filter((name) => /^(riss|saum-riss)/.test(name)), TORCHES = [1, 2, 3, 4];

test("FA-E-34 Der Schein der Risse bleibt gleich", () => {
  assert.ok(CRACKS.includes("rissschein") && CRACKS.length >= 5, CRACKS.join(", "));
  for (const name of CRACKS) assert.equal(lights[name]!.flicker, undefined, `${name} flackert`);
  const layers = new Set(CRACKS.map((name) => lights[name]!.layer).filter(Boolean));
  for (const { light } of signals.flatMap((s) => s.drives)) assert.ok(!light || (!CRACKS.includes(light) && !layers.has(lights[light]!.layer)), `${light} schaltet den Schein`);
  // Auch kein Klang und keine Flamme hängt an den Rissen oder am Fels.
  for (const file of ["sounds", "emitters"]) if (existsSync(url(`world3d/wachgang/${file}.json`))) assert.doesNotMatch(readFileSync(url(`world3d/wachgang/${file}.json`), "utf8"), /riss|fels|glut-summt/, file);
});

test("FA-E-34 Jede Fackel hat genau eine eigene Schicht, und sie geht mit ihrem Raumteil aus", () => {
  for (const n of TORCHES) {
    const name = `fackel-${n}`, on = signals.filter((s) => s.drives.some((d) => d.light === name));
    assert.deepEqual(Object.keys(lights).filter((l) => lights[l]!.layer === name), [name]);
    assert.equal(on.length, 1);
    assert.deepEqual(on[0]!.when, room.parts[`${name}-brennt`].visibleIf);
    assert.equal(lights[name]!.position[0], GAPS[n - 1], "steht nicht in ihrer Öffnung");
  }
});

test("FA-E-34 Zwei Fackeln beleuchten zusammen den ganzen Kreis ihres Wächters", () => {
  for (const [i, { zone }] of (round.figures as { zone: { x: number; y: number; radius: number } }[]).entries()) {
    const pair = [lights[`fackel-${2 * i + 1}`]!, lights[`fackel-${2 * i + 2}`]!];
    for (let a = 0; a < 2 * Math.PI; a += 0.2) {
      const x = (zone.x + zone.radius * Math.cos(a)) / 200, z = (zone.y + zone.radius * Math.sin(a)) / 200;
      assert.ok(pair.some(({ position: p, range }) => Math.hypot(x - p[0], p[1], z - p[2]) < range * 0.95), `Kreis ${i + 1} ist bei ${x.toFixed(1)}/${z.toFixed(1)} dunkel`);
    }
  }
});

/** Anteil einer Person, den der Schein der Risse trifft: Dazwischen stehen nur die Pfeiler. */
function shone(x: number, z: number): number {
  const [lx, , lz] = lights.rissschein!.position, wide = [-0.22, -0.11, 0, 0.11, 0.22], deep = [0, 0.25, 0.5, 0.75, 1].map((t) => PIER.front - t * PIER.deep);
  return wide.filter((side) => !deep.some((at) => { const u = lx + (x + side - lx) * ((at - lz) / (z - lz)); return PIERS.some((p) => Math.abs(u - p) < PIER.half); })).length / wide.length;
}
test("FA-E-34 Regina und beide Verstecke liegen im Schatten der Pfeiler, der erste Wächter steht im Licht", () => {
  const regina = (room.characters as { character: string; x: number; y: number }[]).find((c) => c.character.startsWith("regina"))!, hide = ["hotspot-bogen-1", "hotspot-bogen-3"].map((id) => room.hotspots[id].walkTo);
  for (const { x, y } of [regina, ...hide]) assert.ok(shone(x / 200, y / 200) <= 0.4, `${x}/${y}: ${shone(x / 200, y / 200)}`);
  assert.ok(shone(4.5, 2.2) > 0.5, "Der erste Wächter wirft keinen Schatten");
});

test("FA-E-55 Lampen im Wachgang haben eine Rolle, außer Rissen und Erinnerung, und keine Stimmung tönt", () => {
  for (const [name, { role }] of Object.entries(lights)) assert.equal(role === undefined, CRACKS.includes(name) || name === "erinnerung", name);
  const moods = read("world3d/effekte/stimmungen.json").moods as Record<string, Record<string, unknown>>;
  for (const { mood } of signals.flatMap((s) => s.drives)) if (mood) assert.ok(moods[mood] && !("tint" in moods[mood]!) && !("lights" in moods[mood]!), mood);
});

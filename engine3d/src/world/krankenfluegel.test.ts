// Krankenflügel: Was die Bilder nicht zeigen, wenn sich ein Möbel, eine Kamera oder eine Lampe um ein paar Zentimeter verschiebt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BED, FRONT, ROD, ROOM, VAULT, WINDOW } from "../../assets-src/krankenfluegel-huelle/measures.ts";
import { followed, standardView } from "./standardView.ts";

type Cond = { flag?: string; not?: Cond; all?: Cond[]; any?: Cond[] };
type Seated = { character: string; x: number; y: number; facing: string; rest?: string; visibleIf?: Cond };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel2/${path}`, import.meta.url), "utf8"));
const base = read("world3d/krankenfluegel/base.json"), { lights } = read("world3d/krankenfluegel/lights.json"), { signals } = read("world3d/krankenfluegel/licht.json");
const { rests } = read("world3d/krankenfluegel/figuren.json"), room = read("content/rooms/krankenfluegel/room.json"), people = room.characters as Seated[];

const holds = (c: Cond, on: ReadonlySet<string>): boolean =>
  c.flag ? on.has(c.flag) : c.not ? !holds(c.not, on) : c.all ? c.all.every((d) => holds(d, on)) : (c.any ?? []).some((d) => holds(d, on));
const flagsIn = (c: Cond): string[] => [...(c.flag ? [c.flag] : []), ...(c.not ? flagsIn(c.not) : []), ...[...(c.all ?? []), ...(c.any ?? [])].flatMap(flagsIn)];
/** Alle Signale, die eine Lampe oder ein Teil schalten */
const switching = (key: "light" | "node", name: string): Cond[] => Object.values(signals as Record<string, { when: Cond; drives: Record<string, string>[] }>).filter((s) => s.drives.some((d) => d[key] === name)).map((s) => s.when);
const states = (conds: Cond[]): Set<string>[] => { const all = [...new Set(conds.flatMap(flagsIn))]; return Array.from({ length: 2 ** all.length }, (_, n) => new Set(all.filter((_, i) => n & (1 << i)))); };

test("FA-E-55 In jedem Spielstand scheint genau ein Stand der Sonne", () => {
  const stands = ["sonne", "mond", "spaltsonne"].map((name) => switching("light", name));
  for (const on of states(stands.flat())) assert.equal(stands.filter((list) => list.some((c) => holds(c, on))).length, 1, [...on].join(" ") || "ohne Flag");
});

test("FA-E-31 Vorhang und Aussicht passen zusammen: zugezogen nie neben offen, Mond nur in der Nacht", () => {
  const [open, shut, night] = ["part:vorhang-offen", "part:vorhang-zu", "part:aussicht-nacht"].map((node) => switching("node", node)), moon = switching("light", "mond");
  for (const on of states([...open, ...shut, ...night, ...moon])) {
    const is = (list: Cond[]) => list.some((c) => holds(c, on));
    assert.notEqual(is(open), is(shut)); assert.equal(is(night), is(moon));
  }
});

test("FA-E-31 Die dunkle Ecke liegt außerhalb des Lampenscheins, wo Sanare nachts auch steht", () => {
  const corner = room.hotspots["hotspot-ecke"].walkTo, range = lights.lampenschein.range;
  const night = new Set(["zeit.s3w4", "k2.w4.nacht", "k2.w4.runde"]), stops = people.filter((p) => p.character.startsWith("sanare") && holds(p.visibleIf ?? { all: [] }, night));
  assert.ok(stops.length > 0, "Sanare fehlt in der Nacht");
  for (const { x, y } of stops) assert.ok(Math.hypot(x - corner.x, y - corner.y) / 200 > range + 0.1, `Sanare bei ${x}/${y} beleuchtet die Ecke`);
});

test("FA-E-51 Wer auf einem Bett sitzt, sitzt auf der langen Kante, in Höhe der Liegefläche und mit Platz für die Knie", () => {
  for (const { character, x, y, facing, rest } of people.filter((p) => p.rest)) {
    const nr = Number(rest!.split("-")[1]), side = facing === "right" ? 1 : -1, inside = BED.w / 2 - Math.abs(x / 200 - BED.x[nr - 1]);
    assert.ok(inside > 0.1 && inside < 0.2, `${character}: ${inside.toFixed(2)} m hinter der Kante`);
    assert.equal(Math.sign(x / 200 - BED.x[nr - 1]), side, `${character} sieht über das Bett`);
    assert.ok(Math.abs(y / 200 - BED.z) < BED.l / 2 - 0.4, `${character} sitzt am Gitter`);
    assert.ok(Math.abs(rests[rest!].height - BED.top) < 0.05 && rests[rest!].clear >= 0.45);
  }
});

test("FA-E-32 Betten, Fenster und Vorhänge stehen im Grundriss, wo die Modelle sie erwarten", () => {
  const at = (id: string) => base.assets.find((a: { id: string }) => a.id === id).at as [number, number];
  for (const [i, x] of BED.x.entries()) assert.deepEqual(at(`krankenfluegel-bett-${i + 1}`), [Math.round(x * 200), Math.round(BED.z * 200)]);
  for (const [i, x] of WINDOW.x.entries()) {
    assert.deepEqual(at(`krankenfluegel-fenster-${i + 1}`), [Math.round(x * 200), 0]);
    assert.ok(Math.abs(x - (BED.x[i * 2] + BED.x[i * 2 + 1]) / 2) < 0.01, "ein Fenster steht nicht zwischen zwei Betten");
  }
  assert.ok(WINDOW.sill + WINDOW.spring + WINDOW.half < ROD.y && ROD.y < VAULT.spring, "die Stange hängt vor dem Bogen oder im Gewölbe");
});

test("FA-E-31 Beim Lauschen sind alle sechs Fußgitter mit ihren Nummern im Bild", () => {
  const { position: eye, target, fov } = read("world3d/krankenfluegel/cameras.json").cameras["r02-lauschen"], sub = (a: number[], b: number[]) => a.map((v, i) => v - b[i]), dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
  const long = Math.hypot(...sub(target, eye)), ahead = sub(target, eye).map((v) => v / long), flat = Math.hypot(ahead[0], ahead[2]), right = [-ahead[2] / flat, 0, ahead[0] / flat];
  const up = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]], half = Math.tan((fov * Math.PI) / 360);
  for (const x of BED.x) for (const s of [-1, 1]) {
    const p = sub([x + (s * BED.w) / 2, 0.55, BED.z + BED.l / 2], eye), deep = dot(p, ahead);
    assert.ok(Math.abs(dot(p, right)) < deep * half * (16 / 9) && Math.abs(dot(p, up)) < deep * half, `Bett bei ${x} m steht nicht ganz im Bild`);
  }
});

test("FA-E-31 Steht Vita ganz links oder rechts, reicht die Seitenwand bis über den Bildrand hinaus, auch in 21:9", () => {
  const view = standardView(base), xs = (room.walkable.outer as number[][]).map(([x]) => x!), half = Math.tan((view.fov * Math.PI) / 360);
  for (const aspect of [16 / 9, 21 / 9]) for (const [x, wall] of [[Math.min(...xs), 0], [Math.max(...xs), ROOM.w]] as const) {
    // Die Kamera schaut gerade nach hinten. Hier trifft ihr Bildrand die Wand, davor wäre neben der Wand der Himmel zu sehen
    const { position: [eye, , z] } = followed(view, [x, 1000]), edge = z - Math.abs(eye - wall) / (half * aspect);
    assert.ok(edge < FRONT - 0.1, `Vita bei ${x}: Bildrand trifft die Wand bei ${edge.toFixed(2)} m, sie endet bei ${FRONT} m`);
  }
});

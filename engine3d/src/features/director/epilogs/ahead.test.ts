// Schattenbilder entstehen vorab und in Stücken (FA-E-79), ohne Browser: gleiche Zeichnung wie am Stück, gleiche Folge, wenig je Bild.
import assert from "node:assert/strict";
import test from "node:test";
import type { Texture } from "three/webgpu";
import type { Shadow } from "@engine/core/epilogs/epilog.ts";
import { epilogLook } from "../../../world/epilogSchema.ts";
import { PACE } from "./ahead.ts";
import { createBlend, TIMES } from "./blend.ts";
import { drawMasks, drawOwn, drawPicture, maskSizeOf, sizeOf } from "./draw.ts";
import { layoutOf, type Want } from "./layout.ts";
import { litSkin } from "./litSkin.ts";
import { pen } from "./pen.fixture.ts";
import { createWall } from "./wall.ts";

const DT = 1 / 60, VIEW = { position: [0, 2, 4], target: [0, 2, 0], fov: 40 }, BOX = "M-0.2 0L0.2 0L0.2 1L-0.2 1Z", logs = new Map<object, string[]>();
(globalThis as { document?: unknown }).document = { createElement: () => { const { c, log, canvas } = pen(1, 1); logs.set(canvas, log); return Object.assign(canvas, { getContext: () => c }); } };
const names = ["anna", "bert", "cleo"], person = { shape: "mensch", height: 1.2, color: "#336699" }, part = { shape: "bogen", at: [0.5, 0], height: 1 };
const lit = epilogLook.parse({ position: [0, 2, 0], size: [3, 2], camera: "wand", shapes: { mensch: BOX, bogen: BOX }, figures: Object.fromEntries(names.map((n) => [n, person])), light: { color: "#ffb066", at: [0, 0], size: [1.3, 0.8] }, pictures: { b: { set: [part, part] }, d: { light: "#aabbcc", set: [part] } } });
const flat = epilogLook.parse({ ...lit, light: undefined, pictures: undefined });
const row = (picture: string, ...as: Shadow["as"][]): Want => ({ picture, figures: as.map((shade, i) => ({ figure: names[i]!, as: shade, own: false })) });
const golden: Want = { picture: "c", figures: names.map((figure, i) => ({ figure, as: "golden", own: i === 1 })) };
const STORY = [row("a", "filled", "outline"), row("b", "golden", "filled", "filled"), golden, row("d", "golden"), row("a", "filled", "outline")];

/** Zeichnung am Stück, so wie sie vorher im Augenblick des Wechsels entstand */
function whole(look: typeof lit, want: Want, last: Want | undefined, own = false): string[] {
  const size = look.light ? maskSizeOf(look, own ? 0.5 : 1) : sizeOf(look), { c, log } = pen(size.width, size.height);
  if (!look.light) drawPicture(c, look, want, own); else if (own) drawOwn(c, look, layoutOf(look, want)); else drawMasks(c, look, layoutOf(look, want, last));
  return log;
}

/** Spielt die Folge: `click(t)` sagt, welches Bild zur Zeit `t` dran ist. Liefert jedes neue Bild mit Zeitpunkt und seiner Zeichnung. */
function play(look: typeof lit, sec: number, click: (t: number) => number, next = (i: number): Want | undefined => STORY[i + 1]) {
  const uploads: Texture[] = [], seen: { frame: number; log: string[]; loaded: boolean }[] = [], strokes: number[] = [];
  const wall = createWall(look, VIEW, { upload: (t) => void uploads.push(t) }), total = () => [...logs.values()].flat().filter((l) => /^(fill|stroke)( |$)/.test(l)).length;
  let shown = wall.maps.now.value;
  for (let frame = 0; frame * DT < sec; frame++) {
    const i = click(frame * DT), before = total();
    wall.update(DT, STORY[i], () => next(i));
    strokes.push(total() - before);
    const now = wall.maps.now.value;
    if (now === shown) continue;
    shown = now;
    const log = logs.get(now.image as object)!;
    seen.push({ frame, log: log.slice(), loaded: uploads.includes(now) });
  }
  return { wall, seen, most: Math.max(...strokes) };
}
/** Hat die Fläche zuletzt genau diese Zeichnung bekommen? */
const endsWith = (log: string[], want: string[]) => assert.deepEqual(log.slice(-want.length), want);

for (const [name, look] of [["mit light", lit], ["ohne light", flat]] as const) {
  test(`FA-E-79: In Ruhe wechselt jedes Bild im selben Augenblick wie bisher und zeigt dieselbe Zeichnung (${name})`, () => {
    const at = (t: number) => Math.min(Math.floor(t / 9), STORY.length - 1), { seen, most } = play(look, 45, at), old: { frame: number; log: string[] }[] = [];
    const rules = look.light ? litSkin(look, () => 1, () => false).rules : {};
    let frame = 0;
    const blend = createBlend((slot, want, last) => { if (slot === "now") old.push({ frame, log: whole(look, want, last) }); }, rules);
    for (; frame * DT < 45; frame++) blend.update(DT, STORY[at(frame * DT)]);
    assert.equal(old.length, STORY.length);
    // Nur das erste Bild braucht einen Augenblick: So lange bleibt das Licht aus.
    assert.ok(seen[0]!.frame > 0 && seen[0]!.frame <= 6, `${seen[0]!.frame}`);
    assert.deepEqual(seen.slice(1).map((s) => s.frame), old.slice(1).map((s) => s.frame));
    seen.forEach((s, i) => { endsWith(s.log, old[i]!.log); assert.ok(s.loaded, "liegt vor dem Wechsel auf der Grafikeinheit"); });
    // Höchstens drei Stücke je Bild, ohne light hat eine Figur Fläche und Strich.
    assert.ok(most <= PACE.wanted * (look.light ? 1 : 2), `${most}`);
  });
}

test("FA-E-79: Wer schnell weiterklickt, sieht trotzdem richtige Bilder und am Ende das letzte", () => {
  for (const pause of [0.05, 0.13, 0.4, 0.83, 1.1]) {
    const { seen, most } = play(lit, STORY.length * pause + 6, (t) => Math.min(Math.floor(t / pause), STORY.length - 1));
    let last: Want | undefined, from = 0;
    for (const { log } of seen) {
      const i = STORY.findIndex((want, n) => { const ref = whole(lit, want, last); return n >= from && log.slice(-ref.length).join() === ref.join(); });
      assert.ok(i >= 0, `alle ${pause} s: ein falsches Bild`);
      last = STORY[i]; from = i;
    }
    assert.equal(from, STORY.length - 1, `alle ${pause} s: das letzte Bild fehlt`);
    assert.ok(most <= PACE.wanted, `${most}`);
  }
});

test("FA-E-79: Kommt ein anderes Bild als erwartet, fällt die halbe Zeichnung weg, und das richtige entsteht", () => {
  for (const wait of [TIMES.blend + 0.05, 4]) {
    const { seen } = play(lit, wait + 3, (t) => (t < wait ? 0 : 3), () => STORY[1]);
    assert.equal(seen.length, 2);
    endsWith(seen[1]!.log, whole(lit, STORY[3]!, STORY[0]));
    assert.equal(seen[1]!.log.filter((l) => l.startsWith("save")).length, seen[1]!.log.filter((l) => l.startsWith("restore")).length);
  }
});

test("FA-E-79: Eigene Farben sind gezeichnet, bevor sie zu sehen sind, auch bei einem Bild je Sekunde", () => {
  // „Bewegung verringern“: Das Gold steigt nicht auf, die Farben kommen also am frühesten.
  const all: Want = { picture: "c", figures: names.map((figure) => ({ figure, as: "golden", own: true })) }, wall = createWall(lit, VIEW, { calm: () => true }), empty = wall.maps.now.value;
  while (wall.maps.now.value === empty) wall.update(DT, all);
  wall.update(1, all); wall.update(1, all);
  endsWith(logs.get(wall.maps.own.value.image as object)!, whole(lit, all, undefined, true));
});

test("FA-E-79: Geht das Licht mitten im Vorauszeichnen aus, sind alle Flächen frei", () => {
  const wall = createWall(lit, VIEW);
  for (let t = 0; t < 1; t += DT) wall.update(DT, STORY[0], () => STORY[1]);
  assert.equal(wall.held, 2);
  for (let t = 0; t < TIMES.light + 0.1; t += DT) wall.update(DT, undefined);
  assert.equal(wall.held, 0);
});

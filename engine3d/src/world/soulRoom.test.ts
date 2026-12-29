// Leuchtfarbe nach Spielstand im Raum (`souls`, FA-E-76): Der Kern setzt Flags, die Figur im Raum wechselt die Farbe.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { Color, Group, PerspectiveCamera, Scene, type Mesh } from "three/webgpu";
import { validateContent } from "@engine/core/content/validate.ts";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import type { FigureNight } from "../materials/night.ts";
import { createActors } from "./actors.ts";
import { indexNodes } from "./assets.ts";
import type { SceneEvents } from "./context.ts";
import { rich } from "./figureLight.ts";
import { nightLookSchema } from "./nightLook.ts";
import { noCanvas } from "./noCanvas.ts";
import { composeRooms } from "./room3d.ts";
import { createStage } from "./stage.ts";
import { body, spec } from "./testFigure.ts";
import { bindSpeech3D } from "../ui/bindSpeech3D.ts";

const GAME = path.join(ROOT, "e2e/fixtures/graukasten"), ROOM = "probe-diele", OTHER = "probe-kammer", KEY = "figur-kolben";
const NIGHT = nightLookSchema.parse(JSON.parse(fs.readFileSync(`${ROOT}world3d/figurenlook/stufen.json`, "utf8")));
const /** Farbe der Sprechblase aus character.json */ TEXT = "#f0b27a", OWN = "#9ab4ff", FIRST = "#c9c0b8", SECOND = "#70d0a0", GUEST = { soul: OWN, souls: [{ if: { flag: "a.stufe-2" }, soul: SECOND, glint: 0 }, { if: { flag: "a.stufe-1" }, soul: FIRST }] };

/** Dieselbe Figur steht in zwei Räumen, der zweite kommt erst mit `enter` ins Bild */
function play(t: TestContext) {
  noCanvas(t);
  const files = structuredClone(readContent(path.join(GAME, "content")).files) as Record<string, { characters?: object[]; textColor?: string }>;
  files["content/characters/kolben/character.json"]!.textColor = TEXT;
  for (const room of [ROOM, OTHER]) files[`content/rooms/${room}/room.json`]!.characters = [{ character: "kolben", x: 670, y: 420, facing: "front", walkTo: { x: 640, y: 520 }, verbs: { look: [] } }];
  const { content, errors } = validateContent(files), { rooms, issues } = composeRooms(structuredClone(readWorld(GAME).files));
  assert.deepEqual([errors, issues], [[], []]);
  const { root, clips } = body();
  root.traverse((o) => { if ((o as Mesh).isMesh) Object.assign(o.userData, { dark: "leuchten-figur", color: OWN }); });
  // Ohne Blick hätte sie keine Augenpunkte
  const blick = Object.assign(new Group(), { name: "anchor:blick", userData: { name: "anchor:blick" } }); blick.position.set(0, 0.1, 0.09); root.getObjectByName("head")!.add(blick);
  const host = createRuntimeHost(createRuntime(content, { room: ROOM, spawn: "start" })), stage = createStage({ scene: new Scene(), content, worlds: new Map([...rooms].map(([id, r]) => [id, r.room])), assets: new Map(), onHit: () => undefined });
  const actors = createActors({ host, stage, events: createEventBus<SceneEvents>(), assets: new Map([["kolben", { root, node: indexNodes(root), clips: [...clips, Object.assign(clips[0]!.clone(), { name: "talk" })] }]]), players: ["lio"], figures: new Map([["kolben", spec({ acquaintance: GUEST })]]), nightLook: NIGHT, camera: new PerspectiveCamera() });
  stage.setActive(ROOM); stage.show([ROOM]); actors.reset(ROOM, { player: true }); actors.refresh();
  /** Weicht die Figur in diesem Raum von der Farbe ab? Leuchtendes Netz und Licht auf dem Gesicht */
  const shows = (soul: string, room = ROOM) => {
    const nets: Mesh[] = [];
    actors.view(KEY, room)!.root.traverse((o) => { if (o.name.endsWith("-dunkel")) nets.push(o as Mesh); });
    assert.ok(nets.length > 0);
    const { tint, color, figure } = nets[0]!.userData as { tint?: Color; color: string; figure: FigureNight }, near = (a: Color, b: Color) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 1e-6;
    return near(tint ?? new Color(color), new Color(soul)) && near(figure.soul, rich(new Color(soul)));
  };
  /** Glanz ihrer Augenpunkte, ohne Wechsel steht dort nichts */
  const glints = (room = ROOM) => { const found: unknown[] = []; actors.view(KEY, room)!.root.traverse((o) => { if (o.name === "augenpunkt") found.push(o.userData.glint); }); return found; };
  /** Farbe der Sprechblase und was sie nach jedem Bild anfasst. Der Kopf ist nicht im Bild, damit zählt nur die Farbe. */
  const color = { now: "", writes: 0 }, frames: (() => void)[] = [], style = { setProperty() {}, get color() { return color.now; }, set color(next: string) { color.now = next; color.writes++; } };
  const bubble = { hidden: true, textContent: "", offsetWidth: 0, offsetHeight: 0, dataset: {}, parentElement: null, style, setAttribute() {}, removeAttribute() {} } as unknown as HTMLElement;
  t.after(bindSpeech3D(bubble, host, { headAt: () => undefined, textColorOf: actors.textColorOf, onFrame: (frame) => { frames.push(frame); return () => {}; }, dismissed: { has: () => false, onChange: () => () => {} } }));
  const say = (speaker: string, text = "Ein Satz") => { host.runtime.dispatch({ type: "skip" }); host.runtime.runEffects([{ type: "say", speaker, text }]); assert.equal(host.runtime.state.speech?.character, speaker); };
  return { run: host.runtime, shows, glints, color, say, change(room: string) { stage.setActive(room); }, enter() { stage.show([ROOM, OTHER], { all: true }); actors.refresh(); }, tick(seconds: number) { for (let i = 0; i < Math.round(seconds * 60); i++) { actors.update(1 / 60); for (const frame of frames) frame(); } } };
}

test("FA-E-76: Ein Flag wechselt die Farbe der Figur im Bild weich, in einem Raum, den man betritt, steht sie sofort", (t) => {
  const { run, shows, glints, enter, tick } = play(t);
  tick(0.1);
  assert.ok(shows(OWN));
  run.setFlag("a.stufe-1"); tick(1);
  assert.ok(!shows(OWN) && !shows(FIRST), "nach 1 s ist sie unterwegs");
  tick(1.1); assert.ok(shows(FIRST), "nach 2 s ist sie da");
  run.setFlag("a.stufe-2"); enter();
  assert.ok(shows(SECOND, OTHER), "im neuen Raum steht die Farbe ohne ein einziges Bild Übergang");
  assert.deepEqual([glints(OTHER), glints()], [[0, 0], [1, 1]], "dort steht auch der Glanz sofort");
  tick(2.1); assert.ok(shows(SECOND)); assert.deepEqual(glints(), [0, 0], "im Bild vergeht er mit dem Wechsel");
});

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test("FA-E-76: Die Sprechblase wechselt mit der Figur: weich mitten im Satz, sofort nach dem Raumwechsel, ohne Eintrag bleibt `textColor`", (t) => {
  const { run, color, say, tick, enter, change } = play(t);
  tick(0.1); say("kolben"); tick(0.1);
  assert.equal(color.now, TEXT, "ohne Eintrag gilt `textColor`");
  run.setFlag("a.stufe-1");
  let last = channels(color.now);
  assert.deepEqual(last, channels(TEXT), "sie beginnt bei der alten Farbe");
  for (let i = 0; i < 119; i++) {
    tick(1 / 60);
    const now = channels(color.now);
    assert.ok(now.every((c, k) => Math.abs(c - last[k]!) <= 6), `Sprung in Bild ${i}: ${last} → ${now}`);
    last = now;
    if (i === 60) { assert.ok(![TEXT, FIRST].includes(color.now), "nach 1 s ist sie unterwegs"); const half: string = color.now; say("kolben", "Der nächste Satz"); assert.equal(color.now, half, "ein neuer Satz fängt nicht von vorn an"); }
  }
  tick(0.1); assert.equal(color.now, FIRST, "nach 2 s ist sie da");
  say("lio"); assert.equal(color.now, run.content.characters.get("lio")!.def.textColor, "andere Figuren behalten ihre Farbe");
  say("kolben"); assert.equal(color.now, FIRST, "der nächste Satz beginnt in der Farbe, die gilt");
  run.dispatch({ type: "skip" }); run.runEffects([{ type: "clearFlag", flag: "a.stufe-1" }]); say("kolben"); assert.equal(color.now, FIRST, "auch zurück geht es weich"); tick(2.1); assert.equal(color.now, TEXT, "gilt wieder `soul`, kommt `textColor` zurück");
  const { writes } = color; tick(1); assert.equal(color.writes, writes, "in Ruhe schreibt sie nichts");
  run.setFlag("a.stufe-2"); enter(); change(OTHER); tick(1 / 60);
  assert.equal(color.now, SECOND, "im neuen Raum steht sie sofort");
});

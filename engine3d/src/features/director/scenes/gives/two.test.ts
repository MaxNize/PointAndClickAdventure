// Zwei Übergaben an derselben Figur (FA-E-41), mit nachgebauten Skeletten, ohne Bild. So trifft es den Prüfungssaal: Prüfungsstück und Splitter.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3, type Object3D } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { WorldContext } from "../../../../world/context.ts";
import type { Give } from "../../../../world/sceneSchema.ts";
import type { StageRoom } from "../../../../world/stage.ts";
import { createGives } from "./index.ts";
import { actor, IN_CLIP, thing } from "./testBody.ts";

const FRAME = 1 / 60, THING: [number, number, number] = [0.06, 0.09, 0.06];
/** Geber und Spielfigur, die einen Kolben in der Hand hat. `play` spielt alle Bilder und liefert je Bild, was `see` liest. */
function hall(gives: Record<string, Give>) {
  const giver = actor(0, Math.PI / 2), player = actor(0.8, -Math.PI / 2), flags = new Set<string>(), given = new Map(Object.keys(gives).map((name): [string, Object3D] => [name, thing(THING)]));
  const host = { clock: 0, onCommand: () => () => {}, runtime: { events: createEventBus(), state: { flags, inventory: new Map(), cutscenes: [] } } }, room = { id: "saal", world: { gives }, given, group: { visible: true } };
  const stage = { active: room, marks: { names: new Set() } }, regie = createGives({ host, stage, actor: (key: string) => (key === PLAYER ? player : giver) } as unknown as Pick<WorldContext, "host" | "stage" | "actor">);
  regie.room(room as unknown as StageRoom); regie.warmed("saal");
  return {
    giver, player, item: (name: string) => given.get(name)!,
    play<T>(sec: number, on: string[], see: () => T): T[] {
      for (const f of on) flags.add(f);
      return Array.from({ length: Math.round(sec / FRAME) }, () => { host.clock += FRAME * 1000; giver.rest(); player.rest(true); regie.update(); return see(); });
    },
  };
}
const passing = (more: Partial<Give> = {}): Give => ({ asset: "splitter", from: "gutta", to: "player", hands: "beide", held: { flag: "da" }, given: { flag: "gegeben" }, ...more }), idle = passing({ held: { flag: "nie" }, given: { flag: "nie" } });
const palm = (body: ReturnType<typeof actor>, side: "l" | "r") => body.root.getObjectByName(`index_${side}_0`)!.getWorldPosition(new Vector3());

test("FA-E-41: Ein zweiter, unsichtbarer Eintrag ändert nichts an der Figur, die gerade nimmt, egal in welcher Reihenfolge", () => {
  const run = (gives: Record<string, Give>) => { const h = hall(gives), see = () => [...h.giver.places("prop_l", "prop_r"), ...h.player.places("prop_l", "prop_r")]; return [...h.play(2, ["da"], see), ...h.play(5, ["gegeben"], see)]; };
  const alone = run({ splitter: passing() });
  for (const both of [run({ splitter: passing(), stueck: idle }), run({ stueck: idle, splitter: passing() })]) assert.deepEqual(both, alone);
});

test("FA-E-41: Wer nichts greift oder nur mit links, dessen Kolben bleibt, wo ihn der Clip hält", () => {
  const h = hall({ stueck: idle, splitter: passing({ hands: "links" }) }), prop = h.player.root.getObjectByName("prop_r")!;
  for (const kept of [...h.play(2, ["da"], () => prop.position.equals(IN_CLIP.at) && prop.quaternion.equals(IN_CLIP.turn)), ...h.play(5, ["gegeben"], () => prop.position.equals(IN_CLIP.at))]) assert.ok(kept);
});

test("FA-E-41: In jeder Hand etwas anderes: Beide liegen am Gegenstand, auch wenn sich der Geber für das zweite vorbeugt", () => {
  const carried = (hands: "links" | "rechts", held: string): Give => ({ asset: "stueck", from: "gutta", hands, held: { flag: held } });
  for (const names of [["stueck", "splitter"], ["splitter", "stueck"]]) {
    const all = { stueck: carried("rechts", "traegt"), splitter: passing({ hands: "links", offers: { flag: "reicht" } }) } as Record<string, Give>, h = hall(Object.fromEntries(names.map((n) => [n, all[n]!])));
    const near = () => (["stueck", "splitter"] as const).map((n, i) => palm(h.giver, i ? "l" : "r").distanceTo(h.item(n).position)), still = h.play(3, ["traegt", "da"], near).at(-1)!, leaning = h.play(3, ["reicht"], near).at(-1)!;
    leaning.forEach((d, i) => assert.ok(Math.abs(d - still[i]!) < 0.01, `${names.join(", ")}: Hand ${d.toFixed(3)} statt ${still[i]!.toFixed(3)} m vom Gegenstand`));
  }
});

test("FA-E-41: Greifen zwei mit derselben Hand, führt sie, wer später kam, ohne Sprung und unabhängig von der Reihenfolge in der Datei", () => {
  const first: Give = { asset: "stueck", from: "player", hands: "links", held: { flag: "traegt" } }, second = passing({ hands: "links" });
  const run = (gives: Record<string, Give>) => { const h = hall(gives), see = () => palm(h.player, "l"); return [...h.play(2, ["traegt", "da"], see), ...h.play(4, ["gegeben"], see)]; };
  const one = run({ stueck: first, splitter: second }), other = run({ splitter: second, stueck: first });
  one.forEach((at, i) => { assert.ok(at.distanceTo(other[i]!) < 1e-9); assert.ok(i === 0 || at.distanceTo(one[i - 1]!) < 0.05, `Bild ${i}: springt`); });
});

test("FA-E-41: Hängt der Kolben schon am Gürtel, bleibt er dort, auch wenn die Hand für einen zweiten Gegenstand zugreift", () => {
  const h = hall({ stueck: { asset: "stueck", from: "player", hands: "rechts", held: { flag: "traegt" } }, splitter: passing() }), flask = () => h.player.root.getObjectByName("prop_r")!.getWorldPosition(new Vector3());
  const hung = h.play(3, ["traegt", "da"], flask).at(-1)!;
  for (const at of h.play(4, ["gegeben"], flask)) assert.ok(at.distanceTo(hung) < 1e-6, `${at.distanceTo(hung).toFixed(3)} m vom Gürtel`);
});

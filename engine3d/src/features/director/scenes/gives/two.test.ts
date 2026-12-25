// Zwei Übergaben an derselben Figur (FA-E-41), mit nachgebauten Skeletten, ohne Bild. So trifft es den Prüfungssaal: Prüfungsstück und Splitter.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3, type Object3D } from "three/webgpu";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { WorldContext } from "../../../../world/context.ts";
import { createHeldPlaces } from "../../../../world/held.ts";
import type { Give } from "../../../../world/sceneSchema.ts";
import type { StageRoom } from "../../../../world/stage.ts";
import { createGives } from "./index.ts";
import { actor, IN_CLIP, thing } from "./testBody.ts";

const FRAME = 1 / 60, THING: [number, number, number] = [0.06, 0.09, 0.06];
/** Geber und Spielfigur, die einen Kolben in der Hand hat. `play` spielt alle Bilder und liefert je Bild, was `see` liest. */
function hall(gives: Record<string, Give>) {
  const giver = actor(0, Math.PI / 2), player = actor(0.8, -Math.PI / 2), flags = new Set<string>(), held = createHeldPlaces(), given = new Map(Object.keys(gives).map((name): [string, Object3D] => [name, thing(THING)]));
  const host = { clock: 0, onCommand: () => () => {}, runtime: { events: createEventBus(), state: { flags, inventory: new Map(), cutscenes: [] } } }, room = { id: "saal", world: { gives }, given, group: { visible: true } };
  const stage = { active: room, marks: { names: new Set() } }, regie = createGives({ host, stage, held, actor: (key: string) => (key === PLAYER ? player : giver) } as unknown as Pick<WorldContext, "host" | "stage" | "actor" | "held">);
  const enter = () => { const part = regie.room(room as unknown as StageRoom)!; regie.warmed("saal"); return part; };
  let part = enter();
  return {
    giver, player, held, room, flags, item: (name: string) => given.get(name)!,
    leave: () => part.dispose!(),
    /** Der Raum kommt neu gebaut wieder, mit neuen Gegenständen. */
    again() { for (const name of given.keys()) given.set(name, thing(THING)); part = enter(); },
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

test("FA-E-41: „raise“ hebt auf die Höhe über dem Boden, solange die Bedingung gilt, ohne Sprung und mit der Hand daran", () => {
  const h = hall({ splitter: { asset: "splitter", from: "player", hands: "links", held: { flag: "traegt" }, raise: { when: { flag: "hoch" }, to: 1.45, ms: 1200 } } }), at = () => h.item("splitter").position.clone();
  const see = () => ({ at: at(), hand: palm(h.player, "l").distanceTo(at()) }), low = h.play(2, ["traegt"], see), up = h.play(1.5, ["hoch"], see);
  h.flags.delete("hoch");
  const down = h.play(1.5, [], see), all = [...low.slice(60), ...up, ...down];
  assert.ok(Math.abs(up.at(-1)!.at.y - 1.45) < 1e-6 && Math.abs(0.8 - up.at(-1)!.at.x - 0.42) < 1e-6, `oben bei ${up.at(-1)!.at.toArray().join(" / ")}`);
  assert.ok(up[50]!.at.y < 1.45 && up[80]!.at.y === up.at(-1)!.at.y, "nach 1,2 s oben");
  assert.ok(down.at(-1)!.at.distanceTo(low.at(-1)!.at) < 1e-6, "danach wieder unten");
  all.forEach((f, i) => { assert.ok(f.hand < 0.12, `Bild ${i}: Hand ${f.hand.toFixed(3)} m weg`); assert.ok(i === 0 || f.at.distanceTo(all[i - 1]!.at) < 0.02, `Bild ${i}: springt`); });
});

test("FA-E-41: Wo etwas gehalten wird, steht auch für das Licht bereit, und mit dem Raum ist es weg", () => {
  const h = hall({ splitter: passing({ hands: "links" }) }), place = () => h.held.of("saal", "splitter")?.at.distanceTo(h.item("splitter").position);
  assert.equal(h.play(0.1, [], place).at(-1), undefined, "noch hält es niemand");
  for (const off of h.play(3, ["da"], place).slice(1)) assert.ok(off! < 0.03);
  h.room.group.visible = false;
  assert.equal(h.play(0.1, [], place).at(-1), undefined);
  h.room.group.visible = true;
  assert.ok(h.play(0.1, [], place).at(-1)! < 0.03);
});

test("FA-E-31: Geht der Raum, während jemand etwas hochhält, hängt nichts mehr daran, und kommt er neu gebaut wieder, ist es gleich im ersten Bild oben", () => {
  const h = hall({ splitter: { asset: "splitter", from: "player", hands: "links", held: { flag: "traegt" }, raise: { when: { flag: "hoch" }, to: 1.45, ms: 1200 } } }), see = () => h.item("splitter").position.clone();
  h.play(2, ["traegt"], see);
  const up = h.play(1.5, ["hoch"], see).at(-1)!, old = h.item("splitter");
  h.leave();
  assert.equal(h.held.of("saal", "splitter"), undefined, "daran hinge sonst noch die Lampe");
  h.player.root.position.x += 1;
  h.play(0.5, [], see);
  assert.ok(old.position.equals(up), "der alte Gegenstand folgt niemandem mehr");
  h.player.root.position.x -= 1;
  h.again();
  const first = h.play(FRAME, [], see)[0]!;
  assert.ok(first.distanceTo(up) < 1e-6, `${first.toArray().join(" / ")} statt ${up.toArray().join(" / ")}`);
  assert.ok(h.held.of("saal", "splitter")!.at.distanceTo(first) < 0.03);
});

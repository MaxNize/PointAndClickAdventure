import assert from "node:assert/strict";
import test from "node:test";
import { AnimationClip, Group, NumberKeyframeTrack, Object3D } from "three";
import { indexNodes, type LoadedAsset } from "./assets.ts";
import { createClipPlayer } from "./clipPlayer.ts";
import { actorClip, actorState } from "./clips.ts";
import { createRigFigure } from "./rigFigure.ts";
import { content, worlds } from "./testWorld.ts";
import { body, spec } from "./testFigure.ts";

const near = (a: number, b: number, what = "") => assert.ok(Math.abs(a - b) < 1e-3, `${what} ${a} statt ${b}`);
const slide = (name: string, node: string, to: number) => new AnimationClip(name, 2, [new NumberKeyframeTrack(`${node}.position[x]`, [0, 2], [0, to])]);

function bird(): LoadedAsset {
  const root = new Group(), wing = new Object3D(), curtain = new Object3D();
  wing.name = "fluegel"; curtain.name = "bahn";
  root.add(wing, curtain);
  return { root, node: indexNodes(root), clips: [slide("zucken", "fluegel", 1), slide("fliegen", "fluegel", 4), slide("auf", "bahn", 2)] };
}

test("FA-E-31: Clips stehen auf der Zeit aus drives, ruhende Schleifen geben den Knoten frei", () => {
  const asset = bird(), [wing, curtain] = asset.root.children as [Object3D, Object3D];
  const clips = [{ asset: "vogel", clip: "zucken", mode: "loop", time: 0 }, { asset: "vogel", clip: "fliegen", mode: "loop", time: 0 }, { asset: "vogel", clip: "auf", mode: "hold", time: 0 }, { asset: "fehlt", clip: "auf", mode: "hold", time: 0 }] as const satisfies readonly object[];
  const state = clips.map((c) => ({ ...c, time: 0 as number })), play = createClipPlayer(state, (id) => (id === "vogel" ? asset : undefined));
  play();
  near(wing.position.x, 0);
  state[1]!.time = 1; state[2]!.time = 2;
  play();
  near(wing.position.x, 2, "Flug allein");
  near(curtain.position.x, 2, "Ende des Vorhangs");
  state[1]!.time = 0; state[0]!.time = 1; state[2]!.time = 0.5;
  play();
  near(wing.position.x, 0.5, "Zucken allein");
  near(curtain.position.x, 0.5, "rückwärts");
});

test("FA-E-31: Figur zeigt den Clip des Raums statt idle und talk, fehlt er, den gewöhnlichen", () => {
  const { root, clips } = body(), high = root.getObjectByName("head")!.position.y;
  const nod = (name: string, by: number) => new AnimationClip(name, 1, [new NumberKeyframeTrack("head.position[y]", [0, 1], [high + by, high + by])]);
  const figure = createRigFigure({ root: root as Group, node: indexNodes(root), clips: [...clips, nod("wippen", 0.5), nod("spielen", 0.9)] }, spec());
  const head = figure.root.getObjectByName("head")!;
  const height = () => { for (let i = 0; i < 60; i++) figure.update(1 / 60, { speed: 0, turnLeft: 0 }); return head.position.y; };
  const rest = height();
  figure.setClips({ idle: "wippen", talk: "spielen" });
  near(height() - rest, 0.5, "Ruhe");
  figure.setActivity("talk");
  assert.ok(height() - rest > 0.8, "Rede");
  figure.setClips({ idle: "gibt-es-nicht" });
  figure.setActivity("idle");
  assert.ok(Math.abs(height() - rest) < 0.02, "fehlender Clip");
});

test("FA-E-31: Kolben spielt nur im Stück mit großen Gesten, jedes Flag unter actors gibt es", () => {
  const talk = (flags: string[], cutscenes: string[]) => actorClip(worlds.get("buehne")!, "kolben", "talk", actorState({ flags: new Set(flags), inventory: new Map(), cutscenes }));
  assert.equal(talk(["buehne.vorhang-offen"], []), undefined, "Vorhang von Hand geöffnet");
  assert.equal(talk(["buehne.vorhang-offen"], ["theaterstueck"]), "spielen");
  assert.equal(talk([], ["theaterstueck"]), undefined);
  const known = JSON.stringify([...[...content.rooms.values()].map((r) => r.def), ...content.cutscenes.values()]);
  for (const w of worlds.values()) for (const { clips } of Object.values(w.actors)) for (const [, flag] of JSON.stringify(clips).matchAll(/"flag":"(.*?)"/g))
    assert.ok(flag!.startsWith("szene.") ? content.cutscenes.has(flag!.slice(6)) : known.includes(`"${flag}"`), `${w.id}: ${flag}`);
});

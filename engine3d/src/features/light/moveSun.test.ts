// Eine wandernde Sonne (stands.ts): Platz im Raum, Schattenkamera, Figuren und Türen bekommen denselben neuen Ort.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, Scene, Vector3, type DirectionalLight, type Light, type Object3D } from "three/webgpu";
import { createStage } from "../../world/stage.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { attachLights } from "./roomLight.ts";
import { WERKSTATT } from "./testRooms.ts";

// Der Graukasten malt seine Schilder auf eine Leinwand, Node hat keine.
const pen = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 10 }) : () => {}), set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ width: 1, height: 1, getContext: () => pen }) } });

const SUN = WERKSTATT.lights.find((l) => l.shadow && l.type === "sun")!, ROOM = WERKSTATT.room;
/** Richtung in Raumachsen: Raum- und Schattenlampen stehen darin, Figuren und Türen in Weltachsen. */
function way(light: Light, group: Object3D, local: boolean): Vector3 {
  const { position, target } = light as DirectionalLight, d = target.position.clone().sub(position);
  return (local ? d : d.transformDirection(group.matrixWorld.clone().invert())).normalize();
}

test("FA-E-34: Wandert die Sonne, ziehen Platz, Schattenkamera, Figuren und Türen mit", () => {
  const stage = createStage({ scene: new Scene(), content, worlds, assets: new Map(), onHit() {} });
  stage.setActive(ROOM);
  const light = attachLights(stage, [WERKSTATT], { baked: () => true }), { group } = stage.room(ROOM), rig = light.rigs.get(ROOM)!;
  group.updateWorldMatrix(true, false);
  const position = new Vector3(-3, 2.5, -4), target = new Vector3(1, 1, 2), wanted = target.clone().sub(position).normalize();
  const same = (l: Light, local: boolean, what: string) => assert.ok(way(l, group, local).distanceTo(wanted) < 1e-6, `${what}: ${way(l, group, local).toArray().join(" / ")}`);
  const cast = (lights: readonly Light[], what: string) => { const own = lights.find((l) => l.castShadow && l.intensity > 0 && l.color.equals(new Color(SUN.color))); assert.ok(own, what); return own; };
  const before = way(cast(light.figures.lights, "Figuren"), group, false);

  light.move(ROOM, SUN, position, target);
  for (const g of [light.figures, light.doors]) { g.follow(ROOM); g.update(1); }

  const lender = rig.lenders!.children.find((l) => l.name === SUN.name) as Light;
  same(rig.room.find((l) => l.name === SUN.name)!, true, "Platz im Raum");
  same(lender, true, "Schattenkamera");
  assert.ok(lender.position.distanceTo(position) < 1e-9, "Die Schattenkamera bleibt nah, sonst reicht ihre Tiefe nicht");
  same(cast(light.figures.lights, "Figuren"), false, "Figuren");
  same(cast(light.doors.lights, "Türen"), false, "Türen");
  assert.ok(before.distanceTo(wanted) > 0.3, "Vorher schien sie anders");
});

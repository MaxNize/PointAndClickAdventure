// Was die Kette nach einem Schnitt vergisst, ohne Grafikkarte: Gebaut wird die echte, gezeichnet nichts.
import assert from "node:assert/strict";
import test from "node:test";
import { mrt, normalView, output, pass, velocity } from "three/tsl";
import { PerspectiveCamera, Scene } from "three/webgpu";
import { buildChain, chainKey } from "./chain.ts";
import { createControls } from "./controls.ts";
import { FloorMotionNode } from "./floorMotion.ts";
import { AO, BLOOM, FLOOR, GODRAYS, QUALITY, SSR, type Quality } from "./quality.ts";

const none = () => undefined;

test("FA-E-33: Nach einem Schnitt vergisst die Kette auch, wo sich im Spiegelboden eben ein Umriss bewegt hat", (t) => {
  const { mock } = t.mock.method(FloorMotionNode.prototype, "forget"), camera = new PerspectiveCamera(), scenePass = pass(new Scene(), camera);
  scenePass.setMRT(mrt({ output, normal: normalView, velocity }));
  let asked = 0;
  const build = (floor: Quality["floor"]) => buildChain({ scenePass, camera, controls: createControls(), quality: { ...QUALITY.hoch, floor }, shafts: none, contact: none, floor: none, floorEffects: none, blending: () => { asked++; return false; }, later: (free) => free(), noTemporal: false });
  const chain = build(FLOOR.hoch);
  chain.beforeRender(false);
  assert.deepEqual([mock.callCount(), asked], [0, 1], "Ob Licht blendet, fragt sie in jedem Bild");
  chain.cut();
  assert.equal(mock.callCount(), 1);
  build(null).cut();
  assert.equal(mock.callCount(), 1, "ohne Spiegelboden gibt es nichts zu vergessen");
});

test("FA-E-98: Ein Wechsel zwischen zwei Güten lässt die Kette stehen, nur „aus“ baut sie um", () => {
  const { hoch } = QUALITY, key = chainKey(hoch);
  for (const [part, table] of Object.entries({ ao: AO, godrays: GODRAYS, ssr: SSR, floor: FLOOR, bloom: BLOOM })) for (const [name, value] of Object.entries(table))
    assert.equal(chainKey({ ...hoch, [part]: value }) === key, name !== "aus", `${part} ${name}`);
});

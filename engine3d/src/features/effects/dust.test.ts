import { createFakeGpu } from "../../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { DepthTexture, DirectionalLight, Vector3, type Mesh } from "three/webgpu";
import { float, texture } from "three/tsl";
import { evalNode } from "../../../tools/lib/evalNode.ts";
import { dust, fleeting } from "./dust.ts";
import { createShading } from "./shading.ts";

/** Anteil des neuen Bildes, den `@pmndrs/upscaler` bei dieser Maske mindestens nimmt (REACTIVE_STRENGTH) */
const fresh = (light: number) => 0.9 * evalNode(fleeting(float(light)))[0]!;

test("FA-E-36: Wo Staub leuchtet, hält die Kantenglättung nur wenige Bilder fest, sonst zieht er Striche. Ganz ohne Verlauf flimmerte er", () => {
  for (const light of [0.02, 0.1, 1, 20]) {
    const left = (1 - fresh(light)) ** 12;
    assert.ok(left < 0.05, `Licht ${light}: nach 12 Bildern stehen noch ${(left * 100).toFixed(1)} %`);
    assert.ok(fresh(light) < 0.5, `Licht ${light}: ${fresh(light).toFixed(2)} vom neuen Bild`);
  }
});

test("FA-E-36: Staub außerhalb der Lichtbahnen sieht man nicht, dort bleibt die Wand geglättet", () => {
  assert.equal(fresh(0), 0);
  assert.ok(fresh(1e-4) < 0.02);
});

test("FA-E-36: Der Staub schreibt seine Maske neben die Bewegung, und die der Fläche dahinter bleibt stehen", async () => {
  const { renderer, scene, main, draw } = await createFakeGpu(), codes: string[] = [];
  const { device } = renderer.backend as unknown as { device: GPUDevice }, make = device.createShaderModule.bind(device);
  device.createShaderModule = (d) => { codes.push(d.code); return make(d); };
  const { object } = dust({ name: "staub", emitter: { effect: "dust", node: "emit:staub", rate: 1 }, shading: createShading(texture(new DepthTexture(4, 4))), amount: 1, seed: 0.5, room: { min: [0, 0, 0], max: [4, 3, 4] }, below: () => 0 });
  const sun = new DirectionalLight();
  sun.position.copy(new Vector3(1, 2, 1));
  scene.add(object, sun);
  main.getTexture("velocity"); // legt das zweite Ziel an
  draw();
  const code = codes.find((c) => c.includes("output.m1 = "))!, name = /output\.m1 = (\w+);/.exec(code)?.[1], written = new RegExp(`let ${name} = (.*);`).exec(code)?.[1];
  assert.match(written ?? "", /^vec4<f32>\( 0\.0, 0\.0, .*[a-zA-Z].*, 1\.0 \)$/);
  assert.equal((object as Mesh).renderOrder, 10, "nach allem, was die Bewegung überschreibt");
});

test("FA-E-36: Schnee teilt sich die Maske mit dem Staub, dessen Werte bleiben: höchstens 0,3, die Hälfte bei Helligkeit 0,003, und kein Raumlicht", () => {
  const mask = (light: number) => evalNode(fleeting(float(light)))[0]!;
  assert.ok(Math.abs(mask(0.003) - 0.15) < 1e-9 && mask(1e6) <= 0.3 && mask(1e6) > 0.2999);
  const effect = dust({ name: "staub", emitter: { effect: "dust", node: "emit:staub", rate: 1 }, shading: createShading(texture(new DepthTexture(4, 4))), amount: 1, seed: 0.5, room: { min: [0, 0, 0], max: [4, 3, 4] }, below: () => 0 });
  assert.equal(effect.air, undefined);
});

import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three/webgpu";
import { float, vec3 } from "three/tsl";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { floorPolish, polishShell } from "./floorPolish.ts";
import { plainVelvet } from "./recipes-halls.ts";
import type { F, V3 } from "./surface.ts";

const bright = ([r = 0, g = 0, b = 0]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test("FA-E-33: Samt behält ohne eigenen Schimmer (Stufe Niedrig) sein Muster, auch flach gesehen", () => {
  // Dunkler Grund und helle Linie des Teppichs im Zimmer, linear
  const ground = vec3(new Vector3(0.05, 0.016, 0.025)) as V3, line = vec3(new Vector3(0.27, 0.025, 0.02)) as V3;
  for (const graze of [0, 0.4, 0.7, 1]) {
    const [dark, light] = [ground, line].map((c) => evalNode(plainVelvet(c, float(graze) as F))) as [number[], number[]];
    assert.ok(light[0]! / dark[0]! > 2, `Muster verschwindet bei ${graze}: ${(light[0]! / dark[0]!).toFixed(2)}`);
    assert.ok(bright(light) < 0.25, `Zu hell bei ${graze}`);
  }
});

test("FA-E-33: Die Politur eines Bodens steht am Netz und hängt an keinem Schalter der Grafik", () => {
  const shell = new Object3D(), polish = floorPolish() as unknown as { update(frame: object): void; value: number };
  polishShell({ id: "saal", floor: { polish: 0.9 } }, "saal-huelle", shell);
  assert.equal(shell.userData.polish, 0.9);
  // Genau dieser Wert kommt im Programm an, ohne Faktor aus dem Grafikmenü davor
  polish.update({ object: shell });
  assert.equal(polish.value, 0.9);
});

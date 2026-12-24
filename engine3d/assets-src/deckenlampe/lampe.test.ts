// Deckenlampe gegen Grundriss und Hülle: hängt mittig am Querträger, Birne und Schirm wo sie geplant sind.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { CROSS, GIRDER } from "../maschinenraum-huelle/layout.ts";
import { BULB, RIM } from "./layout.ts";

const read = (file: string) => JSON.parse(fs.readFileSync(file, "utf8"));

test("FA-E-32: Deckenlampe: hängt am mittleren Querträger, Maße wie im Grundriss", () => {
  const [name, box] = Object.entries(read("tools/content3d/grundriss.json").maschinenraum.objekte as Record<string, number[]>).find(([key]) => key.startsWith("deckenlampe"))!;
  const [ux, uz, cm] = name.match(/(\d+)\/(\d+)\/(\d+)/)!.slice(1).map(Number) as [number, number, number];
  assert.equal(BULB, cm / 100, "Höhe der Birne");
  assert.ok(Math.abs(2 * RIM.r - (box[1]! - box[0]!) * 0.005) < 1e-9, "Durchmesser des Schirms");
  const at = (read("world3d/maschinenraum/base.json").assets as { id: string; at: number[] }[]).find((a) => a.id === "deckenlampe")!.at;
  assert.deepEqual(at, [ux, uz], "Ort in world3d");
  assert.ok(CROSS.some((x) => Math.abs(x - ux * 0.005) < 1e-9), "kein Querträger über der Lampe");
  assert.ok(BULB < RIM.y && RIM.y < GIRDER.bottom, "Birne muss unter dem Rand hervorschauen");
});

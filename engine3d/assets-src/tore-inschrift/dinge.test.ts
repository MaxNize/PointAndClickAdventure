// Dinge im Hof der Tore: Die Klickkörper der Modelle liegen, wo die Graukästen lagen, geschaltete Teile sind da, und die Inschrift sagt,
// was Vita vorliest.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, type Mesh, type Object3D } from "three";
import { createKit, type V3 } from "../kit/index.ts";
import type { AssetDef } from "../kit/types.ts";
import bell from "../tore-glocke/index.ts";
import suitcase from "../tore-koffer/index.ts";
import lamp from "../tore-laterne/index.ts";
import hatch from "../tore-luke/index.ts";
import post from "../tore-poller/index.ts";
import inscription, { LINES } from "./index.ts";

type Grey = { box: V3; at: V3; turn?: number; hotspot?: string; part?: string };
type Room = { hotspots: Record<string, { verbs: { look: { text?: string }[] } }> };
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(new URL(`../../kapitel1/${file}`, import.meta.url), "utf8")) as T;
const { assets } = read<{ assets: { id: string; grey?: Grey[] }[] }>("world3d/tore/base.json"), room = read<Room>("content/rooms/tore/room.json");
/** Teile, die ein Signal schaltet, etwa Eis und Reif im Winter. Einen Graukasten haben sie nicht. */
const { signals } = read<{ signals: Record<string, { drives: { do: string; node?: string }[] }> }>("world3d/tore/tor.json");
const SIGNALLED = new Set(Object.values(signals).flatMap(({ drives }) => drives.flatMap((d) => (d.do === "show" && d.node ? [d.node.slice(5)] : []))));
const THINGS: readonly AssetDef[] = [inscription, bell, hatch, lamp, suitcase, post];

test("FA-E-40: Die Dinge im Hof der Tore sind dort anzuklicken, wo die Graukästen lagen", async () => {
  for (const def of THINGS) {
    const root = await def.build(createKit(def.id).kit), grey = assets.find((a) => a.id === def.id)!.grey!, parts = new Set<string>();
    root.updateMatrixWorld(true);
    root.traverse((o: Object3D) => { if (o.name.startsWith("part:")) parts.add(o.name.slice(5)); });
    assert.deepEqual([...parts].filter((p) => !SIGNALLED.has(p)), [...new Set(grey.flatMap((g) => g.part ?? []))], def.id);
    for (const { box, at, turn = 0, hotspot } of grey.filter((g) => g.hotspot)) {
      const body = root.getObjectByName(`hotspot:${hotspot}`) as Mesh, rest = body.matrixWorld.elements, size = new Box3().setFromBufferAttribute(body.geometry.attributes.position as never);
      const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 0.002, `${hotspot} ${what}: ${a.toFixed(3)} statt ${b}`);
      for (const [i, k] of (["x", "y", "z"] as const).entries()) near(size.max[k] - size.min[k], box[i]!, `Maß ${k}`);
      const mid = size.min.clone().add(size.max).multiplyScalar(0.5).applyMatrix4(body.matrixWorld);
      for (const [i, k] of (["x", "y", "z"] as const).entries()) near(mid[k], at[i]!, `Lage ${k}`);
      near((Math.atan2(-rest[2]!, rest[0]!) * 180) / Math.PI, turn, "Drehung");
    }
  }
});

test("FA-E-40: In den Stein ist gemeißelt, was Vita vorliest", () => {
  assert.equal(room.hotspots["hotspot-inschrift"]!.verbs.look[0]!.text, `„${LINES.join(" ")}“`);
});

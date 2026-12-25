// Regina löscht die Tischlampe: Hand am Rad, Füße am Platz, Übergang zur Ruhe, Standplatz im Zimmer. Was geliefert wurde, bleibt, wie es war.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Box3, Vector3, type Object3D, type Quaternion } from "three";
import { loadFigure } from "../../tools/check/figure.ts";
import { figureSchema } from "../../src/world/characterRig.ts";
import { buildAsset } from "../kit/export.ts";
import { createKit, type AssetDef } from "../kit/index.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import bed from "../bett-rechts/index.ts";
import table from "../nachttisch/index.ts";
import lamp from "../tischlampe/index.ts";
import asset from "./index.ts";
import { LAMP, withLamp } from "./loeschen.ts";

const ID = "regina-aurum-zimmerpartnerin", CLIP = "lampe-loeschen", [HOLD, LET_GO] = LAMP.hold, UP = new Vector3(0, 1, 0);
/** Standplatz im Zimmer in Metern und Blick in Grad, für die Szene. Steht auch in docs/figuren-import.md. */
const PLACE = { at: new Vector3(3.89, 0, 0.37), yaw: -105 };
const json = (name: string) => JSON.parse(fs.readFileSync(new URL(name, import.meta.url), "utf8")) as unknown;
const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url)), { glb } = await buildAsset(asset);
type Placed = { id: string; at: [number, number]; elevation?: number };
const { assets } = json("../../hauptspiel/world3d/zimmer/base.json") as { assets: Placed[] };

/** Asset an seinem Platz im Zimmer, 200 Einheiten sind ein Meter */
async function inRoom(def: AssetDef): Promise<Object3D> {
  const root = await def.build(createKit(def.id).kit), { at, elevation = 0 } = assets.find((a) => a.id === def.id)!;
  root.position.set(at[0] / 200, elevation, at[1] / 200); root.updateMatrixWorld(true);
  return root;
}
const toPlace = (v: Vector3) => v.clone().sub(PLACE.at).applyAxisAngle(UP, (-PLACE.yaw * Math.PI) / 180);
function spot(root: Object3D, name: string): Vector3 {
  let found: Vector3 | undefined;
  root.traverse((o) => { if (o.name === name) found = o.getWorldPosition(new Vector3()); });
  assert.ok(found, `${name} fehlt`);
  return found;
}
/** Rad des Dochts, wie es im Zimmer steht, aus Reginas Sicht */
const wick = toPlace(spot(await inRoom(lamp), "anchor:docht"));

type Moment = { t: number; at: (name: string, x?: number, y?: number, z?: number) => Vector3; points: Float64Array };
async function* during(from: number, to: number, count: number): AsyncGenerator<Moment> {
  const figure = await loadFigure(glb), names = new Map<string, Object3D>();
  figure.root.traverse((o) => { names.set((o.userData.name as string | undefined) ?? o.name, o); });
  for (let i = 0; i <= count; i++) { const t = from + ((to - from) * i) / count; yield { t, points: figure.points(CLIP, t), at: (name, x = 0, y = 0, z = 0) => names.get(name)!.localToWorld(new Vector3(x, y, z)) }; }
}
/** Kuppen von Daumen und Zeigefinger */
const tips = ({ at }: Moment) => [at("thumb_r_2", -0.0035, -0.01, 0.004), at("index_r_2", -0.0008, -0.009, 0.0015)] as const;

test("FA-E-35: Regina hält das Rad des Dochts zwischen Daumen und Zeigefinger, bis die Lampe aus ist", async () => {
  for await (const m of during(HOLD, LET_GO, 24)) {
    const [thumb, index] = tips(m), off = thumb.clone().lerp(index, 0.5).distanceTo(wick);
    assert.ok(off < 0.015, `${m.t.toFixed(2)} s: Griff ${(off * 1000).toFixed(0)} mm neben dem Rad`);
    for (const tip of [thumb, index]) { const far = tip.distanceTo(wick); assert.ok(far > 0.011 && far < 0.021, `${m.t.toFixed(2)} s: Fingerkuppe ${(far * 1000).toFixed(0)} mm von der Mitte des Rades`); }
  }
  for await (const m of during(0, 0.8, 4)) assert.ok(tips(m)[1].distanceTo(wick) > 0.05, "die Hand ist zu früh am Rad");
});

test("FA-E-35: Regina dreht das Rad wirklich, mindestens 45 Grad", async () => {
  const angles: number[] = [];
  for await (const m of during(HOLD, LET_GO, 24)) { const [thumb, index] = tips(m), d = index.sub(thumb), axis = new Vector3(...LAMP.axis).normalize(), side = UP.clone().cross(axis); angles.push((Math.atan2(d.y, d.dot(side)) * 180) / Math.PI); }
  assert.ok(Math.abs(angles.at(-1)! - angles[0]!) > 45, angles.map((a) => a.toFixed(0)).join(" "));
});

test("FA-E-35: Regina steht dabei fest auf beiden Füßen, und der Clip schließt an die Ruhe an", async () => {
  const start = new Map<string, Vector3>(), feet = ["foot_l", "foot_r", "toe_l", "toe_r"];
  for await (const { t, at } of during(0, LAMP.seconds, 48)) for (const name of feet) { const now = at(name), first = start.get(name) ?? now; start.set(name, first); assert.ok(now.distanceTo(first) < 0.002, `${t.toFixed(2)} s: ${name} rutscht`); }
  const { root, clips, points } = await loadFigure(glb), pose = (clip: string, t: number) => { points(clip, t); const all = new Map<string, Quaternion>(); root.traverse((o) => { all.set(o.name, o.quaternion.clone()); }); return all; }, idle = pose("idle", 0);
  assert.equal(figureSchema.parse(json(`../../world3d/figuren/${ID}.json`)).clips?.[CLIP], LAMP.seconds);
  assert.ok(Math.abs(clips.find((c) => c.name === CLIP)!.duration - LAMP.seconds) < 0.002);
  for (const t of [0, LAMP.seconds]) for (const [name, turn] of pose(CLIP, t)) assert.ok((turn.angleTo(idle.get(name)!) * 180) / Math.PI < 1.5, `${name} springt bei ${t} s`);
});

test("FA-E-35: Am Standplatz stößt Regina weder an Nachttisch noch an ihr Bett, und die Hand bleibt unter dem Schirm", async () => {
  const boxes = await Promise.all([table, bed].map(async (def) => new Box3().setFromObject(await inRoom(def)).expandByScalar(-0.01))), p = new Vector3();
  // Schirm: unten 10 cm Halbmesser, 3 cm über dem Rad. Haut und Ärmel dürfen dort nicht hinein.
  const shade = toPlace(spot(await inRoom(lamp), "light:lampe"));
  for await (const { t, points } of during(0, LAMP.seconds, 24)) for (let i = 0; i < points.length; i += 3) {
    p.fromArray(points, i);
    const over = p.y - wick.y - 0.034, wide = 0.093 - Math.max(0, over) * 0.38;
    assert.ok(!(over > 0 && over < 0.11 && Math.hypot(p.x - shade.x, p.z - shade.z) < wide), `${t.toFixed(2)} s: im Schirm, ${p.toArray().map((v) => v.toFixed(3)).join(" ")}`);
    p.applyAxisAngle(UP, (PLACE.yaw * Math.PI) / 180).add(PLACE.at);
    for (const box of boxes) assert.ok(!box.containsPoint(p), `${t.toFixed(2)} s: im Möbel bei ${p.toArray().map((v) => v.toFixed(2)).join(" ")}`);
  }
});

test("FA-E-35: Reginas gelieferte Clips behalten jede Spur", async () => {
  const [before, after] = [await planFigure(delivery, changes), await planFigure(delivery, changes, withLamp)].map((p) => p.source);
  assert.deepEqual(after!.clips.map((c) => c.name), [...before!.clips.map((c) => c.name), CLIP]);
  before!.clips.forEach((clip, i) => { assert.deepEqual(after!.clips[i]!.tracks.map((t) => [t.name, t.times, t.values]), clip.tracks.map((t) => [t.name, t.times, t.values]), clip.name); });
  assert.deepEqual([...after!.parts.keys()], [...before!.parts.keys()]);
});

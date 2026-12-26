// Sitzhaltung an echten Figuren und ihren Netzen. Wie gemessen wird, steht in seat.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { createCharacterRig } from "../../src/world/characterRig.ts";
import { LISTENING, type Posture, type Rest } from "../../src/world/restPose.ts";
import { benchFor } from "../../src/world/testBench.ts";
import { DESK, SEAT } from "../../assets-src/kit/benches.ts";
import { depthIn, describeSeat, measureSeat, seatedFigure, type SeatReport } from "./seat.ts";

/** Wer als Mitschüler auf der Bank sitzt: alle tragen Körper und Mantel der Person, das Kind in 0,7-facher Größe */
const PUPILS = ["unbekannte-person", "audacia-ferrum-neue-freundin", "fides-stannum-neuer-freund", "kind-am-incendium"];
const REST: Rest = { height: 0.56, clear: 0.57, desk: { height: 0.79, edge: 0.23 } }, LIMIT = 0.01;
const over = (list: SeatReport[]) => list.filter((r) => r.depth > LIMIT).map(describeSeat);

for (const id of PUPILS) test(`FA-E-51: ${id} sitzt in der Bank: kein Netzpunkt mehr als 1 cm in Sitz, Platte, Fach, Rückwand oder Wange, auch Ärmel und Mantel nicht`, async () => {
  const { figure, spec } = await seatedFigure(id);
  assert.deepEqual(over(measureSeat(figure, spec, { rest: REST })), []);
  assert.deepEqual(over(measureSeat(figure, spec, { rest: { ...REST, turn: 25 }, look: new Vector3(1.4, 1.38, 0.27), clips: ["talk"] })), [], "25° zum Gang gedreht, im Gespräch");
});

test("FA-E-51: Die Prüfbank hat die Maße der Bänke im Lehrsaal", () => {
  const box = Object.fromEntries(benchFor(REST).map((b) => [b.name, b]));
  assert.deepEqual([box.sitz!.max[1], box.platte!.max[1], +(box.platte!.max[1] - box.platte!.min[1]).toFixed(3), +(box.platte!.max[2] - box.platte!.min[2]).toFixed(3)], [SEAT.top, DESK.top, DESK.thick, DESK.depth]);
  assert.ok(Math.abs(box.fach!.min[1] - (DESK.shelf - 0.008)) < 0.001);
});

test("FA-E-51: Gegenprobe: Ein um 3 cm zu tief gerechneter Sitz und eine um 3 cm höhere Platte fallen auf", async () => {
  const { figure, spec } = await seatedFigure("unbekannte-person"), low = measureSeat(figure, spec, { rest: { ...REST, height: 0.53 }, blocks: benchFor(REST), clips: ["idle"] }), high = measureSeat(figure, spec, { rest: REST, blocks: benchFor({ ...REST, desk: { height: 0.82, edge: 0.23 } }), clips: ["idle"] });
  const deep = (list: SeatReport[], part: string, block: string) => list.some((r) => r.part === part && r.block === block && r.depth > LIMIT);
  assert.ok(deep(low, "beine", "sitz") && low.some((r) => r.part.startsWith("schoss") && r.depth > LIMIT));
  assert.ok(deep(high, "arme", "platte") && deep(high, "hände", "platte"));
  assert.equal(depthIn({ name: "k", min: [0, 0, 0], max: [1, 1, 1] }, 0.5, 0.9, 0.5).toFixed(3), "0.100");
});

for (const [id, floor] of [["unbekannte-person", true], ["regina-aurum-zimmerpartnerin", true], ["vita", true], ["kind-am-incendium", false]] as const) for (const height of [0.46, 0.56]) test(`FA-E-51: ${id} auf ${height} m: Gelenke folgen dem Sitz, Sohlen ${floor ? "am Boden" : "nie darin"}, Hände auf der Platte, Oberkörper behält den Clip`, async () => {
  const { figure, spec } = await seatedFigure(id), rest: Rest = { height, clear: 0.57, desk: { height: height + 0.23, edge: 0.23 } }, rig = createCharacterRig(figure.root, figure.clips, spec), at = (name: string) => rig.bones.get(name)!.getWorldPosition(new Vector3());
  rig.play("idle", { fade: 0 }); rig.settle(); rig.update(0);
  const head = at("head").y, ankle = at("foot_l").y, chest = rig.bones.get("shoulder_r")!.quaternion.clone();
  rig.rest(rest, LISTENING); rig.settle(); rig.update(0);
  const hip = at("thigh_l").y - height;
  assert.ok(hip > 0.03 && hip < 0.11, `Schenkelgelenk ${hip.toFixed(3)} m über dem Sitz`);
  assert.ok(at("head").y < head - 0.15 || height > 0.5, "sitzt tiefer als sie steht");
  for (const s of ["l", "r"]) {
    const foot = at(`foot_${s}`).y - ankle;
    assert.ok(floor ? Math.abs(foot) < 0.01 : foot > -0.01, `Fuß ${s}: ${foot}`);
    assert.ok(at(`shin_${s}`).z < 0.57, "Knie vor der Rückwand");
  }
  const wrist = at("hand_l").y - rest.desk!.height;
  assert.ok(wrist > 0.005 && wrist < 0.08, `Handgelenk ${wrist} m über der Platte`);
  assert.ok(chest.angleTo(rig.bones.get("shoulder_r")!.quaternion) < 1e-6);
});

test("FA-E-51: Wer nie sitzt, bewegt sich wie vorher. Wer aufsteht, steht wieder genau wie im Clip", async () => {
  const take = async (sit: boolean) => {
    const { figure, spec } = await seatedFigure("unbekannte-person"), rig = createCharacterRig(figure.root, figure.clips, spec);
    rig.play("idle", { fade: 0 }); rig.settle();
    if (sit) { rig.rest(REST); rig.settle(); for (let i = 0; i < 20; i++) rig.update(1 / 60); rig.rest(); rig.play("idle", { fade: 0, restart: true }); rig.settle(); }
    for (let i = 0; i < 30; i++) rig.update(1 / 60);
    return [...rig.bones.values()].flatMap((b) => [...b.matrixWorld.elements]);
  };
  const [plain, after] = [await take(false), await take(true)];
  assert.ok(plain.every((v, i) => Math.abs(v - after[i]!) < 1e-4), `größter Unterschied ${Math.max(...plain.map((v, i) => Math.abs(v - after[i]!)))}`);
});

test("FA-E-51: Hand mit Requisite behält ihren Clip, die freie Hand liegt auf der Platte", async () => {
  const { figure, spec } = await seatedFigure("vita"), rig = createCharacterRig(figure.root, figure.clips, spec), local = () => rig.bones.get("forearm_r")!.quaternion.clone();
  rig.play("idle", { fade: 0 }); rig.settle(); rig.update(0);
  const before = local(), posture: Posture = { ...LISTENING, r: { out: 0.1, in: 0.1 } };
  rig.rest(REST, posture); rig.settle(); rig.update(0);
  assert.ok(before.angleTo(local()) < 1e-6);
  assert.ok(rig.bones.get("hand_l")!.getWorldPosition(new Vector3()).z > REST.desk!.edge);
});

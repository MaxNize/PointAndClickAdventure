// Sitzhaltung an echten Figuren und ihren Netzen. Wie gemessen wird, steht in seat.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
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

for (const [id, clip] of [["unbekannte-person", "walk"], ["audacia-ferrum-neue-freundin", "walk"], ["regina-aurum-zimmerpartnerin", "walk"], ["regina-aurum-zimmerpartnerin", "jubeln"]] as const) test(`FA-E-51: ${id} setzt sich mitten in ${clip}: Füße, Kopf, Hände und Stoff liegen wie aus der Ruhe, höchstens 1 cm daneben`, async () => {
  const { figure, spec } = await seatedFigure(id), length = figure.clips.find((c) => c.name === clip)!.duration;
  const sit = (part?: number) => {
    const rig = createCharacterRig(clone(figure.root), figure.clips, spec);
    if (part !== undefined) { rig.play(clip, { fade: 0 }); rig.settle(); rig.update(length * part); }
    rig.rest(REST); rig.play("idle", { fade: 0, restart: true }); rig.settle(); rig.update(0);
    return { drop: rig.drop, at: new Map([...rig.bones].map(([name, b]) => [name, b.getWorldPosition(new Vector3())])) };
  }, calm = sit();
  for (let part = 0; part < 1; part += 0.125) {
    const { drop, at } = sit(part), away = [...at].filter(([name, p]) => p.distanceTo(calm.at.get(name)!) > 0.01).map(([name, p]) => `${name} ${(p.distanceTo(calm.at.get(name)!) * 100).toFixed(1)} cm`);
    assert.deepEqual([away, Math.abs(drop - calm.drop) < 0.005], [[], true], `nach ${part} des Clips, Kopf ${drop - calm.drop} m daneben`);
  }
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

for (const id of ["audacia-ferrum-neue-freundin", "kind-am-incendium", "regina-aurum-zimmerpartnerin"]) test(`FA-E-51: ${id} spricht und winkt im Sitzen: eine Hand hebt sich, keine geht durch die Platte, und kein Gelenk springt`, async () => {
  const { figure, spec } = await seatedFigure(id), clips = ["talk", "winken"], hands = (list: SeatReport[]) => over(list.filter((r) => r.part === "hände" || r.part === "arme"));
  assert.deepEqual(hands(measureSeat(figure, spec, { rest: REST, clips, every: 3 })), []);
  assert.deepEqual(hands(measureSeat(figure, spec, { rest: { ...REST, turn: 25 }, clips, every: 3, look: new Vector3(1.4, 1.38, 0.27) })), []);
  const rig = createCharacterRig(figure.root, figure.clips, spec), wrists = () => (["l", "r"] as const).map((s) => rig.bones.get(`hand_${s}`)!.getWorldPosition(new Vector3()).y - REST.desk!.height), last = new Map<string, Quaternion>();
  rig.rest(REST); rig.play("idle", { fade: 0 }); rig.settle(); rig.update(0);
  const calm = wrists();
  for (const [clip, rise] of [["talk", 0.03], ["winken", 0.12]] as const) {
    let highest = 0, still = Infinity, jump = 0;
    for (let f = 0; f < 270; f++) {
      if (f === 5) rig.play(clip, { once: true, fade: 0.22 });
      if (f === 200) rig.play("idle", { fade: 0.22 });
      rig.update(1 / 60);
      const up = wrists().map((y, i) => y - calm[i]!);
      highest = Math.max(highest, ...up); still = Math.min(still, Math.max(...up.map(Math.abs).sort((a, b) => a - b).slice(0, 1)));
      for (const [name, b] of rig.bones) if (/^(upperarm|forearm|hand)_/.test(name)) { const before = last.get(name); if (before && f) jump = Math.max(jump, (before.angleTo(b.quaternion) * 180) / Math.PI); last.set(name, b.quaternion.clone()); }
    }
    assert.ok(highest > rise, `${clip}: Hand nur ${highest.toFixed(3)} m gehoben`);
    assert.ok(jump < 12, `${clip}: ein Gelenk springt um ${jump.toFixed(1)}° in 1/60 s`);
    assert.ok(wrists().every((y, i) => Math.abs(y - calm[i]!) < 0.01), `${clip}: beide Hände liegen danach wieder auf`);
  }
});

test("FA-E-51: Gedreht sitzend sieht sie zur Spielfigur im Gang, und die Gesprächskamera sieht ihr Gesicht: höchstens 60°. Gerade sitzend nicht", async () => {
  // Winkel aus dem Lehrsaal, von Audacias Platz aus: Vita steht bei 79°, die Kamera hinter ihr bei 128°
  const { figure, spec } = await seatedFigure("audacia-ferrum-neue-freundin"), on = (degrees: number, far: number, height: number) => new Vector3(Math.sin((degrees * Math.PI) / 180) * far, height, Math.cos((degrees * Math.PI) / 180) * far);
  const angle = (turn: number) => {
    const rig = createCharacterRig(figure.root, figure.clips, spec), head = rig.bones.get("head")!;
    rig.rest({ ...REST, turn }); rig.play("talk", { fade: 0 }); rig.settle(); rig.lookAt(on(79, 1.1, 1.38));
    let most = 0;
    for (let f = 0; f < 240; f++) { rig.update(1 / 60); if (f > 150) most = Math.max(most, (new Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quaternion())).setY(0).angleTo(on(128, 2.4, 0)) * 180) / Math.PI); }
    rig.rest(); rig.dispose();
    return most;
  };
  const [turned, straight] = [angle(25), angle(0)];
  assert.ok(turned <= 60, `gedreht ${turned.toFixed(1)}°`);
  assert.ok(straight > turned + 5, `gerade ${straight.toFixed(1)}°`);
});

test("FA-E-51: Kurze Arme strecken sich nicht, die Hände rücken an die Kante", async () => {
  const { figure, spec } = await seatedFigure("kind-am-incendium"), rig = createCharacterRig(figure.root, figure.clips, spec), at = (name: string) => rig.bones.get(name)!.getWorldPosition(new Vector3());
  rig.rest(REST); rig.play("idle", { fade: 0 }); rig.settle(); rig.update(0);
  for (const s of ["l", "r"]) { const arm = at(`upperarm_${s}`).sub(at(`forearm_${s}`)).angleTo(at(`hand_${s}`).sub(at(`forearm_${s}`))) * 180 / Math.PI; assert.ok(arm < 140, `Ellbogen ${s} ${arm.toFixed(0)}°`); assert.ok(at(`hand_${s}`).z > REST.desk!.edge - 0.001); }
});

test("FA-E-51: An ihren Plätzen im Lehrsaal streifen Audacia und Fides keine Wange. 60 cm weiter rechts schon", async () => {
  // Meter neben der Mitte des Pults wie in room.json (geprüft in lehrsaalSitzen.test.ts), Wangen wie in lectureBench. Links der Figur ist im Raum rechts
  const cheeks = [-1.66, -0.553, 0.553, 1.66], at = (x: number) => benchFor(REST, { half: 2.4, cheeks: cheeks.map((c) => x - c) });
  for (const [id, x] of [["audacia-ferrum-neue-freundin", 0.75], ["fides-stannum-neuer-freund", -0.235]] as const) {
    const { figure, spec } = await seatedFigure(id), look = new Vector3(-1.4, 1.38, 0.27), rest = { ...REST, turn: -25 };
    assert.deepEqual(over(measureSeat(figure, spec, { rest, blocks: at(x), look })), [], id);
    if (x < 0) assert.ok(over(measureSeat(figure, spec, { rest, blocks: at(x + 0.6), look })).some((r) => r.includes("wange")), "eine Wange im Bein fällt nicht auf");
  }
});

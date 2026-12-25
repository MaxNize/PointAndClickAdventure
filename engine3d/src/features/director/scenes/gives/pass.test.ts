// Übergabe an zwei nachgebauten Skeletten, ohne Bild (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three/webgpu";
import { createPass, HANDOVER, type Hands, type Stand } from "./pass.ts";
import { actor, holder, IN_CLIP, thing, type Actor } from "./testBody.ts";

const pair = () => [actor(0, Math.PI / 2), actor(0.8, -Math.PI / 2)] as const;
type Held = ReturnType<typeof holder>;
/** Eine Übergabe allein: erst rechnen, dann greifen, wie es index.ts für alle zusammen tut */
function pass1(item: Object3D, hands: Hands, from: Held, to?: Held) {
  const pass = createPass(item, hands, from, to);
  return { get missed() { return pass.missed; }, update(dt: number, stand: Stand, snap: boolean) { pass.update(dt, stand, snap); for (const h of to ? [from, to] : [from]) h.carrier.settle(); } };
}
const BOX: [number, number, number] = [0.2192, 0.1427, 0.1693], FRAME = 1 / 60;

/** Übergabe der Box im Abschied, abgenommen mit der Nahaufnahme der Hände, `offers` 3 s vorher: Sekunden ab `given`, Ort der Box, Curas Korb (`prop_l`), Vitas Kolben (`prop_r`) */
const FILM: readonly (readonly number[])[] = [
  [-200, 0.205, 1.1, 0, 0.1304, 1.1421, 0.1348, 0.1304, 1.1421, -0.1348, 0.0522, 1.1799, 0.1678, 0.77, 0.87, -0.145, 0.77, 0.87, 0.145, 0.77, 0.813, 0.145],
  [-150, 0.3166, 1.1155, 0, 0.242, 1.1576, 0.1348, 0.242, 1.1576, -0.1348, 0.1647, 1.1813, 0.1675, 0.77, 0.87, -0.145, 0.77, 0.87, 0.145, 0.77, 0.813, 0.145],
  [30, 0.4568, 1.135, 0, 0.3822, 1.1771, 0.1348, 0.3822, 1.1771, -0.1348, 0.308, 1.1876, 0.1673, 0.5395, 1.0362, -0.2176, 0.5395, 1.0362, 0.2176, 0.77, 0.813, 0.145],
  [90, 0.4568, 1.135, 0, 0.3822, 1.1771, 0.1348, 0.3822, 1.1771, -0.1348, 0.308, 1.1876, 0.1673, 0.5314, 1.1771, -0.1348, 0.5314, 1.1771, 0.1348, 0.77, 0.813, 0.145],
  [150, 0.4899, 1.1258, 0, 0.3078, 0.9873, 0.1985, 0.3078, 0.9873, -0.1985, 0.289, 1.0081, 0.2001, 0.5645, 1.1679, -0.1348, 0.5645, 1.1679, 0.1348, 0.77, 0.813, 0.145],
  [240, 0.6, 1.095, 0, 0.03, 0.87, 0.145, 0.03, 0.87, -0.145, 0.03, 0.813, 0.145, 0.6746, 1.1371, -0.1348, 0.6746, 1.1371, 0.1348, 0.77, 0.813, 0.145],
  [390, 0.6737, 1.0483, -0.0567, 0.03, 0.87, 0.145, 0.03, 0.87, -0.145, 0.03, 0.813, 0.145, 0.7483, 1.0904, -0.1915, 0.7826, 0.8764, 0.1364, 0.77, 0.813, 0.145],
  [420, 0.8324, 0.9475, -0.1788, 0.03, 0.87, 0.145, 0.03, 0.87, -0.145, 0.03, 0.813, 0.145, 0.907, 0.9896, -0.3136, 0.77, 0.87, 0.145, 0.77, 0.813, 0.145],
];
test("FA-E-41: Mit beiden Händen läuft die Übergabe wie im abgenommenen Abschied", () => {
  const [a, b] = pair(), item = thing(BOX), pass = pass1(item, { from: "beide", to: "beide" }, holder(a), holder(b)), seen: number[][] = [];
  for (let i = -240; i < 480; i++) {
    for (const x of [a, b]) x.rest();
    pass.update(FRAME, { shown: true, offers: i >= -180, given: i >= 0, stowed: i >= 360 }, i === -240);
    if ([-200, -150, 30, 90, 150, 240, 390, 420].includes(i)) seen.push([i, ...item.position.toArray(), ...a.places("prop_l"), ...b.places("prop_r")]);
  }
  seen.forEach((row, n) => row.forEach((v, i) => assert.ok(Math.abs(v - FILM[n]![i]!) < 2e-4, `Bild ${row[0]}, Wert ${i}: ${v.toFixed(4)} statt ${FILM[n]![i]}`)));
  assert.equal(item.visible, false, "eingesteckt");
});

/** Hervorholen ab 0,5 s, übergeben ab 3 s, einstecken ab 9 s: jedes Bild, in dem man ihn sieht */
function handOver(hands: Hands, size: [number, number, number]) {
  const [a, b] = pair(), item = thing(size), pass = pass1(item, hands, holder(a), holder(b)), seen: { t: number; at: Vector3; missed: number }[] = [];
  for (let t = 0; t < 14; t += FRAME) {
    a.rest(); b.rest();
    pass.update(FRAME, { shown: t > 0.5, offers: false, given: t > 3, stowed: t > 9 }, t === 0);
    if (item.visible) seen.push({ t, at: item.position.clone(), missed: pass.missed });
  }
  return seen;
}
const CASES: readonly [string, Hands, [number, number, number], [give: number, stow: number]][] = [["einer Hand", { from: "links", to: "links" }, [0.06, 0.09, 0.06], [1.7, 0.8]], ["verschiedenen Händen", { from: "rechts", to: "links" }, [0.16, 0.04, 0.22], [1.7, 0.8]], ["beiden Händen", { from: "beide", to: "beide" }, BOX, [HANDOVER.give, HANDOVER.stow]]];
for (const [name, hands, size, [give, stow]] of CASES) test(`FA-E-41: Hervorholen, reichen und einstecken mit ${name}: Er springt nie und liegt immer in einer Hand`, () => {
  const seen = handOver(hands, size);
  for (const [i, { t, at }] of seen.entries()) assert.ok(i === 0 || at.distanceTo(seen[i - 1]!.at) < 0.04, `${t.toFixed(2)} s: springt`);
  for (const { t, missed } of seen.filter(({ t }) => t > 2.5 && t < 9)) assert.ok(missed < 0.05, `${t.toFixed(2)} s: Hand ${missed.toFixed(3)} m daneben`);
  const handed = seen.find(({ t, at }) => t > 3 && at.x > 0.8 - 0.21)!.t - 3, gone = seen.at(-1)!.t - 9;
  assert.ok(Math.abs(handed - give) < 0.3, `nach ${handed.toFixed(2)} s drüben`);
  assert.ok(Math.abs(gone - stow) < 0.05, `nach ${gone.toFixed(2)} s eingesteckt`);
});

test("FA-E-41: Ohne Nehmer trägt jemand den Gegenstand vor sich, auch wenn er sich dreht", () => {
  const a = actor(0, 0), item = thing([0.06, 0.09, 0.06]), pass = pass1(item, { from: "links", to: "links" }, holder(a));
  for (let t = 0; t < 4; t += FRAME) {
    a.rest();
    a.root.rotation.y = t;
    pass.update(FRAME, { shown: true, offers: false, given: false, stowed: false }, t === 0);
    const { x, z } = item.position, ahead = x * Math.sin(t) + z * Math.cos(t);
    assert.ok(item.visible && ahead > 0.18 && ahead < 0.24 && pass.missed < 0.05, `${t.toFixed(2)} s: ${ahead.toFixed(2)} m, Hand ${pass.missed.toFixed(3)} m daneben`);
  }
});

test("FA-E-41: Der Gegenstand folgt den Figuren auch in einem gedrehten Raum", () => {
  const [a, b] = pair(), [c, d] = pair(), free = thing(BOX), inside = thing(BOX), room = new Object3D(), both = { from: "beide", to: "beide" } as const;
  room.position.set(4, 1, -7); room.rotation.y = 1.1; room.add(inside);
  for (const [item, x, y] of [[free, a, b], [inside, c, d]] as const) pass1(item, both, holder(x), holder(y)).update(0, { shown: true, offers: false, given: false, stowed: false }, true);
  assert.ok(inside.getWorldPosition(new Vector3()).distanceTo(free.position) < 1e-6);
});

/** Orte beider Hände, des Korbs und des Kolbens beider Figuren, je Bild einer ganzen Übergabe */
function played(size: [number, number, number], hands: Hands, room?: Object3D) {
  const [a, b] = pair(), item = thing(size), out: number[][] = [];
  room?.add(item);
  const pass = pass1(item, hands, holder(a), holder(b));
  for (let t = 0; t < 12; t += FRAME) {
    a.rest(); b.rest();
    pass.update(FRAME, { shown: true, offers: false, given: t > 1, stowed: t > 7 }, t === 0);
    out.push([...item.getWorldPosition(new Vector3()).toArray(), ...a.places("prop_l"), ...b.places("prop_r")]);
  }
  return out;
}
const furthest = (one: number[][], two: number[][]) => Math.max(...one.flatMap((row, i) => row.map((v, k) => Math.abs(v - two[i]![k]!))));
test("FA-E-41: Im Raum, der um −90° gedreht steht, liegen die Hände genauso am Gegenstand, auch an einem flachen Buch", () => {
  const room = new Object3D(), inner = new Object3D();
  room.position.set(4, 1, -7); room.rotation.y = -Math.PI / 2; room.add(inner);
  inner.rotation.y = 0.4;
  for (const [size, hands] of [[[0.05, 0.24, 0.18], { from: "rechts", to: "links" }], [BOX, { from: "beide", to: "beide" }]] as const) {
    const free = played([...size], hands);
    for (const parent of [room, inner]) assert.ok(furthest(free, played([...size], hands, parent)) < 1e-6, `${size.join(" × ")} m`);
  }
});

/** Am Gürtel hängt der Kolben wie in der Bindehaltung, in der Hand dort, wo ihn der Clip hält. Dazwischen geht er weich über. */
test("FA-E-41: Bewegt ein Clip den Kolben, bleibt er ohne Griff unberührt und hängt beim Greifen immer gleich am Gürtel", () => {
  const [c, d] = pair(), bound = pair()[1], pass = pass1(thing(BOX), { from: "beide", to: "beide" }, holder(c), holder(d)), prop = d.root.getObjectByName("prop_r")!, untouched = () => prop.position.equals(IN_CLIP.at) && prop.quaternion.equals(IN_CLIP.turn), hung = (x: Actor) => x.root.worldToLocal(x.root.getObjectByName("prop_r")!.getWorldPosition(new Vector3()));
  const flask: { t: number; at: Vector3; off: number; free: boolean }[] = [];
  for (let t = -2; t < 12; t += FRAME) {
    for (const x of [c, d]) x.rest(true);
    bound.rest();
    pass.update(FRAME, { shown: true, offers: false, given: t >= 0, stowed: t >= 6 }, t === -2);
    flask.push({ t, at: hung(d), off: hung(bound).distanceTo(hung(d)), free: untouched() });
  }
  const span = (from: number, to: number) => flask.filter(({ t }) => t > from && t < to);
  for (const { t, free } of [...span(-3, 0), ...span(8, 12)]) assert.ok(free, `${t.toFixed(2)} s: angefasst`);
  for (const { t, off } of span(1, 6)) assert.ok(off < 1e-4, `${t.toFixed(2)} s: ${off.toFixed(4)} m neben der Bindehaltung`);
  flask.slice(1).forEach(({ t, at }, i) => assert.ok(at.distanceTo(flask[i]!.at) < 0.02, `${t.toFixed(2)} s: Der Kolben springt`));
});

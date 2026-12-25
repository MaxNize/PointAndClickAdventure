// Übergabe an zwei nachgebauten Skeletten, ohne Bild (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three/webgpu";
import { createGift, type Holder } from "../../../../hauptspiel/farewell/box.ts";
import { createPass, HANDOVER, type Hands, type Stand } from "./pass.ts";
import { actor, holder, IN_CLIP, thing, view, type Actor } from "./testBody.ts";

const pair = () => [actor(0, Math.PI / 2), actor(0.8, -Math.PI / 2)] as const;
type Held = ReturnType<typeof holder>;
/** Eine Übergabe allein: erst rechnen, dann greifen, wie es index.ts für alle zusammen tut */
function pass1(item: Object3D, hands: Hands, from: Held, to?: Held) {
  const pass = createPass(item, hands, from, to);
  return { get missed() { return pass.missed; }, update(dt: number, stand: Stand, snap: boolean) { pass.update(dt, stand, snap); for (const h of to ? [from, to] : [from]) h.carrier.settle(); } };
}
const BOX: [number, number, number] = [0.2192, 0.1427, 0.1693], FRAME = 1 / 60;

/** `offers`: ab wann Cura sie hinstreckt, im Abschied beginnt es mit der Sequenz `box-geben`. `until`: Dann zieht sie sie zurück. */
const STAYS = Infinity, COMPARED = [["in Ruhe", 6, 0, STAYS], ["nach schnellem Klick", 0.5, 0, STAYS], ["mit dem ganzen Vorlauf", 6, -3, STAYS], ["mitten im Vorlauf genommen", 6, -0.5, STAYS], ["nach zurückgezogenem Angebot", 6, -3, -1.6]] as const;
for (const [name, stows, offers, until] of COMPARED) test(`FA-E-41: Mit beiden Händen gleicht die Übergabe der Box im Abschied, ${name}`, () => {
  const [a, b] = pair(), [c, d] = pair(), old = thing(BOX), now = thing(BOX), gift = createGift(old, view(a), view(b)), pass = pass1(now, { from: "beide", to: "beide" }, holder(c), holder(d));
  let most = 0, seen = 0;
  for (let t = -4; t < 9; t += FRAME) {
    for (const x of [a, b, c, d]) x.rest();
    const who: Holder = t < 0 ? "mother" : t < stows ? "vita" : "none", snap = t === -4, ahead = t >= offers && t < until;
    gift.update(FRAME, who, ahead, snap);
    pass.update(FRAME, { shown: true, offers: ahead, given: t >= 0, stowed: t >= stows }, snap);
    assert.equal(now.visible, old.visible, `${t.toFixed(2)} s`);
    if (!old.visible) continue;
    seen++;
    // Curas Korb hängt an `prop_l`, Vitas Kolben an `prop_r`. An den anderen beiden trägt niemand etwas.
    const both = [[...old.position.toArray(), ...a.places("prop_l"), ...b.places("prop_r")], [...now.position.toArray(), ...c.places("prop_l"), ...d.places("prop_r")]] as const;
    most = Math.max(most, ...both[0].map((v, i) => Math.abs(v - both[1][i]!)));
  }
  assert.ok(seen > 200 && most < 1e-4, `${seen} Bilder, ${most.toFixed(6)} m Abstand`);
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

/** Am Gürtel hängt der Kolben wie im Abschied, in der Hand dort, wo ihn der Clip hält. Dazwischen geht er weich über. */
test("FA-E-41: Bewegt ein Clip den Kolben, bleibt er ohne Griff unberührt und hängt beim Greifen am selben Ort wie im Abschied", () => {
  const [a, b] = pair(), [c, d] = pair(), old = thing(BOX), now = thing(BOX), gift = createGift(old, view(a), view(b)), pass = pass1(now, { from: "beide", to: "beide" }, holder(c), holder(d)), prop = d.root.getObjectByName("prop_r")!, untouched = () => prop.position.equals(IN_CLIP.at) && prop.quaternion.equals(IN_CLIP.turn), hung = (x: Actor) => x.root.worldToLocal(x.root.getObjectByName("prop_r")!.getWorldPosition(new Vector3()));
  const flask: { t: number; at: Vector3; off: number; free: boolean }[] = [];
  for (let t = -2; t < 12; t += FRAME) {
    for (const x of [a, b, c, d]) x.rest(true);
    gift.update(FRAME, t < 0 ? "mother" : t < 6 ? "vita" : "none", false, t === -2);
    pass.update(FRAME, { shown: true, offers: false, given: t >= 0, stowed: t >= 6 }, t === -2);
    flask.push({ t, at: hung(d), off: hung(b).distanceTo(hung(d)), free: untouched() });
  }
  const span = (from: number, to: number) => flask.filter(({ t }) => t > from && t < to);
  for (const { t, free } of [...span(-3, 0), ...span(8, 12)]) assert.ok(free, `${t.toFixed(2)} s: angefasst`);
  for (const { t, off } of span(1, 6)) assert.ok(off < 1e-4, `${t.toFixed(2)} s: ${off.toFixed(4)} m neben dem Abschied`);
  flask.slice(1).forEach(({ t, at }, i) => assert.ok(at.distanceTo(flask[i]!.at) < 0.02, `${t.toFixed(2)} s: Der Kolben springt`));
});

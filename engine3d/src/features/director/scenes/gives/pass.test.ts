// Übergabe an zwei nachgebauten Skeletten, ohne Bild (FA-E-41).
import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Mesh, Object3D, Vector3 } from "three/webgpu";
import { createGift, type Holder } from "../../../../hauptspiel/farewell/box.ts";
import type { ActorView } from "../../../../world/actorTypes.ts";
import { createBelt } from "./hold.ts";
import { createPass, HANDOVER, type Hands } from "./pass.ts";

const bone = (name: string, parent: Object3D, [x, y, z]: readonly [number, number, number]) => { const b = new Object3D(); b.name = name; b.position.set(x, y, z); parent.add(b); return b; };
/** Eine Figur bei `x`, Blick nach +X oder −X. `rest` stellt sie her, wie es im Spiel jedes Bild die Bewegung tut. */
function actor(x: number, yaw: number) {
  const root = new Object3D(), spine = bone("spine", root, [0, 0.95, 0]);
  bone("hips", root, [0, 0.9, 0]);
  root.position.x = x; root.rotation.y = yaw;
  for (const [side, s] of [["l", -1], ["r", 1]] as const) {
    const hand = bone(`hand_${side}`, bone(`forearm_${side}`, bone(`upperarm_${side}`, spine, [s * 0.1, 0.4, 0]), [s * 0.027, -0.24, 0]), [s * 0.018, -0.24, 0.03]);
    bone(`prop_${side}`, hand, [0, -0.057, 0]);
    for (const [name, z] of [["index", 0.014], ["ring", -0.005]] as const) bone(`${name}_${side}_1`, bone(`${name}_${side}_0`, hand, [0, -0.046, z]), [0, -0.018, 0]);
  }
  const all: Object3D[] = [];
  root.traverse((o) => { if (o !== root) all.push(o); });
  const poses = all.map((o) => [o, o.position.clone(), o.quaternion.clone()] as const);
  return { root, lookAt() {}, rest() { for (const [o, at, turn] of poses) { o.position.copy(at); o.quaternion.copy(turn); } }, places: (...more: string[]) => ["hand_l", "hand_r", ...more].flatMap((n) => root.getObjectByName(n)!.getWorldPosition(new Vector3()).toArray()) };
}
type Actor = ReturnType<typeof actor>;
const thing = (size: [number, number, number]) => { const o = new Object3D(), mesh = new Mesh(new BoxGeometry(...size)); mesh.position.y = size[1] / 2; o.add(mesh); return o; };
const pair = () => [actor(0, Math.PI / 2), actor(0.8, -Math.PI / 2)] as const, view = (a: Actor) => a as unknown as ActorView, holder = (a: Actor) => ({ view: view(a), belt: createBelt(a.root) });
const BOX: [number, number, number] = [0.2192, 0.1427, 0.1693], FRAME = 1 / 60;

/** `offers`: ab wann Cura sie hinstreckt, im Abschied beginnt es mit der Sequenz `box-geben`. `until`: Dann zieht sie sie zurück. */
const STAYS = Infinity, COMPARED = [["in Ruhe", 6, 0, STAYS], ["nach schnellem Klick", 0.5, 0, STAYS], ["mit dem ganzen Vorlauf", 6, -3, STAYS], ["mitten im Vorlauf genommen", 6, -0.5, STAYS], ["nach zurückgezogenem Angebot", 6, -3, -1.6]] as const;
for (const [name, stows, offers, until] of COMPARED) test(`FA-E-41: Mit beiden Händen gleicht die Übergabe der Box im Abschied, ${name}`, () => {
  const [a, b] = pair(), [c, d] = pair(), old = thing(BOX), now = thing(BOX), gift = createGift(old, view(a), view(b)), pass = createPass(now, { from: "beide", to: "beide" }, holder(c), holder(d));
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
  const [a, b] = pair(), item = thing(size), pass = createPass(item, hands, holder(a), holder(b)), seen: { t: number; at: Vector3; missed: number }[] = [];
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
  const a = actor(0, 0), item = thing([0.06, 0.09, 0.06]), pass = createPass(item, { from: "links", to: "links" }, holder(a));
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
  for (const [item, x, y] of [[free, a, b], [inside, c, d]] as const) createPass(item, both, holder(x), holder(y)).update(0, { shown: true, offers: false, given: false, stowed: false }, true);
  assert.ok(inside.getWorldPosition(new Vector3()).distanceTo(free.position) < 1e-6);
});

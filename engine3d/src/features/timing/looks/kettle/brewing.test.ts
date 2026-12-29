// Brauen am Kessel (FA-E-66) im erfundenen Raum: Ring, Feuer, Zutaten und Schaum folgen dem Kern, alles kommt aus Daten.
import assert from "node:assert/strict";
import test from "node:test";
import { bandOf, judgeDrop } from "@engine/core/timing/heat.ts";
import type { Object3D } from "three/webgpu";
import { DEW_AT, MUSHROOMS_AT } from "../../../sound/blocks/brauen.ts";
import { kitchen, sizeOf } from "../../testKitchen.ts";
import { openHeat } from "../../testTiming.ts";
import { DEW, MUSHROOMS } from "./drops.ts";
import { heatLook } from "./heatLook.ts";

type Kitchen = ReturnType<typeof kitchen>;
const group = (k: Kitchen) => k.pot.getObjectByName("zeitspiel-kessel")!, near = (k: Kitchen, open = openHeat()) => { k.src.open = open; k.wait(2.5); };
/** Glieder des Rings, die zu sehen sind: Sie drehen sich nur um die Hochachse und stehen weit außen. */
const links = (k: Kitchen) => group(k).children.filter((o) => o.name === "" && o.visible && o.scale.x > 0.9 && Math.hypot(o.position.x, o.position.z) > 0.16 && Math.abs(Math.atan2(-o.position.z, o.position.x) - Math.atan2(Math.sin(o.rotation.y), Math.cos(o.rotation.y))) < 1e-6).length;
const bits = (k: Kitchen) => group(k).children.filter((o) => o.name === "zeitspiel-zutaten").flatMap((o) => o.children);
const ember = (k: Kitchen) => k.nodes.get("pivot:kohle")!.children[0]!.userData.glow as number, seen = (o: Object3D | undefined) => o!.visible;
const drop = (k: Kitchen, verdict: "hit" | "miss" | "boiled", item?: string) => k.src.judge({ timing: "suppe", round: 0, verdict, ...(item === undefined ? {} : { item }) });

test("FA-E-66: Der Ring ist genau dann geschlossen, wenn die Hitze passt, bei jedem Bereich und jeder Grenze", () => {
  const rules = { max: 1, flames: [0, 2], tauMs: 1000, easy: { wider: 0.05, pace: 1, sway: 1 }, tighter: 0.025, sway: { amp: 0, waves: [] } };
  for (const max of [1, 2]) for (const zone of [{ from: 0.24, to: 0.46 }, { from: 0.18, to: 0.38 }, { from: 0.5, to: 0.9 }]) for (const easy of [false, true]) for (let mistakes = 0; mistakes <= 3; mistakes++) {
    const { from, to } = bandOf(zone, rules, { easy, mistakes, restless: false }), band = { from: from * max, to: to * max };
    for (let i = 0; i <= 1000; i++) {
      const heat = (i / 1000) * max, fits = judgeDrop(heat, band) === "hit", look = heatLook({ heat, band, fits, max }, 0.97);
      assert.equal(look.ring === 1, fits);
      if (fits) assert.deepEqual([look.pearls, look.roll > 0.6 && band.to < 0.6 * max, look.foam], [0, false, 0]); else assert.ok(look.ring <= 0.7);
    }
  }
});

test("FA-E-66: Im Bild schließt sich der Ring nur, solange es passt, mit Schaum rückt er nach innen", () => {
  const k = kitchen();
  near(k); assert.equal(links(k), 26);
  for (const heat of [0.05, 0.2, 0.5, 0.9]) { k.src.open = openHeat({ heat }); k.wait(1.5); assert.ok(links(k) < 20, `${heat}: ${links(k)} Glieder`); }
  k.src.open = openHeat({}, { faults: 1 }); k.wait(1.5);
  assert.equal(links(k), 26);
  assert.ok(Math.max(...group(k).children.filter((o) => o.name === "" && o.visible && o.scale.x > 0.9).map((o) => Math.hypot(o.position.x, o.position.z))) < 0.21);
});

test("FA-E-66: Flamme und Glut wachsen mit der Stufe, Dampf mit der Hitze, und eine Pause macht nichts heller", () => {
  const k = kitchen(), at = (flame: number) => { near(k, openHeat({ flame })); return [k.drives.thin.get("herdfeuer")!, ember(k)] as const; }, all = [0, 1, 2].map(at);
  for (const [i, size] of [0.5, 1.5, 2.5].entries()) assert.ok(Math.abs(all[i]![0] - size) < 0.01, `Stufe ${i}: ${all[i]![0]}`);
  assert.ok(all[0]![1] < 0.4 && all[1]![1] > 0.4 && all[2]![1] > all[1]![1]);
  k.pause();
  assert.equal(ember(k), all[2]![1]);
  const thin = () => { k.wait(0.5); return k.drives.thin.get("qualm")!; };
  k.src.open = openHeat({ heat: 0.1 }); const cold = thin(); k.src.open = openHeat({ heat: 0.9 });
  assert.ok(thin() > cold + 0.2);
});

test("FA-E-66: Nach dem Schließen sieht der Raum aus wie vorher, mitten im Spiel, bei stehender Uhr und bei Abbau", () => {
  const look = (k: Kitchen) => [k.drives.thin.size, ember(k), seen(k.nodes.get("pivot:rand")), seen(k.people.get("figur-koch")!.root), seen(k.paddle), seen(k.nodes.get("part:haube")), k.steered.size, k.desk.owner, group(k)?.children.filter((o) => o.visible && o.name !== "zeitspiel-zutaten").length ?? 0, group(k) ? bits(k).length : 0];
  for (const end of ["zu", "abgebaut"]) for (const led of [true, false]) {
    const k = kitchen(); if (!led) k.drives.glow.clear();
    const before = look(k);
    near(k, openHeat({ heat: 0.6, flame: 2 }, { faults: 2 })); drop(k, "hit", "linsen"); k.wait(0.6);
    assert.deepEqual([k.drives.thin.size, seen(k.nodes.get("pivot:rand")), seen(k.people.get("figur-koch")!.root), bits(k).length], [2, false, false, 5]);
    if (end === "zu") { k.src.open = undefined; k.pause(1); } else k.made!.dispose();
    assert.deepEqual(look(k), before, `${end}, Antrieb ${led}`);
  }
});

test("FA-E-66: Was passt, taucht ein und vergeht erst nach dem Ziehen, was nicht passt, kommt wieder heraus, und nur dann rührt das Holz nicht", () => {
  const k = kitchen(), wood = () => k.pot.getObjectByName("zeitspiel-holz")!, high = () => Math.max(...bits(k).map((o) => o.position.y));
  near(k); const rests = wood().position.clone();
  drop(k, "miss", "petersilie"); k.wait(0.55);
  assert.deepEqual([bits(k).length, wood().position.distanceTo(rests) < 1e-6], [1, true]);
  const low = high(); k.wait(0.7); assert.ok(high() > low + 0.3); k.wait(0.6); assert.equal(bits(k).length, 0);
  drop(k, "hit", "linsen"); k.src.open = openHeat({ pulls: { item: "linsen", left: 1 } }); k.wait(0.3);
  assert.ok(wood().position.distanceTo(rests) > 0.02);
  k.wait(6); assert.equal(bits(k).length, 5, "sie treiben, solange es zieht");
  k.src.open = openHeat({ pulls: { item: "petersilie", left: 1 } }); k.wait(1.5); assert.equal(bits(k).length, 0, "auch wenn schon die nächste zieht");
  drop(k, "hit", "unbekannt"); k.step(); assert.equal(bits(k).length, 0);
});

test("FA-E-66: Zu viel Hitze lässt schon vor dem Überkochen Schaum steigen, danach sinkt er ganz", () => {
  const k = kitchen();
  near(k, openHeat({ heat: 0.8 })); assert.deepEqual(sizeOf(k), [0, 0]);
  k.src.open = openHeat({ heat: 0.99 }); k.wait(1); const [warned] = sizeOf(k); assert.ok(warned > 0.9);
  drop(k, "boiled"); k.src.open = openHeat({ heat: 1 }, { phase: "boiled" }); k.wait(1.6); assert.ok(sizeOf(k)[0] > warned + 0.05);
  k.wait(3); assert.deepEqual(sizeOf(k), [0, 0]);
});

test("FA-E-66: Nur nach der letzten Runde klart der Sud auf und der Ring sinkt weg", () => {
  const k = kitchen(), glow = () => Math.max(...group(k).children.filter((o) => o.name === "").map((o) => (o.visible && o.position.y === 0 ? Number(o.userData.glow) : 0)));
  near(k); const calm = glow();
  k.src.open = openHeat({}, { phase: "solved" }); k.wait(0.2); assert.equal(links(k), 26); assert.ok(Math.abs(glow() - calm) < 0.01);
  k.src.open = openHeat({}, { round: 1, phase: "solved" }); k.step(); assert.ok(glow() > calm * 1.3);
  k.wait(1); assert.equal(links(k), 0);
});

test("FA-E-66: Pilze und Tau fallen so, wie sie klingen", () => {
  assert.deepEqual([[...MUSHROOMS], [...DEW]], [[...MUSHROOMS_AT], [...DEW_AT]]);
});

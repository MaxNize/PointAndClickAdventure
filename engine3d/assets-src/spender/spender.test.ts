// Spender: passt an den Riemen, die Schüttung liegt in der Kugel, die Kurbel bringt genau ein Rad je Umdrehung.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { AnimationMixer, Group, Object3D, Quaternion, Vector3 } from "three";
import { ROOT } from "../../tools/lib/alias.mjs";
import { BELT, DRIVEN, RATIO } from "../wandzahnrad/layout.ts";
import { AXIS_Z, BEVEL, BOWL, CHUTE, DISC, GLOBE, LOOSE, POCKETS, PULLEY, WHEEL_TEETH, WORM } from "./layout.ts";
import pile from "./pile.json" with { type: "json" };
import { clips, crankAt, DROP, SECONDS } from "./works.ts";

const read = (file: string) => JSON.parse(fs.readFileSync(`${ROOT}world3d/werkstatt/${file}`, "utf8"));

test("FA-E-32: Die Scheibe am Spender sitzt dort, wo der Riemen des Wandzahnrads sie erwartet", () => {
  const at = Object.fromEntries((read("base.json").assets as { id: string; at: [number, number] }[]).map((a) => [a.id, a.at]));
  const x = (at.spender[0] - at.wandzahnrad[0]) * 0.005 + PULLEY.at[0], z = (at.spender[1] - at.wandzahnrad[1]) * 0.005 + PULLEY.at[2];
  assert.ok(Math.hypot(x - DRIVEN.at[0], PULLEY.at[1] - DRIVEN.at[1], z - BELT.z) < 1e-9);
  assert.equal(PULLEY.r, DRIVEN.r);
  const { motions } = read("riemen.json");
  assert.equal(motions["spender-scheibe"].ratio, Number(RATIO.driven.toFixed(4)));
  // Königsrad: Achse zeigt nach unten, das Ritzel dreht um +Z und liegt hinter der Kegelspitze
  assert.ok(Math.abs(motions["spender-koenigsrad"].ratio - BEVEL.teeth / BEVEL.mate) < 1e-4);
});

test("FA-E-32: Schüttung: alle Räder liegen in der Kugel, keins steckt im anderen oder in der Königswelle", () => {
  const gears = (pile as number[][]).map(([x, y, z, a, b, c, d, scale]) => ({ at: new Vector3(x, y, z), axis: new Vector3(0, 0, 1).applyQuaternion(new Quaternion(a, b, c, d)), r: LOOSE.outer * scale, h: (LOOSE.width * scale) / 2 }));
  assert.equal(gears.length, LOOSE.count);
  const points = (g: (typeof gears)[number]) => { const u = new Vector3(1, 0, 0).cross(g.axis).normalize(), v = u.clone().cross(g.axis); return [0, 0.5, 1].flatMap((q) => [-1, 1].flatMap((s) => Array.from({ length: 20 }, (_, i) => { const w = (i / 20) * 2 * Math.PI; return g.at.clone().addScaledVector(u, Math.cos(w) * g.r * q).addScaledVector(v, Math.sin(w) * g.r * q).addScaledVector(g.axis, s * g.h); }))); };
  gears.forEach((g, i) => {
    for (const p of points(g)) {
      assert.ok(p.length() < GLOBE.inner + 0.001 && p.y > GLOBE.floor - 0.002, `Rad ${i} ragt aus der Kugel: ${p.length().toFixed(4)}, Höhe ${p.y.toFixed(4)}`);
      assert.ok(Math.hypot(p.x, p.z) > GLOBE.rod - 0.001, `Rad ${i} steckt in der Welle`);
      gears.forEach((o, k) => { if (k === i) return; const d = p.clone().sub(o.at), along = Math.abs(d.dot(o.axis)), out = Math.sqrt(Math.max(0, d.lengthSq() - along * along)); assert.ok(along > o.h - 0.0025 || out > o.r - 0.0025, `Rad ${i} steckt in Rad ${k}: ${(Math.min(o.h - along, o.r - out) * 1000).toFixed(1)} mm`); });
    }
  });
});

test("FA-E-32: Clip kurbeln: eine Umdrehung, eine Tasche weiter, Schnecke und Rad bleiben im Eingriff, Ende gleich Anfang", () => {
  const root = new Group(), names = ["kurbel-dreh", "teller-dreh", "klappe-dreh", "tasche-leer", `tasche-${POCKETS - 1}`], node = Object.fromEntries(names.map((n) => { const o = new Object3D(); o.name = n; root.add(o); return [n, o]; }));
  const mixer = new AnimationMixer(root), action = mixer.clipAction(clips()[0]).play(), about = (o: Object3D) => { const a = (Math.atan2(o.quaternion.z, o.quaternion.w) * 360) / Math.PI; return ((a % 360) + 360) % 360; };
  assert.equal(WHEEL_TEETH / WORM.starts, POCKETS);
  for (let i = 1; i < 60; i++) {
    const t = (i / 60) * DROP; action.time = t; mixer.update(0);
    const crank = crankAt(t), off = Math.abs(((about(node["kurbel-dreh"]) - crank + 540) % 360) - 180), wheel = Math.abs(about(node["teller-dreh"]) - crank * (WORM.starts / WHEEL_TEETH));
    assert.ok(off < 2 && wheel < 0.5, `bei ${t.toFixed(2)} s: Kurbel ${off.toFixed(2)} Grad, Teller ${wheel.toFixed(2)} Grad daneben`);
  }
  action.time = SECONDS - 1e-4; mixer.update(0);
  assert.ok(Math.abs(about(node["teller-dreh"]) - 360 / POCKETS) < 0.01, "am Ende eine Teilung weiter: sieht aus wie am Anfang");
  assert.ok(node["tasche-leer"].scale.x === 1 && node[`tasche-${POCKETS - 1}`].scale.x < 0.01, "das eine Rad ist weg, die leere Tasche hinten wieder voll");
  assert.ok(node["klappe-dreh"].quaternion.angleTo(new Quaternion()) < 0.02);
});

test("FA-E-32: Der Weg passt: Loch unter der linken Tasche, Rutsche unter der Schnecke hindurch, in die Schale hinein", () => {
  assert.ok(Math.abs(CHUTE[0][0] + DISC.at) < 1e-9);
  for (let i = 1; i < CHUTE.length; i++) assert.ok(CHUTE[i][1] < CHUTE[i - 1][1], "die Rutsche fällt überall");
  const under = CHUTE.filter((p) => Math.abs(p[0]) < WORM.length && p[2] < AXIS_Z + 0.19), bottom = DISC.wheelY - WORM.radius - WORM.module;
  for (const p of under) assert.ok(bottom - p[1] > LOOSE.width + 0.004, "ein liegendes Rad passt unter die Schnecke");
  assert.ok(CHUTE.at(-1)![1] > BOWL.y + 0.05 && CHUTE.at(-1)![2] < BOWL.z[1] - 0.05);
});

// Uhrwerk: world3d/werkstatt/uhr.json gegen layout.ts und gegen Tick und Tack aus sounds.json, gerechnet wie im Spiel.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { createRoomDrives } from "../../src/world/drives.ts";
import { composeRooms } from "../../src/world/room3d.ts";
import { ESCAPE, HANDS, PENDULUM } from "./layout.ts";

const RAD = Math.PI / 180, room = composeRooms(readWorld(ROOT).files).rooms.get("werkstatt")!.room, def = JSON.parse(fs.readFileSync(`${ROOT}content3d/rooms/werkstatt/room.json`, "utf8")) as Room;
const START = { flags: new Set<string>(), inventory: new Map<string, number>() };

test("FA-E-32: Tick und Tack fallen auf die Umkehrpunkte des Pendels", () => {
  const hits: [string, number][] = [];
  let angle = 0;
  const d = createRoomDrives(room, def, (h) => { if (h.key.startsWith("sounds.uhr")) hits.push([h.key, angle]); });
  d.sync(START, { snap: true });
  const seen: number[] = [], dt = 1 / 240;
  for (let i = 0; i < 6 / dt; i++) { d.update(dt); angle = d.offsets.get("pivot:pendel")!.rz / RAD; seen.push(angle); }
  // Beim Klang ist das Pendel auf ein Bild genau außen: der Winkel vom Bild davor weicht kaum vom Ausschlag ab
  assert.ok(hits.length >= 11 && hits.length <= 13, `${hits.length} Schläge in 6 s`);
  for (const [key, a] of hits.slice(1)) assert.ok(Math.abs(a - (key.endsWith("tick") ? 1 : -1) * PENDULUM.swing) < 0.02, `${key} bei ${a.toFixed(2)} Grad`);
  assert.ok(Math.abs(Math.max(...seen) - PENDULUM.swing) < 0.01 && Math.abs(Math.min(...seen) + PENDULUM.swing) < 0.01);
});

test("FA-E-32: Länge des Pendels passt zur Schwingung von einer Sekunde", () => {
  assert.ok(Math.abs(room.phases.uhr.rpm - 60 / PENDULUM.period) < 1e-9);
  assert.ok(Math.abs(9.81 * (PENDULUM.period / (2 * Math.PI)) ** 2 - PENDULUM.length) < 0.001);
});

test("FA-E-32: Hemmrad rückt je Schlag einen halben Zahn weiter und springt nie sichtbar zurück", () => {
  const d = createRoomDrives(room, def), tooth = 360 / ESCAPE.teeth, dt = 1 / 240;
  d.sync(START, { snap: true });
  let before = 0, total = 0;
  for (let i = 0; i < 4 / dt; i++) {
    d.update(dt);
    const now = d.offsets.get("pivot:hemmrad")!.rz / RAD;
    // Ein Sprung um einen ganzen Zahn sieht aus wie Stillstand
    let step = now - before;
    step -= Math.round(step / tooth) * tooth;
    assert.ok(step <= 1e-6, `Rücklauf um ${step.toFixed(2)} Grad`);
    // In Ruhe zwischen zwei Schlägen steht es genau auf einem halben Zahn, sonst sähe man den Sprung am Ende der Runde
    const share = ((i + 1) * dt) % 0.5, rest = Math.abs(now) % (tooth / 2);
    if (share > 0.1 && share < 0.4) assert.ok(Math.min(rest, tooth / 2 - rest) < 1e-3, `ruht bei ${now.toFixed(2)} Grad`);
    total += step; before = now;
  }
  assert.ok(Math.abs(total + 4 * tooth) < 0.5, `${total.toFixed(1)} Grad in 4 s`);
});

test("FA-E-32: Zeiger zeigen Abend und laufen richtig herum", () => {
  const d = createRoomDrives(room, def), minutes = -HANDS.minute / 6, hours = -HANDS.hour / 30;
  assert.ok(Math.abs(hours % 1 - minutes / 60) < 1e-9 && hours > 5 && hours < 9);
  d.sync(START, { snap: true });
  for (let i = 0; i < 600; i++) d.update(0.1);
  const turned = (name: string) => { const deg = d.offsets.get(`pivot:${name}`)!.rz / RAD; return deg - Math.round(deg / 360) * 360; }, minute = turned("minute"), hour = turned("stunde");
  assert.ok(Math.abs(minute + 6) < 0.05, `${minute}`); // eine Minute = 6 Grad im Uhrzeigersinn
  assert.ok(Math.abs(hour - minute / 12) < 1e-2, `${hour}`);
});

// Schautafel gegen Grundriss, Deckenrohr, Nachbarn und Rätsel: hängt an den Ösen, pendelt frei und verrät die richtige Lösung.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { COLUMNS } from "../maschinenraum-huelle/layout.ts";
import { EYE, HANGERS, PIPE } from "../rohre-maschinenraum/layout.ts";
import { FROM_CEILING } from "../schaltsaeule/layout.ts";
import { AT, HANG, LEVERS, SIZE } from "./layout.ts";

const read = (file: string) => JSON.parse(fs.readFileSync(file, "utf8"));
const placed = (id: string) => (read("world3d/maschinenraum/base.json").assets as { id: string; at: number[] }[]).find((a) => a.id === id)!.at;
const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} statt ${b}`);

test("FA-E-32: Schautafel: Umriss wie im Grundriss, Ketten senkrecht unter den Ösen des Deckenrohrs", () => {
  const [x0, x1, , , low, top] = read("tools/content3d/grundriss.json").maschinenraum.hotspots["hotspot-schautafel"].box as [number, number, number, number, number, number];
  const at = placed("schautafel");
  near(AT.x, at[0]! * 0.005, "Ort x"); near(AT.z, at[1]! * 0.005, "Ort z"); near(AT.x, (x0 + x1) * 0.0025, "Mitte");
  near(SIZE.w, (x1 - x0) * 0.005, "Breite"); near(SIZE.low, low / 100, "Unterkante"); near(SIZE.top, top / 100, "Oberkante");
  near(HANG.y, EYE, "Höhe der Ösen"); near(AT.z + HANG.z, PIPE.z, "Tiefe der Ösen");
  HANG.x.forEach((x, i) => { near(AT.x + x, HANGERS[i]!, `Kette ${i + 1}`); assert.ok(Math.abs(x) < SIZE.w / 2 - 0.05, `Kette ${i + 1} neben der Tafel`); });
});

test("FA-E-32: Schautafel: Hebelbilder sind genau die Stellung, mit der das Zahnradwerk anläuft", () => {
  // Bedingung des Hauptschalters: `all` aus drei Hebeln, gesetzt oder mit `not`
  const wanted: string[] = [];
  JSON.stringify(read("content3d/rooms/maschinenraum/room.json").hotspots["hotspot-schalter"], (_, value) => {
    if (Array.isArray(value?.all) && value.all.length === 3) wanted.push(value.all.map((c: { flag?: string; not?: { flag: string } }) => `${c.flag ?? c.not!.flag}=${c.flag !== undefined}`).sort().join());
    return value;
  });
  assert.ok(wanted.length > 0, "Bedingung am Hauptschalter nicht gefunden");
  for (const w of wanted) assert.equal(LEVERS.map((l) => `${l.flag}=${l.up}`).sort().join(), w);
});

test("FA-E-32: Schautafel: schwingt mit der Eigenfrequenz ihrer Aufhängung und stößt nirgends an", () => {
  const { phases, motions } = read("world3d/maschinenraum/schautafel.json"), swing = motions["tafel-pendelt"], turn = motions["tafel-dreht"];
  // Physikalisches Pendel: T = 2π · √(l / g), l = Abstand der Öse zur Tafelmitte
  const length = HANG.y - (SIZE.low + SIZE.top) / 2, rpm = 60 / (2 * Math.PI * Math.sqrt(length / 9.81));
  assert.ok(Math.abs(phases[swing.phase].rpm - rpm) < 0.5, `Pendel mit ${phases[swing.phase].rpm} statt ${rpm.toFixed(1)} Schwingungen je Minute`);
  const rad = Math.PI / 180, deg = Math.max(...swing.keys.map((k: number[]) => Math.abs(k[1]!)));
  const back = AT.z + HANG.z - SIZE.d / 2 - Math.sin(deg * rad) * (HANG.y - SIZE.low) - Math.sin(turn.deg * rad) * (SIZE.w / 2);
  // Stützen und Schellen an der Wand reichen bis 14,5 cm vor die Wand, neben der Tafel. Hinter ihr liegen nur Nieten.
  assert.ok(back > 0.05, `Rückseite kommt der Wand auf ${(back * 100).toFixed(1)} cm nahe`);
  const left = AT.x - SIZE.w / 2, right = AT.x + SIZE.w / 2;
  assert.ok(COLUMNS[1] - 0.06 - right > 0.08, `nur ${((COLUMNS[1] - 0.06 - right) * 100).toFixed(1)} cm zur Stütze`);
  const [sx] = placed("schaltsaeule");
  for (const [x] of FROM_CEILING) assert.ok(left - (sx! * 0.005 + x) > 0.08, `Zuleitung der Schaltsäule bei x ${(sx! * 0.005 + x).toFixed(2)} zu nah an der Kante ${left.toFixed(2)}`);
});

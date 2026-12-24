// Leitungen gegen Grundriss, Hülle und Schaltsäule: Anschlüsse treffen sich, nichts steckt im Träger.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { GIRDER, W } from "../maschinenraum-huelle/layout.ts";
import { FROM_CEILING } from "../schaltsaeule/layout.ts";
import { FEED, GAUGE, LEFT, PIPE, RIGHT } from "./layout.ts";

const plan = JSON.parse(fs.readFileSync("tools/content3d/grundriss.json", "utf8")).maschinenraum as { objekte: Record<string, number[]> };
const middle = (name: string) => { const b = plan.objekte[name]!; return [((b[0]! + b[1]!) / 2) * 0.005, ((b[4]! + b[5]!) / 2) / 100, ((b[2]! + b[3]!) / 2) * 0.005]; };
const close = (a: number, b: number, what: string, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} statt ${b}`);

test("FA-E-32: Rohre: Lage wie im Grundriss, Wandrohre frei vom Hauptträger", () => {
  const [, py, pz] = middle("deckenrohr"), [lx, , lz] = middle("wandrohr-links"), [rx, , rz] = middle("wandrohr-rechts"), [gx, gy] = middle("manometer-rohr");
  close(PIPE.y, py!, "Deckenrohr y"); close(PIPE.z, pz!, "Deckenrohr z"); close(LEFT.x, lx!, "links x"); close(LEFT.z, lz!, "links z"); close(RIGHT.x, rx!, "rechts x"); close(RIGHT.z, rz!, "rechts z"); close(GAUGE.x, gx!, "Manometer x"); close(GAUGE.y, gy!, "Manometer y");
  assert.ok(PIPE.y + PIPE.r < GIRDER.bottom && LEFT.z + LEFT.r < GIRDER.z0 && RIGHT.x + PIPE.r < W, "Rohr stößt an Träger oder Wand");
});

test("FA-E-32: Rohre: Zuleitung der Schaltsäule endet im Deckenrohr", () => {
  // Säule steht laut world3d bei x 1330, y 100 Einheiten
  const [x, y, z] = FROM_CEILING.at(-1)!;
  close(6.65 + x, FEED, "Stutzen x"); close(0.5 + z, PIPE.z, "Stutzen z");
  assert.ok(y > PIPE.y - PIPE.r && y < PIPE.y + PIPE.r, `Kabel endet bei ${y}, das Rohr beginnt bei ${PIPE.y - PIPE.r}`);
});

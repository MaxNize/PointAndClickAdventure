// Spuren vieler Jahrgänge: Unter jedem Fenster steckt für jeden Jahrgang ein Schildchen im Sockel. Links beim Prüfungssaal hängen
// die ältesten, dunkel und verbogen, rechts bei den Zimmern die jüngsten. Die letzte Reihe ist noch nicht voll.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { WINDOW } from "./measures.ts";

const COLUMNS = 10, ROWS = 4;

export function yearPlates(kit: Kit): BufferGeometry[] {
  const random = kit.rng("jahrgaenge"), out: BufferGeometry[] = [];
  for (const [bay, x] of WINDOW.x.entries()) for (let i = 0; i < COLUMNS * ROWS; i++) {
    const column = i % COLUMNS, row = Math.floor(i / COLUMNS), age = 1 - (bay * COLUMNS * ROWS + i) / (4 * COLUMNS * ROWS);
    const lost = random() < 0.16 * age + 0.03, late = bay === 3 && i > 23;
    if (lost || late) continue;
    const plate = kit.bevelBox(0.068 + random() * 0.012, 0.03, 0.005, { bevel: 0.002, segments: 1, rim: 0 }), tilt = (random() - 0.5) * (age > 0.6 && random() < 0.2 ? 22 : 2.5);
    out.push(kit.paint(kit.place(plate, { at: [x + (column - (COLUMNS - 1) / 2) * 0.106 + (row % 2) * 0.024, 0.69 - row * 0.066, 0.037], rotate: [0, 0, tilt] }), { dirt: 0.5 + age * 0.4, wear: 0.4 - age * 0.3 }));
  }
  return out;
}

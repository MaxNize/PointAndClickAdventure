// Wand der Zettel: alte Blätter, mit Nägeln ins Mauerwerk geschlagen, schief und übereinander. Auf jedem ein Name, ein Wort und ein Datum, als
// unleserliche Striche. Zwei Namen kann man lesen, einer davon steht auf dem neuen Blatt (`part:zettel-neu`).
// Ursprung: Berührung mit der Rückwand, unten in der Mitte, +Z in den Raum.
import type { BufferGeometry } from "three";
import { cast, studs } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen } from "../kit/paper.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { scribble } from "./schrift.ts";

type Note = { x: number; y: number; wide: number; high: number; turn: number; tone: number; /** Lage über der Wand */ layer: number; seed: string; name?: string; size?: number };
const COLS = 7, ROWS = 5, own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Ein Blatt: Name groß, darunter ein Wort, unten rechts das Datum. Ursprung an der Wand in der Mitte des Blatts. */
function note(kit: Kit, { x, y, wide, high, turn, tone, layer, seed, name, size = 0.02 }: Note): Goods {
  const random = kit.rng(`zettel/${seed}`), corner = random() < 0.5 ? -1 : 1, lift = 0.01 + random() * 0.03;
  // Oben hält der Nagel, unten steht eine Ecke von der Wand ab
  const curl = (u: number, v: number) => { const t = 1 - v / high; return lift * t * t * (0.55 + (corner * u) / wide); };
  const sheet = paper(kit, { wide, high, seed: `zettel/${seed}`, tone, worn: 0.55, step: 0.05, curl, ...(random() < 0.35 ? { torn: { bottom: 0.012 } } : {}) });
  const left = -wide / 2 + 0.022, width = wide - 0.044, top = high - 0.045 - size, row = (long: number, tall: number, at: number, right = false) => scribble(random, [right ? wide / 2 - 0.02 - long : left, at], long, tall);
  const head = name ? [pen(kit, [name], [0, top], { size, seed: `zettel/${seed}/name`, align: "center", wide: size * 0.11, hand: 0.07 })] : [row(width * (0.72 + 0.28 * random()), size, top)];
  const ink = [...head, row(width * 0.62, 0.0125, top - size * 2.3), row(width * 0.42, 0.011, 0.028, true)];
  // Die Maschen des Blatts sind gröber als die Schrift, sie liegt deshalb einen guten Millimeter darüber
  const nail: [V3, V3] = [[(random() - 0.5) * 0.02, high - 0.016, 0.003], [0, 0, 1]];
  return put(kit, { papier: [sheet.page], tafel: [own(kit.paint(sheet.lay(ink).translate(0, 0, 0.0014), { tone: -1 }))], gusseisen: [cast(studs([nail], 0.006))] }, { at: [x, y - high / 2, 0.004 + layer * 0.006], rotate: [0, 0, turn] });
}

/** Über Jahre gewachsen: Alles hängt durcheinander, links überwiegen die dunklen, rechts die helleren Blätter. */
function wall(kit: Kit): Goods[] {
  const random = kit.rng("zettel/wand"), out: Goods[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const small = random() < 0.25, wide = small ? 0.13 + random() * 0.03 : 0.18 + random() * 0.09, high = small ? 0.13 + random() * 0.04 : 0.19 + random() * 0.13;
    const x = ((c + (r % 2 ? 0.28 : -0.28) + (random() - 0.5) * 0.55) / (COLS - 1) - 0.5) * 1.42, y = 1 - (r + (random() - 0.5) * 0.7) * 0.205;
    // Unter den lesbaren Blättern bleibt die Lage flach, sonst stäche eine Ecke durch
    const near = Math.abs(x - 0.3) < 0.36 && Math.abs(y - 0.68) < 0.3, layer = near ? random() * 1.5 : small ? 4 : random() * 3.5;
    out.push(note(kit, { x, y, wide, high, turn: (random() - 0.5) * 17, tone: -1 + 0.09 * c + random() * 1.15, layer, seed: `${r}-${c}`, size: small ? 0.014 : 0.018 + random() * 0.006 }));
  }
  return out;
}

export default defineAsset({
  id: "druckerei-wandzettel",
  budget: { triangles: 18500, size: [1.8, 1.2, 0.09], tolerance: 0.1 },
  build(kit) {
    // Schrift und Blätter liegen dicht übereinander, gerechnete Verdeckung malte Flecken. Den Schatten wirft die Laterne.
    kit.ambient(false);
    const known = note(kit, { x: 0.12, y: 0.77, wide: 0.31, high: 0.25, turn: -2.5, tone: 0.45, layer: 6, seed: "bekannt", name: "Sonorum Penna", size: 0.0215 });
    const fresh = note(kit, { x: 0.47, y: 0.61, wide: 0.31, high: 0.27, turn: 3, tone: 0.98, layer: 8, seed: "neu", name: "Regina Aurum", size: 0.023 });
    return kit.group(
      ...shelve(kit, stack(...wall(kit), known)), kit.part("zettel-neu", ...shelve(kit, fresh)),
      kit.hotspot("hotspot-wand", kit.place(kit.bevelBox(1.8, 1.2, 0.04, { bevel: 0 }), { at: [0, 0.6, 0.08] })),
    );
  },
});

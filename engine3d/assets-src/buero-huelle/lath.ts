// Eine Leiste des Büros: Getäfel, Fenster und Tür sind aus demselben dunkel gebeizten Holz. Gefast, unten im Schmutz der Schuhe,
// an den Kanten blank. Liegt sie quer, läuft die Maserung mit.
import type { BufferGeometry } from "three";
import { edges, own } from "../kit/doorway.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";

type Lath = { tone?: number; bevel?: number; /** So blank sind die Kanten */ wear?: number; /** Hier beginnt der Schmutz, von dort 30 cm nach oben. `false`: keiner */ dirty?: number | false; /** Enden, die man sieht */ ends?: boolean };
/** Breite, Höhe, Tiefe und Mitte in Metern */
export function lath(kit: Kit, [w, h, d]: V3, at: V3, { tone = 0, bevel = 0.004, wear = 0.5, dirty = 0, ends = false }: Lath = {}): BufferGeometry {
  const across = w > h, long = Math.max(w, h), g = plankOf(kit, Math.min(w, h), long, d, { bevel, rows: Math.max(1, Math.round(long / 0.32)), ends, tone });
  const o = across ? lying(kit, g, at) : kit.place(g, { at });
  if (dirty !== false) kit.paint(o, { tone: -0.5, dirt: 0.5, where: ([, y]) => Math.max(0, 1 - (y - dirty) / 0.3) * 0.8 });
  return own(edges(kit, o, wear));
}

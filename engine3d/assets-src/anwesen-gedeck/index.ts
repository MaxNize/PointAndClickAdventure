// Das Gedeck der stillen Tischgesellschaft: sieben gleiche Plätze, zwei Hauben, zwei Leuchter. Silber, Glas, Leinen, kein Gold.
// Benutzt ist nur der Platz am Fußende. `part:teller-leer` zeigt dort, was übrig bleibt, sobald der Gast aufgestanden ist (dinge.json).
// Ursprung: Tischmitte auf dem Leinen.
import { defineAsset, type Kit } from "../kit/index.ts";
import { put, stack } from "../kit/stores.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { leftovers, setting } from "./place.ts";
import { CANDLES, CLOCHE, type Seat, SEATS } from "./plan.ts";
import { candelabra, cloche } from "./silver.ts";

const place = ({ plate, turn }: Seat) => ({ at: [plate[0], 0, plate[1]] as const, rotate: [0, turn, 0] as const });
const gutta = SEATS.find((s) => s.who === "gutta")!;
const table = (kit: Kit) => stack(...SEATS.map((s) => put(kit, setting(kit, { side: s.glass, eaten: s === gutta }), place(s))), { "stahl-blank": [-CLOCHE, CLOCHE].flatMap((x) => cloche(kit).map((g) => kit.place(g, { at: [x, 0, 0] }))) });

export default defineAsset({
  id: "anwesen-gedeck",
  budget: { triangles: 48000, size: [5.18, 0.3, 1.13], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.06, wall: false });
    const lamps = candelabra(kit, [-CANDLES.x, CANDLES.x]);
    return kit.group(
      ...laid(kit, stack(table(kit), { "stahl-blank": lamps.silver })), ...lamps.lights,
      kit.part("teller-leer", ...laid(kit, put(kit, leftovers(kit), place(gutta)))),
      ...[-1, 1].map((s, i) => kit.marker("anchor", `kerze-${i + 1}`, [s * CANDLES.x, CANDLES.flame, 0], [0, 1, 0])),
    );
  },
});

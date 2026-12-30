// Vitas Geschichtsbuch, aufgeschlagen auf ihrem Bett (Kapitel 3). Weiter hinten fehlt ein Blatt: Im Falz steht nur noch der gerissene Rest.
// Ursprung: Mitte des Rückens auf der Decke, der Fuß zeigt zum Betrachter.
import type { BufferGeometry } from "three";
import { cloth } from "../bett-links/bedding.ts";
import { lift, openBook } from "../bett-rechts/things.ts";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";

/** Seite des Lehrbuchs durch Seite des Buchs auf Reginas Bett */
const GROW = 1.36;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Gedruckte Zeilen auf beiden Seiten, Absätze enden kürzer. Sie halten Abstand vom Falz, dort steht der Rest */
const lines = (kit: Kit): BufferGeometry => kit.merge(...([1, -1] as const).flatMap((s) => Array.from({ length: 13 }, (_, i) => {
  const from = s > 0 ? 0.036 : -0.11, long = i % 6 === 5 ? 0.036 : 0.074;
  return cloth(8, 1, (u, v) => { const x = from + long * u; return [x, 0.0064 + lift(Math.abs(x), s > 0 ? 0.011 : 0.021, 0.125), 0.075 - i * 0.0115 - v * 0.002]; }, 0);
})));
/** Was vom Blatt blieb: ein schmaler Streifen aus dem Falz, der flach über der nächsten Seite steht, die Kante grob gerissen */
const stub = (kit: Kit): BufferGeometry => cloth(5, 70, (u, v) => {
  const x = 0.001 + u * (0.012 + 0.012 * kit.noise(v * 7, 1, 1) + 0.007 * (kit.noise(v * 38, 2, 5) - 0.5));
  return [x, 0.0068 + lift(x, 0.011, 0.125) + 0.22 * x, (0.5 - v) * 0.174];
}, 0.0006);

export default defineAsset({
  id: "zimmer-buch",
  budget: { triangles: 12000, size: [0.395, 0.035, 0.314], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.04, growth: 0.02, detail: 0.03, ground: false, wall: false });
    const { cover, paper: pages } = openBook(kit, { at: [0, 0, 0], turn: 0 });
    // Heller als die alten Seiten: Das Papier ist an der Kante frisch gebrochen
    const rest = kit.paint(stub(kit), { tone: 1, dirt: 0 });
    const book = kit.pivot("lehrbuch", [0, 0.002, 0], kit.mesh(own(cover), "leder"), kit.mesh(own(kit.merge(pages, rest)), "papier"), kit.pivot("lehrbuch-zeilen", [0, 0, 0], kit.mesh(own(lines(kit)), "tafel", { castShadow: false })));
    book.rotation.y = (-9 * Math.PI) / 180; book.scale.setScalar(GROW);
    return kit.group(kit.part("zimmer-buch", book), kit.hotspot("hotspot-buecher", kit.place(kit.bevelBox(0.4, 0.12, 0.3, { bevel: 0 }), { at: [0, 0.05, 0] })));
  },
});

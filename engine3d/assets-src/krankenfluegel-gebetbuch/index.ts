// Ein kleines, dickes Gebetbuch. Jede Seite hat ein Eselsohr, deshalb klafft der Deckel über der Ecke. Kein Titel, nur ein geprägter
// Rahmen. Ursprung: Mitte der Standfläche, der Rücken zeigt nach hinten links, die Ecke mit den Eselsohren nach vorn.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { border } from "../kit/joinery.ts";
import type { V2 } from "../kit/solid.ts";
import { type Goods, put, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own } from "../krankenfluegel-schreibtisch/things.ts";

/** Länge des Rückens entlang X, Tiefe zum Schnitt entlang Z, Dicke */
const W = 0.142, D = 0.102, T = 0.039, EAR = 0.026, TILT = 4.6;

/** Seitenblock ohne die Ecke, in der die Ohren sitzen */
function pages(kit: Kit): BufferGeometry[] {
  const random = kit.rng("seiten"), n = 15, low = 0.0032, step = (T - 0.0064) / n, out: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const g = (random() - 0.5) * 0.0016, e = EAR * (0.8 + 0.3 * random()), x = W / 2 - 0.004 + g, z = D / 2 - 0.0035 + (random() - 0.5) * 0.0014, y = low + i * step, rise = i / n;
    const sheet: V2[] = [[-W / 2 + 0.004, -D / 2], [x, -D / 2], [x, z - e], [x - e, z], [-W / 2 + 0.004, z]];
    out.push(own(kit.paint(kit.place(kit.extrude(sheet.map(([a, b]): V2 => [a, -b]).reverse(), { depth: step - 0.0003, bevel: 0, rim: 0 }), { at: [0, y, 0], rotate: [-90, 0, 0] }), { tone: 0.3 + random() * 0.25, dirt: 0.22 })));
    // Das umgeknickte Dreieck liegt auf seiner Seite und hebt alles darüber ein wenig an
    for (let k = 0; k < 2; k++) {
      const s = e * (0.97 - 0.12 * k * random()), t = 0.0005, fold: V2[] = [[x - 0.0004, z - e], [x - e, z], [x - s * (0.93 + 0.1 * random()), z - s * (0.93 + 0.1 * random())]];
      out.push(own(kit.paint(kit.place(kit.extrude(fold.map(([a, b]): V2 => [a, -b]).reverse(), { depth: t, bevel: 0, rim: 0 }), { at: [0, y + step * (0.35 + 0.5 * k), 0], rotate: [-90, 0, 0] }), { tone: 0.6 + random() * 0.3, dirt: 0.12 })));
    }
    // Aufgefächerte Kante: Je weiter oben, desto höher steht das Ohr heraus
    const lip: V2[] = [[0, 0], [e * 1.41, 0], [e * 0.7, 0.0011 + 0.0016 * rise]];
    out.push(own(kit.paint(kit.place(kit.extrude(lip, { depth: 0.0005, bevel: 0, rim: 0 }), { at: [x - e, y, z], rotate: [0, 45, 0] }), { tone: 0.75, dirt: 0.1 })));
  }
  return out;
}
function book(kit: Kit): Goods {
  const hide = (g: BufferGeometry, tone: number) => own(kit.paint(kit.paintWear(kit.paint(g, { tone }), { amount: 0.9, dirt: 0.45, radius: 0.006 }), { tone: 0.6, wear: 0.45, where: ([x, , z]) => 0.7 * Math.exp(-(((x - 0.035) / 0.03) ** 2) - ((z - 0.03) / 0.026) ** 2) }));
  const board = () => kit.refine(kit.place(kit.extrude(kit.roundCorners([[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]], 0.004, { segments: 3 }), { depth: 0.0032, bevel: 0.001, segments: 1, rim: 0 }), { rotate: [-90, 0, 0] }), 0.024);
  // Rücken gerundet, mit drei Bünden
  const arc = (r: number): V2[] => Array.from({ length: 11 }, (_, i): V2 => { const a = Math.PI / 2 + (Math.PI * i) / 10; return [Math.cos(a) * (0.0075 + r), T / 2 + Math.sin(a) * (T / 2 + r)]; });
  const spine = kit.place(kit.extrude(arc(0), { depth: W, bevel: 0, rim: 0, center: true }), { at: [0, 0, -D / 2 + 0.001], rotate: [0, -90, 0] }), ribs = [-0.04, 0, 0.04].map((x) => kit.place(kit.extrude(arc(0.0016), { depth: 0.005, bevel: 0.0012, segments: 1, rim: 0, center: true }), { at: [x, 0, -D / 2 + 0.001], rotate: [0, -90, 0] }));
  // Der obere Deckel dreht sich am Rücken und hängt über den Ohren am höchsten
  const open = (g: BufferGeometry) => kit.place(kit.place(g, { at: [0, 0, D / 2] }), { at: [0, T - 0.0032, -D / 2], rotate: [-TILT, 0, 1.3] });
  const frame = kit.place(border(W - 0.022, D - 0.022, 0.0028, 0.0008), { at: [0, 0.0032, 0], rotate: [-90, 0, 0] }), inner = kit.place(border(W - 0.036, D - 0.036, 0.0014, 0.0006), { at: [0, 0.0032, 0], rotate: [-90, 0, 0] });
  const ribbon = own(kit.paint(kit.tube([[-0.012, 0.022, D / 2 - 0.012], [-0.013, 0.0215, D / 2 + 0.001], [-0.016, 0.012, D / 2 + 0.006], [-0.018, 0.0012, D / 2 + 0.012], [-0.014, 0.001, D / 2 + 0.031]], 0.001, { bend: 0.005, profile: [[-0.0004, -0.0028], [0.0004, -0.0028], [0.0004, 0.0028], [-0.0004, 0.0028]], normal: [0, 1, 0] }), { tone: -0.2, dirt: 0.2 }));
  return { leder: [hide(board(), 0.15), hide(open(kit.merge(board(), frame, inner)), 0.3), hide(kit.merge(spine, ...ribs), 0.05)], papier: pages(kit), "lack-rot": [ribbon] };
}
export default defineAsset({
  id: "krankenfluegel-gebetbuch",
  budget: { triangles: 6000, size: [0.17, 0.05, 0.14], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.04, growth: 0.04, ground: true, wall: false });
    return kit.group(kit.part("r08-gebetbuch", ...shelve(kit, put(kit, book(kit), { at: [0, 0.0045, 0.006], rotate: [0, 16, 0] })), kit.hotspot("hotspot-gebetbuch", kit.place(kit.bevelBox(0.2, 0.17, 0.2, { bevel: 0 }), { at: [0, 0.085, 0] }))));
  },
});

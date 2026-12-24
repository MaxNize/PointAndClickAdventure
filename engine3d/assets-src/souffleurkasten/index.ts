// Souffleurkasten: Er steckt in der Lücke der Rüstwand, unten ein Kasten mit Lüftungslamellen, darüber die Muschelhaube. Auf dem Pult
// liegt ein Textbuch, im Dunkeln dahinter leuchten zwei grüne Augen. Der Validator liest nur mit.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { arch, FACE, HOOD, hood, SILL } from "./haube.ts";

const FOOT = 0.3, EYES: V3 = [0, 1.1, -0.02];

/** Kasten unter der Haube. Unten springt er mit einer Kehle zur Rüstwand zurück (Vorderkante z 0,2175). */
function casing(kit: Kit): { wood: BufferGeometry[]; brass: BufferGeometry[] } {
  const wood: BufferGeometry[] = [], brass: BufferGeometry[] = [], W = 0.8;
  const put = (g: BufferGeometry, at: V3, tone: number, along: "x" | "y" = "x", rotate: V3 = [0, 0, 0]) => wood.push(kit.place(kit.paint(kit.paintWear(kit.uv(g, "grain", { along, offset: [tone * 7, tone * 3] }), { amount: 0.85, radius: 0.008 }), { tone }), { at, rotate }));
  const side: V2[] = [[-0.05, FOOT], [-0.212, FOOT], [-0.222, 0.306], [-0.226, 0.322], [-0.236, 0.342], [-0.254, 0.356], [-0.268, 0.36], [-0.268, 0.712], [-0.05, 0.712]];
  put(kit.extrude(side, { depth: W, bevel: 0.003, segments: 1, rim: 0 }), [-W / 2, 0, 0], -0.2, "x", [0, 90, 0]);
  for (const s of [-1, 1]) put(kit.bevelBox(0.09, 0.345, 0.034, { bevel: 0.006, rim: 0.01 }), [s * (W / 2 - 0.045), 0.537, 0.283], 0.02 * s, "y");
  put(kit.bevelBox(W - 0.18, 0.062, 0.03, { bevel: 0.005, rim: 0 }), [0, 0.679, 0.281], 0.08); put(kit.bevelBox(W - 0.18, 0.052, 0.03, { bevel: 0.005, rim: 0 }), [0, 0.391, 0.281], -0.06);
  // Lamellen: schräg gestellt, eine hängt etwas
  for (let i = 0; i < 4; i++) put(kit.bevelBox(W - 0.18, 0.056, 0.011, { bevel: 0.003, segments: 1, rim: 0 }), [0, 0.447 + i * 0.06, 0.284], 0.1 * Math.sin(i * 4), "x", [-32, 0, i === 2 ? 1 : 0]);
  // Pultbrett mit gerundeter Kante, an der die Ärmel liegen
  put(kit.bevelBox(W + 0.03, 0.034, 0.3, { bevel: 0.01, rim: 0.014 }), [0, SILL - 0.017, 0.178], 0.14);
  const plate = kit.extrude(kit.roundCorners([[-0.055, -0.019], [0.055, -0.019], [0.055, 0.019], [-0.055, 0.019]], 0.007), { depth: 0.003, bevel: 0.001, segments: 1, rim: 0 });
  brass.push(kit.place(plate, { at: [0, 0.679, 0.2955] }), kit.paint(kit.place(kit.text7("PST", { height: 0.022, depth: 0.0025, bevel: 0 }), { at: [0, 0.668, 0.298] }), { wear: 1 }), ...[-0.047, 0.047].map((x) => kit.place(kit.head({ radius: 0.0035, style: "round" }), { at: [x, 0.679, 0.2985], up: [0, 0, 1] })));
  return { wood, brass };
}

/** Aufgeschlagenes Textbuch, zum Saal geneigt, damit man die Zeilen sieht. Rechts ist weniger übrig als links: Das Stück ist fast vorbei. */
function book(kit: Kit): { paper: BufferGeometry[]; leather: BufferGeometry[]; ribbon: BufferGeometry[] } {
  const paper: BufferGeometry[] = [], leather: BufferGeometry[] = [], lay = (g: BufferGeometry) => kit.place(g, { at: [0.012, SILL + 0.042, 0.2], rotate: [27, -5, 0] }), W = 0.158;
  const sag = (x: number, thick: number) => thick * (0.35 + 0.65 * Math.min(1, x / 0.05) ** 0.6) * (1 - 0.35 * (x / W) ** 2);
  for (const [s, thick] of [[-1, 0.03], [1, 0.016]] as const) {
    const top = [0, 0.006, 0.014, 0.026, 0.045, 0.08, 0.12, W].map((x): V2 => [s * x, sag(x, thick)]), profile: V2[] = [[0, 0], ...top, [s * W, 0]];
    paper.push(lay(kit.place(kit.paint(kit.extrude(profile, { depth: 0.2, bevel: 0 }), { tone: -0.6 }), { at: [0, 0, -0.1] })));
    for (let i = 0; i < 7; i++) { const short = i === 2 || i === 6 ? 0.045 : 0, w = 0.104 - short, x = 0.026 + w / 2 + 0.014; leather.push(lay(kit.place(kit.bevelBox(w, 0.0016, 0.006, { bevel: 0 }), { at: [s * x, sag(x, thick) + 0.0004, -0.072 + i * 0.024], rotate: [0, 0, s * -4] }))); }
    leather.push(lay(kit.place(kit.bevelBox(W + 0.008, 0.005, 0.214, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [s * (W / 2 + 0.002), -0.003, 0] })));
  }
  const hang: V3[] = [[0.02, 0.034, -0.09], [0.012, 0.022, 0], [0.004, 0.018, 0.09], [0.006, 0.002, 0.115], [0.01, -0.05, 0.118], [0.004, -0.09, 0.121]];
  const ribbon = kit.tube(hang, 0.005, { profile: [[-0.006, -0.0006], [0.006, -0.0006], [0.006, 0.0006], [-0.006, 0.0006]], bend: 0.012 });
  // Keil unter dem Buch
  const wedge = kit.place(kit.bevelBox(0.26, 0.012, 0.17, { bevel: 0.002, segments: 1, rim: 0 }), { at: [0.012, SILL + 0.03, 0.195], rotate: [27, -5, 0] });
  leather.push(wedge);
  return { paper, leather, ribbon: [kit.paint(kit.place(ribbon, { at: [0.012, SILL + 0.042, 0.2], rotate: [27, -5, 0] }), { tone: 1 })] };
}

export default defineAsset({
  id: "souffleurkasten",
  budget: { triangles: 8000, size: [0.83, 1.2, 0.63] },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0.12, detail: 0.08, wall: false });
    const box = casing(kit), top = hood(kit), text = book(kit), own = (list: BufferGeometry[]) => { const g = kit.merge(...list); g.userData.painted = true; return g; };
    const eye = kit.place(kit.lathe([[0, -1], [0.5, -0.87], [0.87, -0.5], [1, 0], [0.87, 0.5], [0.5, 0.87], [0, 1]], { segments: 12, bevel: 0 }), { scale: [0.023, 0.029, 0.011] });
    const eyes = kit.pivot("souffleur-blick", EYES, kit.mesh(kit.merge(...[-0.063, 0.063].map((x) => kit.place(eye, { at: [x, 0, 0], rotate: [0, 0, x * -90] }))), "leuchten-gruen"));
    return kit.group(
      kit.mesh(own([...box.wood, ...top.wood, ...top.dark]), "holz-dunkel"), kit.mesh(own(text.ribbon), "samt"), kit.mesh(kit.merge(...top.copper), "kupfer"), kit.mesh(own(box.brass), "messing"),
      kit.mesh(own(text.paper), "papier"),
      // Eigener Knoten, damit Leisten und Zeilen keine dunklen Keile auf Stirn und Papier werfen
      kit.pivot("aufgesetzt", [0, 0, 0], kit.mesh(own(top.ribs), "holz-dunkel"), kit.mesh(kit.merge(...text.leather), "leder")),
      kit.part("souffleur-augen", eyes),
      kit.hotspot("hotspot-souffleurkasten", kit.place(kit.extrude([[-0.4, FOOT], ...arch({ half: 0.4, spring: HOOD.spring, crown: 1.5 }, SILL, 8).reverse(), [0.4, FOOT]] as V2[], { depth: 0.36, bevel: 0 }), { at: [0, 0, FACE - 0.34] })),
      kit.marker("light", "souffleur", [0, 1.02, 0.14], [0, -0.75, 0.6]), kit.marker("anchor", "souffleurkasten", [0, 1.02, FACE]),
    );
  },
});

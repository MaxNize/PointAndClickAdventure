// Schautafel „A und B, aber nicht C“ an zwei Ketten: Bedingung, Hebelbilder, Zahnrad und Siegel. Hängt an den Ösen des
// Deckenrohrs und pendelt (world3d/maschinenraum/schautafel.json). Die Zeichen sind dieselben Strichzüge wie auf der Lampentafel.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast } from "../kit/fittings.ts";
import { stroke, studs } from "../kit/switchgear.ts";
import { SIGN, SIGNS } from "../pult/layout.ts";
import { SEAL, sealOutline } from "../siegel/seal.ts";
import { facetStar } from "../siegelpresse/parts.ts";
import { cog } from "../werkbank/clutter.ts";
import { HANG, LEVERS, LINKS, ROWS, SIZE } from "./layout.ts";

const { w: W, low: LOW, top: TOP } = SIZE, MID = (LOW + TOP) / 2, TALL = TOP - LOW;
/** Vorderseite der Schieferplatte und des Rahmens. */
const FACE = 0.014, RIM = 0.023, T = 0.056;

const flat = (kit: Kit, outline: V2[], x: number, y: number, depth = 0.007) => kit.place(kit.extrude(outline, { depth, bevel: 0.0015, segments: 1, rim: 0 }), { at: [x, y, FACE] });

function chain(kit: Kit, x: number): BufferGeometry {
  const from = HANG.y - 0.013, to = TOP + 0.014, n = 13, pitch = (from - to) / (n - 1), half = pitch / 2 + 0.006, w = 0.0135;
  const link = kit.tube([[-w, -half + w], [0, -half], [w, -half + w], [w, half - w], [0, half], [-w, half - w]].map(([a, b]): V3 => [a!, b!, 0]), 0.0046, { closed: true, radial: 4 });
  return kit.merge(...Array.from({ length: n }, (_, i) => kit.place(link, { at: [x, from - i * pitch, 0], rotate: [0, i % 2 ? 90 : 0, 0] })));
}

/** Hebelbild: Schlitz mit Anschlägen, Knauf oben oder unten. */
function lever(kit: Kit, x: number, up: boolean): { slot: BufferGeometry; knob: BufferGeometry } {
  const y = ROWS.levers, stop = (dy: number) => flat(kit, stroke([[-0.04, dy], [0.04, dy]], 0.013), x, y, 0.005);
  return {
    slot: kit.merge(flat(kit, stroke([[0, -0.1], [0, 0.1]], 0.026), x, y, 0.005), stop(-0.108), stop(0.108)),
    knob: kit.place(kit.lathe([[0, 0], [0.039, 0], [0.042, 0.009], [0.033, 0.022], [0.016, 0.028], [0, 0.029]], { segments: 18, bevel: 0 }), { at: [x, y + (up ? 0.086 : -0.086), FACE + 0.004], rotate: [90, 0, 0] }),
  };
}

/** Das Siegel wie überall im Museum: 16 Bögen, goldenes Medaillon, Stern. Hier als Emailbild ohne Bänder. */
function seal(kit: Kit, x: number, y: number, r = 0.095): { rosette: BufferGeometry; medal: BufferGeometry; star: BufferGeometry } {
  const disc = SEAL.medallion * r;
  return {
    rosette: flat(kit, sealOutline(r, { per: 4 }), x, y, 0.012),
    medal: kit.place(kit.lathe([[0, 0], [disc, 0], [disc, 0.004], [disc * 0.93, 0.0065], [disc * 0.86, 0.0045], [0, 0.0045]], { segments: 28, bevel: 0, crease: 40 }), { at: [x, y, FACE + 0.011], rotate: [90, 0, 0] }),
    star: kit.place(facetStar(SEAL.star * r, 0.009), { at: [x, y, FACE + 0.0165] }),
  };
}

/** Die Formel leuchtet schwach: Blankes Messing spiegelte die Deckenlampe, dann strahlte ein Buchstabe und die übrigen waren dunkel. */
const lit = (mesh: Object3D): Object3D => { mesh.userData.glow = 0.6; return mesh; };

function board(kit: Kit): Object3D[] {
  const panel = (w: number, h: number, d: number, z: number) => kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at: [0, MID, z] });
  const frame = kit.place(kit.extrude({ outline: kit.rect(W, TALL, 0.03, 3), holes: [kit.rect(W - 2 * T, TALL - 2 * T, 0.014, 2)] }, { depth: 2 * RIM, bevel: 0.009, segments: 1, rim: 0 }), { at: [0, MID, -RIM] });
  // Schiefer mit verwischter Kreide: hell in weichen Schwaden, nie unter den Zeichen gemalt, die liegen obenauf
  const slate = kit.paint(kit.refine(panel(W - 2 * T + 0.01, TALL - 2 * T + 0.01, 0.02, FACE - 0.01), 0.16), { tone: 0.22, where: ([x, y]) => Math.max(0, kit.noise(x * 2.2 + 7, y * 3.4, 1.5) * 2 - 0.75) });
  const sign = (name: keyof typeof SIGNS, x: number) => flat(kit, stroke(SIGNS[name], SIGN.width), x, ROWS.rule - 0.005);
  const letters = LEVERS.map((l) => kit.place(kit.text7(l.letter, { height: 0.17, depth: 0.009, weight: 0.15, align: "center" }), { at: [l.x, ROWS.rule - 0.085, FACE] }));
  const levers = LEVERS.map((l) => lever(kit, l.x, l.up)), wax = seal(kit, 0.34, ROWS.result);
  const corners = [-1, 1].flatMap((i) => [-1, 1].map((j): V3 => [i * (W / 2 - T / 2), MID + j * (TALL / 2 - T / 2), RIM]));
  // Trennlinie zwischen Bedingung und Folge, Pfeil vom laufenden Rad zum Siegel
  const trim = kit.place(kit.extrude({ outline: kit.rect(W - 0.02, TALL - 0.02, 0.024, 3), holes: [kit.rect(W - 0.034, TALL - 0.034, 0.018, 3)] }, { depth: 0.004, bevel: 0, segments: 1, rim: 0 }), { at: [0, MID, RIM - 0.002] });
  const divider = flat(kit, stroke([[-0.46, 0], [0.46, 0]], 0.007), 0, 2.262, 0.004), arrow = [flat(kit, stroke([[-0.13, 0], [0.12, 0]], 0.018), 0.02, ROWS.result), flat(kit, stroke([[0.06, 0.058], [0.13, 0], [0.06, -0.058]], 0.018), 0.02, ROWS.result, 0.0068)];
  const eyes = HANG.x.map((x) => kit.place(kit.tube(kit.ring(0.017, 12, { axis: "x" }), 0.0055, { closed: true, radial: 5 }), { at: [x, TOP + 0.008, 0] }));
  return [
    kit.mesh(cast(kit.merge(frame, panel(W - 0.04, TALL - 0.04, 0.02, -0.01)), { wear: 0.9, tone: 0.1 }), "gusseisen"),
    kit.mesh(slate, "tafel"),
    lit(kit.mesh(kit.merge(...letters, sign("und", LINKS.and), sign("und", LINKS.and2), sign("nicht", LINKS.not)), "leuchten-gold")),
    kit.mesh(kit.merge(trim, kit.place(cog(kit, 12, 0.094, 0.01), { at: [-0.34, ROWS.result, FACE + 0.004] }), ...arrow, divider, wax.star, studs(corners, 0.013), ...eyes), "messing"),
    kit.mesh(kit.merge(kit.paint(kit.merge(...levers.map((l) => l.slot)), { wear: 0.75 }), ...HANG.x.map((x) => chain(kit, x))), "nietenstahl"),
    kit.mesh(kit.merge(...levers.map((l) => l.knob), wax.rosette), "lack-rot"), kit.mesh(wax.medal, "gold"),
  ];
}

export default defineAsset({
  id: "schautafel",
  budget: { triangles: 7000, size: [W, HANG.y - LOW + 0.019, 0.066], tolerance: 0.02 },
  build(kit): Object3D {
    kit.ambient({ distance: 0.05, growth: 0.02, ground: false, wall: false });
    const hung = board(kit).map((m) => { m.position.y -= HANG.y; return m; });
    // Der Klickkörper steht fest: Die Tafel schwingt höchstens gut zwei Zentimeter
    return kit.group(kit.pivot("tafel", [0, HANG.y, HANG.z], ...hung), kit.hotspot("hotspot-schautafel", kit.place(kit.bevelBox(W, TALL, 0.1, { bevel: 0 }), { at: [0, MID, HANG.z] })));
  },
});

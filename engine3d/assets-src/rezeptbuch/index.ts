// Guttas eigenes Rezeptbuch, das er Vita im Korridor überreicht: ein schwerer alter Lederband mit Bünden, Beschlägen, zwei Schließen
// und seinem Zeichen in Kupfer. Es liegt flach, wie man es mit beiden Händen trägt. Ursprung: Mitte der Standfläche. Der Deckel
// zeigt nach +Y, der Kopf nach −Z, der Rücken nach −X: So liest es, wer es bekommt, denn +Z zeigt bei der Übergabe zum Nehmer.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const WIDE = 0.19, THICK = 0.05, LONG = 0.25, COVER = 0.005;
/** Halbe Breite bis zum Gelenk am Rücken, dahinter wölbt er sich um BULGE */
const JOINT = WIDE / 2 - 0.004, BULGE = 0.008;
const top = (y = 0) => THICK + y;

/** Wölbung des Rückens als Linie [x, y], `out`: so weit liegt sie außen darauf */
const spineLine = (out: number): V2[] => Array.from({ length: 11 }, (_, i) => { const a = (i / 5 - 1) * 1.35; return [JOINT + (BULGE + out) * Math.cos(a), THICK / 2 + (THICK / 2 - 0.001 + out) * Math.sin(a) / Math.sin(1.35)]; });

function leather(kit: Kit): BufferGeometry {
  const cover = (y: number) => kit.place(kit.refine(kit.bevelBox(WIDE, COVER, LONG, { bevel: 0.0018, segments: 2, rim: 0 }), 0.03), { at: [0, y, 0] });
  const line = spineLine(0), shell: V2[] = [...line, ...[...line].reverse().map(([x, y]): V2 => [x - 0.004, THICK / 2 + (y - THICK / 2) * 0.86])];
  const spine = kit.place(kit.refine(kit.extrude(shell, { depth: LONG, bevel: 0.0006, segments: 1, rim: 0 }), 0.03), { at: [0, 0, -LONG / 2] });
  const bands = [-0.092, -0.046, 0, 0.046, 0.092].map((z) => kit.tube(spineLine(0.0004).map(([x, y]): V3 => [x, y, z]), 0.0036, { radial: 9 }));
  // Riemen der Schließen: vom hinteren Deckel über den Schnitt auf den vorderen
  const x = -WIDE / 2, strap = [-0.066, 0.066].map((z) => kit.tube([[x + 0.03, -0.0004, z], [x + 0.004, -0.0006, z], [x - 0.0022, 0.004, z], [x - 0.0026, THICK / 2, z], [x - 0.0022, THICK - 0.004, z], [x + 0.004, top(0.0007), z], [x + 0.021, top(0.0008), z]], 0.006, { profile: [[-0.0075, -0.0009], [0.0075, -0.0009], [0.0075, 0.0009], [-0.0075, 0.0009]], normal: [0, -1, 0] }));
  return kit.merge([cover(COVER / 2), cover(THICK - COVER / 2), spine, ...bands].map((g) => kit.paintWear(kit.paint(g, { tone: 0.35 }), { amount: 0.75, dirt: 0.45, radius: 0.01 })), strap.map((g) => kit.paint(g, { tone: -0.25, wear: 0.4 })));
}

/** Lagen aus Blättern, keine ganz wie die andere, das Buch ist benutzt */
function pages(kit: Kit): BufferGeometry {
  const random = kit.rng("lagen"), many = 13, high = (THICK - 2 * COVER) / many;
  return kit.merge(Array.from({ length: many }, (_, i) => {
    const inset = random() * 0.0016, slip = (random() - 0.5) * 0.0012, w = WIDE - 0.011 - inset;
    return kit.paint(kit.place(kit.bevelBox(w, high * 0.97, LONG - 0.011 - inset, { bevel: 0.0005, segments: 1, rim: 0 }), { at: [WIDE / 2 - 0.004 - w / 2, COVER + high * (i + 0.5), slip] }), { tone: random() * 0.5 - 0.35, dirt: 0.25 + random() * 0.35 });
  }));
}

/** Beschläge auf dem Deckel: Ecken mit Nägeln, eine Linie als Rahmen, der Ring um das Zeichen, die Enden der Schließen */
function brass(kit: Kit): BufferGeometry {
  const corner: V2[] = [[0, 0], [0.036, 0], [0.033, 0.006], [0.023, 0.009], [0.018, 0.018], [0.009, 0.023], [0.006, 0.033], [0, 0.036]], studs: V3[] = [];
  const corners = [1, -1].flatMap((sx) => [1, -1].flatMap((sz) => [1, -1].map((face) => {
    const at: V3 = [sx * (WIDE / 2 + 0.0004), face > 0 ? top(-0.0003) : 0.0003, sz * (LONG / 2 + 0.0004)], shape = corner.map(([a, b]): V2 => [at[0] - sx * a, at[2] - sz * b]);
    if (face > 0) studs.push(...([[0.008, 0.008], [0.027, 0.0045], [0.0045, 0.027]] as const).map(([a, b]): V3 => [at[0] - sx * a, top(0.0012), at[2] - sz * b]));
    // Der Umriss liegt in [x, z], extrudiert wird nach oben. Dafür kippt die Ebene, z läuft gegen y.
    const outline = shape.map(([a, b]): V2 => [a, -b]), flat = kit.extrude(sx * sz > 0 ? outline : [...outline].reverse(), { depth: 0.0016, bevel: 0.0005, segments: 1, rim: 0 });
    return kit.place(flat, { rotate: [-90, 0, 0], at: [0, face > 0 ? at[1] : at[1] - 0.0013, 0] });
  })));
  const frame = [0.017, 0.0205].map((inset, i) => { const x = WIDE / 2 - inset - 0.004, z = LONG / 2 - inset; return kit.tube(kit.roundCorners([[-x, -z], [x, -z], [x, z], [-x, z]], 0.012, { segments: 6 }).map(([a, b]): V3 => [a, top(0.0001), b]), i ? 0.0004 : 0.0008, { closed: true, radial: 6 }); });
  const ring = [0.0465, 0.0505].map((r, i) => kit.tube(kit.circle(r, 56).map(([a, b]): V3 => [a, top(0.0002), b]), i ? 0.0009 : 0.0014, { closed: true, radial: 7 }));
  const plates = [-0.066, 0.066].map((z) => kit.place(kit.bevelBox(0.014, 0.0026, 0.019, { bevel: 0.0008, segments: 2, rim: 0 }), { at: [-WIDE / 2 + 0.024, top(0.0014), z] }));
  studs.push(...[-0.066, 0.066].map((z): V3 => [-WIDE / 2 + 0.024, top(0.0026), z]));
  return kit.merge([...corners, ...frame, ...ring, ...plates, kit.rivets(studs, { radius: 0.0021, height: 0.0014, segments: 10 })].map((g) => kit.paint(g, { wear: 0.55, dirt: 0.4 })));
}

/** Guttas Zeichen: Kreis, Dreieck und Kreis darin. Die Spitze zeigt zum Kopf des Buchs. */
function sign(kit: Kit): BufferGeometry {
  const y = top(0.0006), tips = [90, 210, 330].map((deg): V3 => [Math.cos((deg * Math.PI) / 180) * 0.04, y, Math.sin((deg * Math.PI) / 180) * 0.04]), loop = (r: number) => kit.tube(kit.circle(r, 44).map(([a, b]): V3 => [a, y, b]), 0.0014, { closed: true, radial: 7 });
  return kit.merge(loop(0.0415), loop(0.0145), ...tips.map((p, i) => kit.tube([p, tips[(i + 1) % 3]!], 0.0014, { radial: 7 })));
}

export default defineAsset({
  id: "rezeptbuch",
  budget: { triangles: 20000, size: [0.2, 0.053, 0.262], tolerance: 0.006 },
  build(kit: Kit) {
    kit.ambient({ distance: 0.05, growth: 0.02, detail: 0.05, ground: false, wall: false });
    const ribbon = kit.tube([[0.03, THICK * 0.55, -LONG / 2 + 0.02], [0.031, THICK * 0.55, -LONG / 2 - 0.001], [0.0335, THICK * 0.42, -LONG / 2 - 0.0065], [0.0325, THICK * 0.12, -LONG / 2 - 0.0075]], 0.004, { profile: [[-0.0042, -0.0004], [0.0042, -0.0004], [0.0042, 0.0004], [-0.0042, 0.0004]], normal: [0, 1, 0] });
    // Gebaut ist es andersherum, Kopf nach +Z und Rücken nach +X
    const turned = (g: BufferGeometry) => kit.place(g, { at: [0, 0, 0], rotate: [0, 180, 0] });
    return kit.group(kit.part("buch",
      kit.mesh(turned(leather(kit)), "leder"), kit.mesh(turned(pages(kit)), "papier"), kit.mesh(turned(brass(kit)), "messing"),
      kit.mesh(turned(ribbon), "samt", { castShadow: false }), kit.mesh(turned(sign(kit)), "leuchten-kupfer", { castShadow: false }),
    ));
  },
});

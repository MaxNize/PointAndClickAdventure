// Guttas eigenes Rezeptbuch, das er Vita im Korridor überreicht: ein schwerer alter Lederband mit Bünden, Beschlägen, zwei Schließen
// und seinem Zeichen in Kupfer. Es liegt flach, wie man es mit beiden Händen trägt. Ursprung: Mitte der Standfläche. Der Deckel
// zeigt nach +Y, der Kopf nach −Z, der Rücken nach −X: So liest es, wer es bekommt, denn +Z zeigt bei der Übergabe zum Nehmer.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const WIDE = 0.19, THICK = 0.05, LONG = 0.25, COVER = 0.005;
/** Halbe Breite bis zum Gelenk am Rücken, dahinter wölbt er sich um BULGE */
const JOINT = WIDE / 2 - 0.004, BULGE = 0.008;
const top = (y = 0) => THICK + y;

/** Wölbung des Rückens als Linie [x, y], `out`: so weit liegt sie außen darauf */
const spineLine = (out: number): V2[] => Array.from({ length: 11 }, (_, i) => { const a = (i / 5 - 1) * 1.35; return [JOINT + (BULGE + out) * Math.cos(a), THICK / 2 + (THICK / 2 - 0.001 + out) * Math.sin(a) / Math.sin(1.35)]; });

const leathern = (kit: Kit, list: BufferGeometry[]) => kit.merge(list.map((g) => kit.paintWear(kit.paint(g, { tone: 0.35 }), { amount: 0.75, dirt: 0.45, radius: 0.01 })));
const cover = (kit: Kit, y: number) => leathern(kit, [kit.place(kit.refine(kit.bevelBox(WIDE, COVER, LONG, { bevel: 0.0018, segments: 2, rim: 0 }), 0.03), { at: [0, y, 0] })]);

function spine(kit: Kit): BufferGeometry {
  const line = spineLine(0), shell: V2[] = [...line, ...[...line].reverse().map(([x, y]): V2 => [x - 0.004, THICK / 2 + (y - THICK / 2) * 0.86])];
  const back = kit.place(kit.refine(kit.extrude(shell, { depth: LONG, bevel: 0.0006, segments: 1, rim: 0 }), 0.03), { at: [0, 0, -LONG / 2] });
  return leathern(kit, [back, ...[-0.092, -0.046, 0, 0.046, 0.092].map((z) => kit.tube(spineLine(0.0004).map(([x, y]): V3 => [x, y, z]), 0.0036, { radial: 9 }))]);
}

/** Riemen der Schließen: vom hinteren Deckel über den Schnitt auf den vorderen */
function straps(kit: Kit): BufferGeometry {
  const x = -WIDE / 2, strap = [-0.066, 0.066].map((z) => kit.tube([[x + 0.03, -0.0004, z], [x + 0.004, -0.0006, z], [x - 0.0022, 0.004, z], [x - 0.0026, THICK / 2, z], [x - 0.0022, THICK - 0.004, z], [x + 0.004, top(0.0007), z], [x + 0.021, top(0.0008), z]], 0.006, { profile: [[-0.0075, -0.0009], [0.0075, -0.0009], [0.0075, 0.0009], [-0.0075, 0.0009]], normal: [0, -1, 0] }));
  return kit.merge(strap.map((g) => kit.paint(g, { tone: -0.25, wear: 0.4 })));
}

/** Lagen aus Blättern, keine ganz wie die andere, das Buch ist benutzt */
function pages(kit: Kit): BufferGeometry {
  const random = kit.rng("lagen"), many = 13, high = (THICK - 2 * COVER) / many;
  return kit.merge(Array.from({ length: many }, (_, i) => {
    const inset = random() * 0.0016, slip = (random() - 0.5) * 0.0012, w = WIDE - 0.011 - inset;
    return kit.paint(kit.place(kit.bevelBox(w, high * 0.97, LONG - 0.011 - inset, { bevel: 0.0005, segments: 1, rim: 0 }), { at: [WIDE / 2 - 0.004 - w / 2, COVER + high * (i + 0.5), slip] }), { tone: random() * 0.5 - 0.35, dirt: 0.25 + random() * 0.35 });
  }));
}

const metal = (kit: Kit, list: BufferGeometry[]) => kit.merge(list.map((g) => kit.paint(g, { wear: 0.55, dirt: 0.4 })));
const nails = (kit: Kit, at: V3[]) => kit.rivets(at, { radius: 0.0021, height: 0.0014, segments: 10 });

/** Die vier Ecken eines Deckels, `face` 1 vorn und -1 hinten */
function corners(kit: Kit, face: 1 | -1): BufferGeometry[] {
  const corner: V2[] = [[0, 0], [0.036, 0], [0.033, 0.006], [0.023, 0.009], [0.018, 0.018], [0.009, 0.023], [0.006, 0.033], [0, 0.036]];
  return [1, -1].flatMap((sx) => [1, -1].map((sz) => {
    const x = sx * (WIDE / 2 + 0.0004), z = sz * (LONG / 2 + 0.0004), y = face > 0 ? top(-0.0003) : 0.0003 - 0.0013;
    // Der Umriss liegt in [x, z], extrudiert wird nach oben. Dafür kippt die Ebene, z läuft gegen y.
    const outline = corner.map(([a, b]): V2 => [x - sx * a, -(z - sz * b)]), flat = kit.extrude(sx * sz > 0 ? outline : [...outline].reverse(), { depth: 0.0016, bevel: 0.0005, segments: 1, rim: 0 });
    return kit.place(flat, { rotate: [-90, 0, 0], at: [0, y, 0] });
  }));
}

/** Beschläge auf dem vorderen Deckel: Ecken mit Nägeln, eine Linie als Rahmen, der Ring um das Zeichen */
function brass(kit: Kit): BufferGeometry {
  const studs = [1, -1].flatMap((sx) => [1, -1].flatMap((sz) => ([[0.008, 0.008], [0.027, 0.0045], [0.0045, 0.027]] as const).map(([a, b]): V3 => [sx * (WIDE / 2 + 0.0004 - a), top(0.0012), sz * (LONG / 2 + 0.0004 - b)])));
  const frame = [0.017, 0.0205].map((inset, i) => { const x = WIDE / 2 - inset - 0.004, z = LONG / 2 - inset; return kit.tube(kit.roundCorners([[-x, -z], [x, -z], [x, z], [-x, z]], 0.012, { segments: 6 }).map(([a, b]): V3 => [a, top(0.0001), b]), i ? 0.0004 : 0.0008, { closed: true, radial: 6 }); });
  const ring = [0.0465, 0.0505].map((r, i) => kit.tube(kit.circle(r, 56).map(([a, b]): V3 => [a, top(0.0002), b]), i ? 0.0009 : 0.0014, { closed: true, radial: 7 }));
  return metal(kit, [...corners(kit, 1), ...frame, ...ring, nails(kit, studs)]);
}

/** Enden der Schließen, sie hängen an den Riemen */
const clasps = (kit: Kit) => metal(kit, [
  ...[-0.066, 0.066].map((z) => kit.place(kit.bevelBox(0.014, 0.0026, 0.019, { bevel: 0.0008, segments: 2, rim: 0 }), { at: [-WIDE / 2 + 0.024, top(0.0014), z] })),
  nails(kit, [-0.066, 0.066].map((z): V3 => [-WIDE / 2 + 0.024, top(0.0026), z])),
]);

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
    // Teile, die das Buchmenü einzeln bewegt (src/ui/book/body.ts). Alle haben denselben Ursprung wie das Buch, zusammen sind sie das
    // geschlossene Buch. Sie heißen nicht `part:`: Jedes `part:` rechnet seine Verdeckung für sich, die Fugen wären dann hell.
    const piece = (name: string, ...children: Object3D[]) => Object.assign(kit.group(...children), { name });
    // Ein fester Name für die Abnutzung, sonst hinge sie an der Zahl der Netze
    const leder = (g: BufferGeometry) => kit.mesh(turned(g), "leder"), messing = (g: BufferGeometry) => kit.mesh(kit.paintWear(turned(g), { amount: 0.8, seed: "rezeptbuch/1" }), "messing");
    return kit.group(kit.part("buch",
      piece("buch-deckel-vorn", leder(cover(kit, THICK - COVER / 2)), messing(brass(kit)), kit.mesh(turned(sign(kit)), "leuchten-kupfer", { castShadow: false })),
      piece("buch-deckel-hinten", leder(cover(kit, COVER / 2)), messing(metal(kit, corners(kit, -1)))),
      piece("buch-ruecken", leder(spine(kit))),
      piece("buch-riemen", leder(straps(kit)), messing(clasps(kit))),
      piece("buch-block", kit.mesh(kit.paintWear(turned(pages(kit)), { amount: 0.3, seed: "rezeptbuch/0" }), "papier"), kit.mesh(kit.paintWear(turned(ribbon), { amount: 0.2, seed: "rezeptbuch/2" }), "samt", { castShadow: false })),
    ));
  },
});

// Vitas erstes Alchemiebuch (K1-R08), einmal geformt: dunkler Ledereinband mit rund gelesenen Ecken, der Rücken mit Leinen überklebt. Auf dem Deckel ein
// Kolben im Kreis. Vorn, auf Seite drei, steckt der rote Buntstift. Schrift gibt es keine.
// Stehend: Deckel nach +Z, Rücken nach −X, Mitte der Standfläche im Ursprung.
import type { BufferGeometry, Object3D } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import { rng } from "../kit/paint.ts";
import type { Kit } from "../kit/types.ts";

export const SIZE = [0.2, 0.27, 0.06] as const;
const [WIDE, HIGH, THICK] = SIZE, BOARD = 0.005, FACE = THICK / 2 - 0.004, MID = HIGH / 2, LEFT = -WIDE / 2 + 0.006;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Umriss eines Deckels: am Rücken gerade, vorn so rund, wie viele Hände ihn gemacht haben */
const rounded = (inset: number, r: number): V2[] => { const x = WIDE / 2 - inset, y = MID - inset, sweep = (cx: number, cy: number, from: number, k: number) => Array.from({ length: 7 }, (_, i): V2 => { const a = ((from + i * 15) * Math.PI) / 180; return [cx + Math.cos(a) * r * k, MID + cy + Math.sin(a) * r * k]; }); return [[LEFT, inset], ...sweep(x - r * 0.9, -y + r * 0.9, -90, 0.9), ...sweep(x - r * 1.15, y - r * 1.15, 0, 1.15), [LEFT, HIGH - inset]]; };

function board(kit: Kit, side: 1 | -1): BufferGeometry {
  const flat = kit.place(kit.refine(kit.extrude(rounded(0, 0.026), { depth: BOARD, bevel: 0.0016, segments: 2, rim: 0 }), 0.017), { at: [0, 0, side > 0 ? FACE - BOARD : -FACE] });
  // Er schließt nicht mehr: Vorn klafft er, die obere Ecke hat ein Eselsohr aus Pappe
  const lifted = kit.deform(flat, (p) => { const open = Math.max(0, p.x / WIDE + 0.5), corner = Math.max(0, p.x / WIDE + p.y / HIGH - 1.12); p.z += side * 0.0055 * open ** 3 + (side > 0 ? 0.045 * corner ** 1.6 : 0); });
  const worn = kit.paintWear(kit.paint(lifted, { tone: 0.3, dirt: 0.1 }), { amount: 0.75, radius: 0.007, dirt: 0.3 });
  // Rund gelesen: Ecken sind hell gescheuert, wo der Daumen lag, ist es speckig
  return own(kit.paint(kit.paint(worn, { wear: 0.9, tone: 0.3, where: ([x, y]) => Math.max(0, 1 - Math.hypot(WIDE / 2 - x, Math.min(y, HIGH - y)) / 0.028) }), { dirt: 0.7, tone: -0.2, where: ([x, y]) => 0.6 * Math.max(0, 1 - Math.hypot((x - 0.06) / 0.035, (y - 0.075) / 0.05)) }));
}

/** Lagen mit runden Ecken. Vorn sind drei Blätter umgeknickt und stehen heraus */
function pages(kit: Kit): BufferGeometry {
  const random = rng("alchemiebuch/seiten"), many = 13, deep = (2 * (FACE - BOARD)) / many;
  const sheets = Array.from({ length: many }, (_, i) => { const inset = 0.005 + random() * 0.003; return kit.paint(kit.place(kit.extrude(rounded(inset, 0.022 + random() * 0.006), { depth: deep * 0.93, bevel: 0, rim: 0 }), { at: [0.0005 + random() * 0.002, 0, -FACE + BOARD + deep * i] }), { tone: 0.75 + random() * 0.25, dirt: 0.05 + random() * 0.2 }); });
  const ears = [0, 1, 2].map((i) => kit.paint(kit.place(kit.extrude([[0, 0], [0.021 - i * 0.004, 0.003], [0.004, 0.024 - i * 0.003]], { depth: 0.0008, bevel: 0, rim: 0 }), { at: [WIDE / 2 - 0.025, 0.006 + i * 0.002, FACE - BOARD - 0.004 - i * 0.006], rotate: [0, 12 + i * 5, 0] }), { tone: 0.95 }));
  return own(kit.merge(...sheets, ...ears));
}

/** Rücken und der Streifen Leinen darüber, mit ungleichen Stichen angenäht */
function spine(kit: Kit): { back: BufferGeometry; strip: BufferGeometry; thread: BufferGeometry } {
  const line = (out: number): V2[] => Array.from({ length: 11 }, (_, i) => { const a = (i / 5 - 1) * (Math.PI / 2); return [LEFT - (0.006 + out) * Math.cos(a), (FACE + out) * Math.sin(a)]; });
  const shell = (out: number, from: number, to: number, over: number) => kit.place(kit.extrude([[LEFT + over, FACE + out], ...line(out).reverse(), [LEFT + over, -FACE - out]].map(([x, z]): V2 => [x!, -z!]), { depth: to - from, bevel: 0.0005, segments: 1, rim: 0 }), { at: [0, from, 0], rotate: [-90, 0, 0] });
  const patch = kit.paint(kit.refine(shell(0.0016, 0.012, HIGH - 0.016, 0.034), 0.02), { tone: -0.5, dirt: 0.5 });
  const stitch = [1, -1].flatMap((side) => Array.from({ length: 13 }, (_, i) => { const y = 0.024 + i * 0.0182, x = LEFT + 0.0285 + 0.0016 * Math.sin(i * 5); return kit.tube([[x - 0.004, y - 0.0025, side * (FACE + 0.0016)], [x, y, side * (FACE + 0.0031)], [x + 0.0055, y + 0.003, side * (FACE + 0.0008)]], 0.0011, { radial: 5 }); }));
  return { back: kit.paint(shell(0, 0.001, HIGH - 0.001, 0.002), { tone: -0.3 }), strip: own(patch), thread: own(kit.paint(kit.merge(...stitch), { tone: -0.8 })) };
}

/** Deckelbild: Kolben im Kreis, darüber drei Blasen. Matt: Messing blitzte in der Sonne grünlich auf. Dick genug für das Fach im Inventar, dort ist das Buch 64 Bildpunkte hoch. */
function picture(kit: Kit, side: 1 | -1): BufferGeometry {
  const at = (x: number, y: number): V3 => [0.018 + x, 0.146 + y, side * (FACE + 0.0004 + 0.0055 * ((0.018 + x) / WIDE + 0.5) ** 3)], loop = (r: number, cx = 0, cy = 0, n = 36) => Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * 2 * Math.PI; return at(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
  const flask: V2[] = [[-0.0075, 0.031], [-0.0075, 0.012], [-0.021, -0.006], [-0.0235, -0.017], [-0.016, -0.027], [0, -0.0295], [0.016, -0.027], [0.0235, -0.017], [0.021, -0.006], [0.0075, 0.012], [0.0075, 0.031]];
  const bar = (points: V3[], r: number, closed = false) => kit.tube(points, r, { radial: 4, closed, bend: 0.004 });
  return own(kit.paint(kit.merge(bar(loop(0.062), 0.0042, true), bar(flask.map(([x, y]) => at(x * 1.15, y * 1.15)), 0.0036), bar([at(-0.014, 0.036), at(0.014, 0.036)], 0.0036), bar([at(-0.019, -0.0105), at(-0.006, -0.0085), at(0.007, -0.0125), at(0.0195, -0.0105)], 0.0015), ...([[-0.006, -0.02, 0.0028], [0.006, -0.0185, 0.0022], [0.001, 0.046, 0.0026]] as const).map(([x, y, r]) => bar(loop(r, x, y, 12), 0.0011, true))), { tone: 1 }));
}
/** Der Buntstift, stumpf und angekaut */
function pencil(kit: Kit): { paint: BufferGeometry; wood: BufferGeometry } {
  const turn = { at: [0.052, HIGH - 0.062, FACE - BOARD - 0.0052] as V3, rotate: [0, 0, -13] as V3 }, hex = { segments: 6, bevel: 0.0003 };
  return { paint: kit.place(kit.merge(kit.lathe([[0, 0], [0.0042, 0], [0.0042, 0.076], [0, 0.076]], hex), kit.lathe([[0, 0.0835], [0.0017, 0.0835], [0.001, 0.088], [0, 0.0885]], { segments: 8, bevel: 0 })), turn), wood: kit.place(kit.lathe([[0, 0.0758], [0.0041, 0.0758], [0.0016, 0.0838], [0, 0.0838]], { segments: 10, bevel: 0 }), turn) };
}

/** `turning`: Im Inventar dreht es sich, dann trägt auch der hintere Deckel das Bild. `gummi` ist hier glattes dunkles Leder, die Narben von `leder` sind für 20 cm zu grob. */
export function alchemiebuch(kit: Kit, turning = false): Object3D {
  const { back, strip, thread } = spine(kit), pen = pencil(kit), flat = { castShadow: false };
  return kit.group(
    kit.mesh(own(kit.merge(board(kit, 1), board(kit, -1), back)), "gummi"), kit.mesh(pages(kit), "stein"), kit.mesh(strip, "papier"),
    kit.mesh(thread, "stoff", flat), kit.mesh(turning ? own(kit.merge(picture(kit, 1), picture(kit, -1))) : picture(kit, 1), "papier", flat), kit.mesh(pen.paint, "lack-rot"), kit.mesh(own(kit.paint(pen.wood, { tone: 0.8 })), "papier", flat),
  );
}

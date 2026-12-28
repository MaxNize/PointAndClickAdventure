// Jahresende im Festsaal, alles aus eigener Hand: Tücher an Schnüren unter den Bindern, Kränze, Läufer mit Krügen auf den Tafeln (`part:fest`) und
// der Kuchen auf dem Posttisch (`part:kuchen`). Raumfest. Kein Netz wirft Schatten außer dem Kuchen.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { TIE } from "../festsaal-huelle/measures.ts";
import { BOARD } from "../festsaal-tische/plan.ts";
import { cake } from "./kuchen.ts";

const own = (g: BufferGeometry): BufferGeometry => Object.assign(g, { userData: { ...g.userData, painted: true } });
type Cloth = "papier" | "samt" | "stoff";
type Goods = Record<Cloth, BufferGeometry[]>;

/** Ein Tuch, über Eck auf die Schnur gelegt: vorn hängt ein Zipfel, unten rollt er sich etwas ein. Oberkante im Ursprung. */
function kerchief(kit: Kit, wide: number, long: number, tone: number, random: () => number): BufferGeometry {
  const tip = (random() - 0.5) * wide * 0.25, roll = random() * 2 + 1, g = kit.refine(kit.extrude([[-wide / 2, 0], [-wide / 2 + 0.01, -0.02], [tip - 0.006, -long], [tip + 0.006, -long], [wide / 2 - 0.01, -0.02], [wide / 2, 0]], { depth: 0.004, bevel: 0, rim: 0, center: true }), 0.13);
  return own(kit.paint(kit.paint(kit.deform(g, (p) => { const t = -p.y / long; p.z += 0.014 * Math.sin(p.x * 42 + roll) * (0.3 + t) + 0.03 * t * t * (roll - 1.6); }), { tone }), { tone: -0.35, where: ([, y]) => Math.max(0, 1 + y / 0.05) }));
}
const TONES: readonly [Cloth, number][] = [["papier", 0.75], ["samt", 0.45], ["stoff", 0.9], ["stoff", 0.5], ["papier", 0.95], ["samt", 0]];
/** Schnur mit Tüchern zwischen zwei Haken, sie hängt in der Mitte um `sag` durch */
function line(kit: Kit, into: Goods, a: V3, b: V3, sag: number, seed: number): void {
  const random = kit.rng(`tuecher-${seed}`), long = Math.hypot(b[0] - a[0], b[2] - a[2]), at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], turn = (-Math.atan2(b[2] - a[2], b[0] - a[0]) * 180) / Math.PI;
  into.papier.push(kit.paint(kit.tube(Array.from({ length: 13 }, (_, i) => at(i / 12)), 0.006, { radial: 4 }), { tone: 0 }));
  const count = Math.round(long / 0.3);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5 + (random() - 0.5) * 0.2) / count, [name, tone] = TONES[(i + seed) % TONES.length]!, lean = (Math.atan((((b[1] - a[1]) - sag * 4 * (1 - 2 * t)) / long)) * 180) / Math.PI;
    into[name].push(kit.place(kerchief(kit, 0.25 + random() * 0.04, 0.2 + random() * 0.07, tone + (random() - 0.5) * 0.15, random), { at: at(t), rotate: [0, turn + (random() - 0.5) * 14, lean * 0.7] }));
  }
}
/** Kranz aus Blättern und Beeren mit einer Schleife, Blick nach +Z */
function wreath(kit: Kit, at: V3, r: number, seed: number): { leaf: BufferGeometry[]; berry: BufferGeometry[]; bow: BufferGeometry[] } {
  const random = kit.rng(`kranz-${seed}`), set = (g: BufferGeometry) => kit.place(g, { at });
  const blade = kit.deform(kit.extrude([[0, 0], [0.018, 0.03], [0.014, 0.06], [0, 0.092], [-0.014, 0.06], [-0.018, 0.03]], { depth: 0.002, bevel: 0, rim: 0 }), (p) => { p.z += Math.abs(p.x) * 0.5 + p.y * p.y * 2; });
  const leaf = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2, q = r + (random() - 0.5) * 0.05; return set(kit.place(own(kit.paint(blade.clone(), { tone: -0.4 + random() * 1.1 })), { at: [Math.cos(a) * q, Math.sin(a) * q, 0.02 + random() * 0.03], rotate: [random() * 30 - 5, random() * 40 - 20, (a * 180) / Math.PI + (i % 3 - 1) * 38] })); });
  const berry = Array.from({ length: 11 }, () => { const a = random() * Math.PI * 2; return set(kit.place(kit.lathe([[0, 0], [0.011, 0.006], [0.008, 0.017], [0, 0.02]], { segments: 7, bevel: 0 }), { at: [Math.cos(a) * r, Math.sin(a) * r, 0.05], up: [0, 0, 1] })); });
  const bow = [-1, 1].flatMap((s) => [kit.tube([[0, -r, 0.06], [s * 0.07, -r + 0.045, 0.075], [s * 0.105, -r + 0.005, 0.07], [0, -r - 0.004, 0.06]], 0.013, { radial: 6, bend: 0.04 }), kit.tube([[0, -r, 0.06], [s * 0.035, -r - 0.09, 0.07], [s * 0.06, -r - 0.18, 0.05]], 0.012, { radial: 6, bend: 0.04 })]).map((g) => set(own(kit.paint(g, { tone: 0.55 }))));
  return { leaf, berry, bow };
}
/** Läufer quer über die Tafel, an beiden Seiten hängt er herab */
function runner(kit: Kit, x: number, z: number, seed: number): BufferGeometry {
  const half = BOARD.w / 2 + 0.008, drop = 0.2, flat = kit.refine(kit.bevelBox(2 * (half + drop), 0.003, 0.36, { bevel: 0 }), 0.06);
  const g = kit.deform(flat, (p) => { const over = Math.abs(p.x) - half, s = Math.sign(p.x); if (over > 0) { p.y -= over; p.x = s * (half + 0.004 + 0.014 * Math.max(0, Math.sin(p.z * 38 + seed)) * (over / drop)); } else p.y += 0.0015 * kit.noise(p.x * 9, p.z * 9, seed); });
  return own(kit.place(kit.paint(kit.paint(g, { tone: 0.1 }), { tone: 0.9, where: ([, , pz]) => (Math.abs(Math.abs(pz) - 0.14) < 0.02 ? 1 : 0) }), { at: [x, BOARD.top + 0.0025, z] }));
}
function jug(kit: Kit, at: V3, turn: number): BufferGeometry {
  const body = kit.lathe([[0, 0], [0.052, 0], [0.06, 0.01], [0.078, 0.07], [0.074, 0.12], [0.05, 0.175], [0.05, 0.205], [0.06, 0.225], [0.054, 0.224], [0.045, 0.2], [0.045, 0.17], [0, 0.15]], { segments: 20, bevel: 0 }), ear = kit.tube([[0.05, 0.2, 0], [0.1, 0.205, 0], [0.112, 0.15, 0], [0.076, 0.085, 0]], 0.007, { radial: 6, bend: 0.03 });
  return kit.place(own(kit.paint(kit.merge(body, ear), { tone: -0.1, dirt: 0.2 })), { at, rotate: [0, turn, 0] });
}

function hall(kit: Kit) {
  const cloth: Goods = { papier: [], samt: [], stoff: [] }, y = TIE.y - TIE.h / 2 + 0.05, low = y - 0.55;
  for (const [i, z] of [2.6, 5.1].entries()) { const hooks = [0.35, 3.1, 5.4, 8, 10.6, 12.9, 15.65], front = z + TIE.d / 2 + 0.02; for (let k = 0; k + 1 < hooks.length; k++) line(kit, cloth, [hooks[k]!, k ? y : low, front], [hooks[k + 1]!, k + 2 < hooks.length ? y : low, front], k === 2 || k === 3 ? 0.14 : 0.32, i * 7 + k); }
  // Eine Schnur tiefer rechts über der Tür: Dort ist die Wand sonst leer
  line(kit, cloth, [12.42, 3.55, 0.32], [15.85, 3.9, 0.4], 0.42, 20); line(kit, cloth, [0.15, 3.9, 0.4], [3.58, 3.55, 0.32], 0.42, 24);
  const rings = [wreath(kit, [3.7, 2.35, 0.3], 0.19, 1), wreath(kit, [12.3, 2.35, 0.3], 0.19, 2)];
  cloth.stoff.push(...rings.flatMap((w) => w.leaf)); cloth.samt.push(...rings.flatMap((w) => w.bow));
  cloth.samt.push(...BOARD.x.flatMap((x, i) => [runner(kit, x, 5.7, i), runner(kit, x, 4.5, i + 3)]));
  const jugs = BOARD.x.flatMap((x, i) => [jug(kit, [x - 0.02, BOARD.top + 0.004, 5.71], 30 + i * 100), jug(kit, [x + 0.03, BOARD.top + 0.004, 4.47], 200 - i * 60)]);
  return { cloth, jugs, berries: rings.flatMap((w) => w.berry) };
}

export default defineAsset({
  id: "festsaal-fest",
  budget: { triangles: 45000, size: [15.7, 5.07, 5.58], tolerance: 0.3 },
  build(kit) {
    // Tücher und Schnüre berühren sich überall, gerechnete Verdeckung macht daraus nur Flecken
    kit.ambient(false);
    const { cloth, jugs, berries } = hall(kit), flat = { castShadow: false };
    return kit.group(
      kit.part("fest", ...(["papier", "samt", "stoff"] as const).map((m) => kit.mesh(own(kit.merge(cloth[m])), m, flat)), kit.mesh(own(kit.merge(jugs)), "eisen-matt", flat), kit.mesh(kit.merge(berries), "lack-rot", flat)),
      kit.part("kuchen", ...cake(kit, [8, 0.82, 2.35])),
    );
  },
});

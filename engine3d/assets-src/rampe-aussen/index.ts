// Außenseite des Ausgangs: Erdrampe zwischen zwei Pfeilern, darüber die dunkle Fassade (facade.ts) mit genau einem hellen Fenster. Nur aus
// dem Blick von draußen zurück zu sehen. Groß wirkt sie über kleine Steine, tiefe Fenster und Pfeiler, die oben aus dem Bild laufen.
// Dieselben Meter wie im Raum, draußen ist z negativ.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { grid, heaped, inRut } from "../rampe-huelle/ground.ts";
import { PASSAGE, PIERS, RAMP, ROOM, RUTS } from "../rampe-huelle/plan.ts";
import { prism } from "../rampe-huelle/stones.ts";
import { block, courses, own } from "../rampe-huelle/walls.ts";
import { facade } from "./facade.ts";

const FACE = -ROOM.wall - 0.12;
/** Von der Ansicht einer Wand nach draußen gedreht: Dort zählt x von rechts nach links. */
const out = (kit: Kit, z: number) => (g: BufferGeometry) => own(kit.place(g, { at: [0, 0, z], rotate: [0, 180, 0] }));

/** Höhe des Geländes: der Weg zum Tor hinunter, zu beiden Seiten bleibt es oben. Ganz vorn läuft er unter der Kamera weiter. */
function level(kit: Kit, x: number, z: number): number {
  const { left, right, deep } = PIERS, t = Math.min(1, Math.max(0, (-z - 0.35) / (RAMP.far - 0.35))), up = RAMP.rise * (0.5 - 0.5 * Math.cos(Math.PI * t));
  const side = Math.max(0, left[1] - 0.35 - x, x - right[0] - 0.35), bank = -z > deep ? Math.min(1, side / 1.6) : 1, inside = x > left[1] - 0.3 && x < right[0] + 0.3;
  // Im rechten Pfeiler taucht das Gelände unter den Seitengang.
  if (x > PASSAGE.from - 0.1 && x < PASSAGE.to + 0.4 && -z < PASSAGE.deep + 0.45) return -0.4;
  // Am Tor schließt es glatt und ein wenig tiefer an den Boden innen an.
  const calm = Math.min(1, Math.max(0, -z - 0.35) / 1.4), rough = 0.07 * (kit.noise(x * 0.8, z * 0.8, 2) - 0.5) + 0.05 * (kit.noise(x * 2.7, z * 2.7, 4) - 0.5) * Math.min(1, side + 0.35);
  return (inside ? up : up + (RAMP.rise + 0.05 - up) * bank) + rough * calm - 0.03 * (1 - calm) - 0.05 * inRut(x, 0) + 0.03 * heaped(x, 0) * kit.noise(x * 4, z * 4, 6);
}
const END = -19, SHARP = -9;
/** Derselbe Lehm wie innen */
function ground(kit: Kit): BufferGeometry {
  // In der Mitte und vor der Kamera liegen die Maschen dichter, dahinter genügen wenige Reihen.
  const g = grid(100, 54, (u, v) => { const s = 2 * u - 1, x = 5 + 13 * (0.25 * s + 0.75 * s ** 3), k = v * 54, z = k < 8 ? END + ((SHARP - END) * k) / 8 : SHARP + ((-ROOM.wall - SHARP) * (k - 8)) / 46; return [x, level(kit, x, z), z]; });
  kit.paint(g, { tone: 0.6, dirt: 0.6 });
  kit.paint(g, { tone: -0.5, dirt: 0.2, where: ([x, , z]) => 0.9 * kit.noise(x * 0.7, z * 0.7, 5) ** 1.3 });
  return own(kit.paint(g, { tone: -1, where: ([x]) => Math.min(1, inRut(x, 0) * 1.4) }));
}
/** Stehendes Wasser in den Spuren, vorn im Bild */
const puddles = (kit: Kit): BufferGeometry => kit.merge(...[-1, 1].flatMap((side) => [[-8.8, -7.1], [-6.7 + 0.3 * side, -5.2]].map(([a, b]) => grid(4, 12, (u, v) => { const z = a! + (b! - a!) * v, half = RUTS.wide * 0.6 * Math.sqrt(Math.max(0, Math.sin(Math.PI * v))); return [RUTS.gate + (side * RUTS.gauge) / 2 + half * (2 * u - 1), RAMP.rise - 0.028, z]; }))));
/** Lose Steine: am Fuß der Mauer herabgefallen, dazu ein paar am Wegrand */
function rubble(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("schutt"), stone = (x: number, z: number, r: number) => own(kit.paint(kit.place(kit.lathe([[0, -r * 0.7], [r * 0.95, -r * 0.3], [r * 0.8, r * 0.35], [0, r * 0.6]], { segments: 5, bevel: 0 }), { at: [x, level(kit, x, z) + r * 0.2, z], rotate: [40 * (roll() - 0.5), 360 * roll(), 40 * (roll() - 0.5)], scale: [1, 1, 0.7 + 0.5 * roll()] }), { tone: -0.85 + 0.4 * roll(), dirt: 0.3 }));
  const clear = (x: number) => x < PIERS.left[0] - 0.2 || x > PIERS.right[1] + 0.2;
  const foot = Array.from({ length: 60 }, () => [-6 + 22 * roll(), FACE - 0.35 - 0.9 * roll() ** 2, 0.05 + 0.13 * roll() ** 3] as const).filter(([x]) => clear(x));
  const path = Array.from({ length: 26 }, () => [4.85 + (roll() < 0.5 ? -1 : 1) * (0.95 + 3.5 * roll()), -4 - 4.8 * roll(), 0.025 + 0.05 * roll() ** 2] as const);
  return [...foot, ...path].map((at) => stone(...at));
}
/** Zwei Prellsteine am Fuß der Torpfeiler, damit kein Rad die Ecke trifft */
const guards = (kit: Kit): BufferGeometry[] => [PIERS.left[1] + 0.02, PIERS.right[0] - 0.02].map((x) => own(kit.paint(kit.place(kit.lathe([[0, -0.3], [0.2, -0.3], [0.19, 0.25], [0.15, 0.6], [0.08, 0.72], [0, 0.74]], { segments: 10, bevel: 0 }), { at: [x, level(kit, 4.85, FACE - PIERS.deep), FACE - PIERS.deep - 0.02], rotate: [0, 20 * x, 3] }), { tone: -0.5, dirt: 0.3 })));

/** Zwei schwere Pfeiler fassen das Tor ein. Im rechten liegt der Seitengang, sein Kern beginnt erst dahinter. */
function piers(kit: Kit): BufferGeometry[] {
  const { deep, high, left, right } = PIERS;
  return [left, right].flatMap(([a, b], i) => {
    const wide = b - a, free = i === 0 ? 0 : PASSAGE.deep - 0.2, cheek = i === 0 ? { at: [b, 0, FACE] as V3, rotate: [0, 90, 0] as V3 } : { at: [a, 0, FACE - deep] as V3, rotate: [0, -90, 0] as V3 };
    return [
      block(kit, [wide - 0.1, high + 0.4, deep - 0.05 - free], [(a + b) / 2, high / 2 - 0.2, FACE - (deep + free) / 2 + 0.02], -1, 0),
      ...courses(kit, { from: -b, to: -a, high, seed: `pfeiler-${i}`, course: 0.41, stone: 0.8 }).map(out(kit, FACE - deep)),
      ...courses(kit, { from: 0, to: deep, high, seed: `backe-${i}`, course: 0.41, stone: 0.8 }).map((g) => own(kit.place(g, cheek))),
      block(kit, [wide + 0.24, 0.2, deep + 0.2], [(a + b) / 2, high + 0.1, FACE - deep / 2], -0.6),
      // Schräge Abdeckung, damit Regen nach vorn abläuft
      out(kit, FACE)(prism(kit, [[0, high + 0.2], [deep + 0.02, high + 0.2], [deep + 0.02, high + 0.26], [0, high + 0.62]], -b - 0.05, -a + 0.05, -0.55)),
    ];
  });
}

export default defineAsset({
  id: "rampe-aussen",
  budget: { triangles: 50000, size: [26, 13, 18.7], tolerance: 0.6 },
  build(kit) {
    kit.ambient({ distance: 0.6, growth: 0.05, detail: 0.4, ground: false, wall: false });
    const front = facade(kit), turn = (list: BufferGeometry[]) => list.map(out(kit, FACE)), calm = { castShadow: false };
    return kit.group(
      kit.mesh(kit.merge([...turn(front.stone), ...piers(kit), ...guards(kit), ...rubble(kit)]), "putz"),
      kit.mesh(ground(kit), "tafel", calm),
      kit.mesh(kit.merge(turn([...front.dark, ...front.bars])), "holz-dunkel", calm),
      kit.part("pfuetzen", kit.mesh(puddles(kit), "glas-rauch", calm)),
      kit.part("fensterlicht", kit.mesh(kit.merge(turn(front.lit)), "leuchten-flamme", calm)),
    );
  },
});

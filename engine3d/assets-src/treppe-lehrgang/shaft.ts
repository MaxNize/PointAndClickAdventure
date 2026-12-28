// Der Schacht: ein flaches Relief von 1,5 cm, das nur aussieht wie eine Treppe in die Tiefe. Gebaut wird eine echte Treppe unter dem
// Boden, danach rückt jeder Punkt auf dem Blick eines Auges vor der Treppe in die Öffnung. Verdeckung und Fluchten stimmen dadurch.
// Gemalt ist es mit `bild`: Auf einem Loch läge kein Sonnenfleck, und so bleibt es auch dunkel, wenn die Sonne darüberfällt.
import type { BufferGeometry } from "three";
import { visible } from "../kit/hidden.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { RUN } from "../treppe/stairs.ts";
import { FRAME, HOLE } from "./measures.ts";

/** Schein von unten, 0 schaltet ihn ganz ab */
export const GLOW = 1;
/**
 * Das Auge steht vor der Mitte, so weit weg wie die Standardkamera, aber höher als sie: Aus 1,9 m sähe man nur die obersten 12 cm der
 * Wand und keine einzige Stufe.
 */
const EYE = { y: 6.6, z: 9.3 } as const;
/** Höhe des Reliefs über dem Boden: am Rand der Öffnung und ganz unten */
const HIGH = FRAME.top - 0.004, LOW = 0.005, DEEP = 0.8, STEPS = 4;
/** Flachere Stufen als im Lehrgang (0,2): So liegen drei Kanten in dem schmalen Streifen, den man sieht */
const RISE = 0.13;

/** So weit reicht das Relief unter den Rahmen. Was darüber hinausragte, läge neben der Treppe auf den Platten. */
const UNDER = 0.04, X = HOLE.right + UNDER, Z = [HOLE.back - UNDER, HOLE.front + UNDER] as const;
/** Ändert die Ecken an Ort und Stelle: `kit.deform` verlöre die Farbe, und Normalen braucht `bild` nicht. */
function move(g: BufferGeometry, to: (p: V3) => V3): BufferGeometry {
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) position.setXYZ(i, ...to([position.getX(i), position.getY(i), position.getZ(i)]));
  return g;
}
function flatten(g: BufferGeometry): BufferGeometry {
  const pressed = move(g, ([x, y, z]) => {
    const high = HIGH - (HIGH - LOW) * Math.min(1, Math.max(0, -y) / DEEP), s = (EYE.y - high) / (EYE.y - y);
    return [x * s, high, EYE.z + (z - EYE.z) * s];
  });
  const seen = visible(pressed, ([x, , z], n) => n[1] > 0.01 && Math.abs(x) < X && z > Z[0] && z < Z[1]);
  return move(seen, ([x, y, z]) => [Math.min(X, Math.max(-X, x)), y, Math.min(Z[1], Math.max(Z[0], z))]);
}
/** Die Farben sind kühl und dunkler, als der Stein daneben ist: `bild` leuchtet am Abend so hell wie am Tag. */
const COLD = { wall: "#392f49", tread: "#3f3653", edge: "#6d6283", riser: "#221b28", end: "#332b3a", deep: "#060409", warm: "#c8692c" } as const;
/** Farbe nach der Tiefe: oben das Licht des Gangs, darunter Dunkel, links der warme Schein von unten */
function painted(kit: Kit, g: BufferGeometry, light: string, tone: number): BufferGeometry {
  kit.paintColor(g, COLD.deep, { occlusion: 0 });
  kit.paintColor(g, light, { occlusion: 0, where: ([, y, z]) => tone * Math.exp(y / 0.17) * (0.75 + 0.25 * kit.noise(y * 30, z * 20, tone * 9)) });
  return kit.paintColor(g, COLD.warm, { occlusion: 0, where: ([x, y]) => GLOW * 0.7 * tone * Math.exp(-(((x + 0.6) / 0.55) ** 2) - ((y + 0.46) / 0.2) ** 2) });
}
const block = (kit: Kit, a: V3, b: V3, fine = 0.04): BufferGeometry =>
  kit.refine(kit.place(kit.bevelBox(b[0] - a[0], b[1] - a[1], b[2] - a[2], { bevel: 0 }), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] }), fine);

/** Trittplatte, vorn an der Kante heller, wo alle hintreten. `i` = 1 ist die erste unter dem Boden. */
function tread(kit: Kit, i: number): BufferGeometry[] {
  const { go } = RUN, right = HOLE.right - (i - 1) * go, left = right - go, y = -i * RISE, z: [number, number] = [HOLE.back, HOLE.front + 0.1];
  const plate = painted(kit, block(kit, [left - 0.03, y - 0.05, z[0]], [right, y, z[1]], 0.03), COLD.tread, 1);
  kit.paintColor(plate, COLD.edge, { occlusion: 0, where: ([x, v]) => 0.75 * Math.exp((v + RISE) / 0.2) * Math.exp(-(((x - left + 0.02) / 0.028) ** 2)) });
  return [plate, painted(kit, block(kit, [left, y - RISE, z[0]], [right, y - 0.05, z[1]]), COLD.riser, 0.7)];
}
/** Hintere Wand aus Quadern, darauf die Wange, die mit den Stufen hinabläuft */
function wall(kit: Kit): BufferGeometry[] {
  const random = kit.rng("treppenkopf-wand"), out: BufferGeometry[] = [], high = 0.15, face = HOLE.back;
  for (let row = 0; row < 5; row++) for (let x = HOLE.left - 0.1 - random() * 0.2; x < HOLE.right;) {
    const w = 0.26 + random() * 0.2;
    out.push(painted(kit, block(kit, [x, -(row + 1) * high + 0.008, face - 0.06], [x + w - 0.008, -row * high, face]), COLD.wall, 0.62 + random() * 0.38));
    x += w;
  }
  return out;
}
export function shaft(kit: Kit): BufferGeometry {
  const { left, right, back, front } = HOLE, steps = Array.from({ length: STEPS }, (_, i) => tread(kit, i + 1)).flat();
  const closed = [block(kit, [left - 0.1, -0.79, back - 0.07], [right + 0.1, 0, back - 0.061], 0.2), block(kit, [left - 0.1, -0.8, back - 0.07], [right, -0.79, front], 0.2)].map((g) => kit.paintColor(g, COLD.deep, { occlusion: 0 }));
  const end = painted(kit, block(kit, [left - 0.06, -0.79, back], [left, 0, front]), COLD.end, 0.8);
  return flatten(kit.merge([...wall(kit), ...steps, end, ...closed]));
}

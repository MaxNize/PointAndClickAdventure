// Der Gang hinter der offenen Zimmertür, vom Zimmer aus gesehen: Wände mit Getäfel, Dielen, eine Reihe Kerzen. Nur gemalt, mit Licht
// je Netzecke und einem einzigen Netz: Den echten Korridor dafür zu laden, kostete einen zweiten Raum im Speicher.
// Meter ab der Türmitte, −Z führt vom Zimmer weg. Die Kerzen rechts stehen, wo sie im Korridor stehen.
import { BufferAttribute, BufferGeometry, Color, MathUtils } from "three/webgpu";

type V3 = readonly [number, number, number];
const LEFT = -2.1, RIGHT = 0.9, NEAR = -0.05, FAR = -9, TOP = 3.4, DADO = 1.02, SKIN = 0.55;
const CANDLES: readonly V3[] = [...[-1.5, -3.6, -5.7, -7.8].map((z): V3 => [LEFT + 0.16, 1.78, z]), ...[-3.13, -5.1, -7.07].map((z): V3 => [RIGHT - 0.3, 2.08, z])];
const FLAME = new Color("#ffb45a"), PLASTER = new Color("#6c4668"), WOOD = new Color("#3c2018"), FLOOR = new Color("#6a4634"), NIGHT = new Color("#4c3078");

/** Wie im Korridor des Prologs: Die Kerzen sind kleine Inseln, dazwischen ist es violett. */
const CANDLE = 0.6, DUSK = 0.75;

/** Licht der Kerzen an einem Punkt, dazu das Violett des Gangs, damit nichts ins Schwarze fällt. `n` zeigt in den Gang. */
export function litAt(p: V3, n: V3, tone: Color): Color {
  let sum = 0;
  for (const c of CANDLES) {
    const d = [c[0] - p[0], c[1] - p[1], c[2] - p[2]] as const, far = Math.hypot(...d);
    sum += (0.25 + 0.75 * Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / (far + 1e-6))) / (0.25 + far * far);
  }
  return new Color(tone.r * (FLAME.r * sum * CANDLE + NIGHT.r * DUSK), tone.g * (FLAME.g * sum * CANDLE + NIGHT.g * DUSK), tone.b * (FLAME.b * sum * CANDLE + NIGHT.b * DUSK));
}

/** Eine Fläche zwischen vier Ecken, fein genug geteilt für die Lichthöfe */
type Sheet = { at: (u: number, v: number) => V3; normal: V3; parts: readonly [number, number]; tone: (p: V3) => Color };
const span = MathUtils.lerp, dusk = (k: number, c: Color) => c.clone().multiplyScalar(k);
const plank = (x: number) => 0.84 + 0.3 * Math.abs(Math.sin(Math.round(x * 6) * 12.9));
/** Getäfel mit Feldern, einer hellen Leiste darüber und Putz bis zur Decke */
const side = (p: V3) => {
  if (p[1] > DADO) return dusk(1.15, PLASTER);
  if (p[1] > DADO - 0.07) return dusk(2.1, WOOD);
  const field = Math.abs(((p[2] / 0.62) % 1) + 0.5) * 2;
  return dusk(field > 0.78 || p[1] < 0.16 || p[1] > DADO - 0.2 ? 1.35 : 0.8, WOOD);
};
const SHEETS: readonly Sheet[] = [
  { at: (u, v) => [LEFT, v * TOP, span(NEAR, FAR, u)], normal: [1, 0, 0], parts: [110, 44], tone: side },
  { at: (u, v) => [RIGHT, v * TOP, span(NEAR, FAR, u)], normal: [-1, 0, 0], parts: [110, 44], tone: side },
  { at: (u, v) => [span(LEFT, RIGHT, u), v * TOP, FAR], normal: [0, 0, 1], parts: [12, 12], tone: () => PLASTER },
  { at: (u, v) => [span(LEFT, RIGHT, u), 0.004, span(NEAR, FAR, v)], normal: [0, 1, 0], parts: [36, 60], tone: (p) => dusk(plank(p[0]), FLOOR) },
  { at: (u, v) => [span(LEFT, RIGHT, u), TOP, span(NEAR, FAR, v)], normal: [0, -1, 0], parts: [8, 30], tone: () => WOOD },
  // Die Laibung zwischen Türrahmen und Gang, sonst sähe man seitlich in die Mauer.
  ...[-1, 1].map((s): Sheet => ({ at: (u, v) => [s * SKIN, v * 2.4, span(0.02, -0.3, u)], normal: [-s, 0, 0], parts: [2, 8], tone: () => dusk(0.7, WOOD) })),
];

function geometry(position: number[], color: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
  g.computeVertexNormals();
  return g;
}

/** Wände, Boden und Decke. Jede Masche hat eine Farbe für das Holz und an jeder Ecke ihr eigenes Licht. */
export function hallway(): BufferGeometry {
  const position: number[] = [], color: number[] = [];
  for (const { at, normal, parts: [a, b], tone } of SHEETS) for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
    const wood = tone(at((i + 0.5) / a, (j + 0.5) / b));
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { const p = at((i + u) / a, (j + v) / b); position.push(...p); color.push(...litAt(p, normal, wood).toArray()); }
  }
  return geometry(position, color);
}

/** Flammen mit weichem Hof, additiv: je zwei Scheiben, die zur Tür zeigen */
export function flames(): BufferGeometry {
  const position: number[] = [], color: number[] = [], STEPS = 20;
  const disc = ([x, y, z]: V3, wide: number, high: number, glow: number) => {
    for (let i = 0; i < STEPS; i++) {
      position.push(x, y, z);
      color.push(FLAME.r * glow, FLAME.g * glow, FLAME.b * glow, 0, 0, 0, 0, 0, 0);
      for (const k of [i, i + 1]) { const a = (k / STEPS) * Math.PI * 2; position.push(x + Math.cos(a) * wide, y + Math.sin(a) * high, z); }
    }
  };
  for (const c of CANDLES) { disc(c, 0.34, 0.4, 0.3); disc(c, 0.028, 0.075, 7); }
  return geometry(position, color);
}

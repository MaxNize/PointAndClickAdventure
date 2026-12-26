// Der Stein aus der Nähe: dieselben großen Risse wie auf dem Vorplatz (src/hauptspiel/forecourt/incendium.ts), hier als Spalten im Netz.
// Ihr Fuß ist mannshoch breit. Die Glut steht tief darin und beleuchtet nur ihre Wände. Sie ruht: nichts pulsiert.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { mix, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, MID, smooth, STONE } from "./plan.ts";

type P = readonly [x: number, y: number];
/** Linie ab der Mitte des Raums (m), halbe Breite unten und oben */
type Crack = { line: P[]; low: number; high: number };
const CRACKS: readonly Crack[] = [
  { line: [[-7.5, -5], [-9, 1], [-6, 8], [-13, 18], [-3.5, 30], [-14, 38], [-10, 50]], low: 1.15, high: 0.8 },
  { line: [[13, 5], [19, 12], [22, 18], [14, 28], [25, 36], [19, 47]], low: 0.42, high: 0.75 },
  { line: [[-31, -4], [-35, 6], [-28, 15], [-38, 25]], low: 0.55, high: 0.3 },
  { line: [[-7.2, 5], [-1, 3.5], [3.5, 5.5], [6, 4]], low: 0.3, high: 0.08 },
  { line: [[-9.5, 13], [-17, 12], [-20, 16]], low: 0.26, high: 0.08 },
  { line: [[-6, 26], [2, 23], [5, 17], [9, 16]], low: 0.32, high: 0.08 },
  { line: [[21, 16], [28, 12], [27, 5]], low: 0.24, high: 0.1 },
];
const HOT = rgb(0xff8a3a), COAL = rgb(0xa8341c), ROCK = rgb(0x3a262d), LIT = rgb(0x6d4a50), DARK = rgb(0x120b11);
/** Schichten liegen schräg, wie der Stein einst aufschlug */
const LAYER = new Vector3(0.34, 0.93, 0.12).normalize();

/** Teilt jede Strecke mehrmals und schiebt die Mitte zur Seite: So bricht Stein. */
function shatter(line: readonly P[], roll: () => number, times: number): P[] {
  let points = [...line];
  for (let n = 0; n < times; n++) points = points.flatMap((b, i) => { const a = points[i - 1]; if (!a) return [b]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]], off = (roll() - 0.5) * 0.72; return [[(a[0] + b[0]) / 2 - dy * off, (a[1] + b[1]) / 2 + dx * off] as const, b]; });
  return points;
}

export function stone(kit: Kit): { rock: BufferGeometry; glow: BufferGeometry[] } {
  const roll = kit.rng("incendium-nah"), [hx, hy, hz] = STONE.half, [, cy, cz] = STONE.at;
  const lines = CRACKS.map(({ line, low, high }) => { const points = shatter(line, roll, 4), last = points.length - 1; return points.map(([x, y], i) => ({ x, y, w: (low + (high - low) * (i / last)) * (0.4 + 0.95 * roll()) * Math.min(1, (last - i) / 3 + 0.12) })); });
  /** Abstand zur nächsten Spalte in halben Breiten, 0 in der Mitte */
  const near = (x: number, y: number): number => {
    let best = 9;
    for (const points of lines) for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)), d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t) / Math.max(0.12, a.w + (b.w - a.w) * t);
      if (d < best) best = d;
    }
    return best;
  };
  // Große Bruchebenen: Jede schneidet die Wölbung flach ab, ihre Kanten sind die Grate des Steins.
  const planes = Array.from({ length: 170 }, () => ({ x: (roll() - 0.5) * 84, y: roll() * 58 - 6, sx: (roll() - 0.5) * 1.1, sy: (roll() - 0.42) * 0.95, d: 0.6 + 3.4 * roll() }));
  /** Vorderkante des Steins an der Stelle (x ab der Mitte, y über dem Boden) */
  const depth = (x: number, y: number): number => {
    const round = 1 - (x / hx) ** 2 - ((y - cy) / hy) ** 2, front = cz + hz * Math.sqrt(Math.max(0.0004, round));
    let cut = 0;
    for (const p of planes) { const [dx, dy] = [x - p.x, y - p.y], r = Math.hypot(dx, dy); if (r < 17) cut = Math.max(cut, p.d + p.sx * dx + p.sy * dy - (r / 17) ** 4 * 9); }
    const band = (x * LAYER.x + y * LAYER.y) * 0.34 + kit.noise(x * 0.09, y * 0.09, 3) * 5, step = band - Math.floor(band);
    return front - cut + 0.55 * smooth(0, 0.8, step) - 0.55 * smooth(0.86, 1, step) + (kit.noise(x * 0.55, y * 0.55, 5) - 0.5) * 0.7 + (kit.noise(x * 1.9, y * 1.9, 8) - 0.5) * 0.22;
  };
  const carved = (x: number, y: number, n: number) => depth(x, y) - 2.6 * (1 - smooth(0.55, 1.12, n));
  // Maschen von 0,28 m im Blickfeld, nach außen gröber
  const steps = (from: number, to: number, fine: readonly [number, number]) => { const out = [from]; while (out.at(-1)! < to) { const at = out.at(-1)!, away = Math.max(0, fine[0] - at, at - fine[1]); out.push(at + 0.28 + away * 0.09); } return out; };
  const xs = steps(-56, 56, [-20, 24]), ys = steps(-6.5, 60, [-1, 26]), spots: number[] = [], colors: number[] = [], index: number[] = [], n = new Vector3(), e = 0.2;
  for (const y of ys) for (const x of xs) {
    const c = near(x, y), z = carved(x, y, c);
    n.set(-(depth(x + e, y) - depth(x - e, y)) / (2 * e), -(depth(x, y + e) - depth(x, y - e)) / (2 * e), 1).normalize();
    // Letztes Licht von oben und links, Schein der Mulde von unten, nach oben verliert sich der Stein im Dunst des Abends.
    const sky = clamp(n.y * 1.15 - n.x * 0.75 + 0.08), low = clamp(0.35 - n.y * 0.9) * Math.exp(-Math.max(0, y + 2) / 9), layer = 0.7 + 0.3 * kit.noise(x * 0.8, y * 1.1, 2) + 0.3 * kit.noise(x * 3.1, y * 3.1, 6);
    let tone = mix(mix(DARK, ROCK, 0.5 * layer + 0.12), LIT, sky * 0.8);
    tone = mix(tone, COAL, low * 0.55);
    tone = mix(tone, COAL, 0.34 * Math.exp(-Math.max(0, c - 1.1) * 1.5) * smooth(1, 1.12, c));
    tone = mix(tone, mix(HOT, COAL, smooth(0.2, 0.7, c)), smooth(1.08, 0.8, c));
    spots.push(MID + x, y, z); colors.push(...tone.map(Math.round), 0);
  }
  const w = xs.length;
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, out = (k: number) => (((spots[k * 3] - MID) / hx) ** 2 + ((spots[k * 3 + 1] - cy) / hy) ** 2) > 0.985;
    if (out(a) && out(a + 1) && out(a + w) && out(a + w + 1)) continue;
    index.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
  }
  const rock = new BufferGeometry(), count = spots.length / 3;
  rock.setAttribute("position", new BufferAttribute(Float32Array.from(spots), 3));
  rock.setAttribute("normal", new BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  rock.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: count * 2 }, (_, i) => spots[Math.floor(i / 2) * 3 + (i % 2)]), 2));
  rock.setAttribute("color", new BufferAttribute(Uint8Array.from(colors), 4, true));
  rock.setIndex(index);
  rock.userData.painted = true;
  // Die Glut selbst: schmale Bänder tief in den Spalten, damit nur sie überstrahlt
  const glow = lines.map((points) => {
    const p: number[] = [], id: number[] = [];
    points.forEach(({ x, y, w: wide }, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.y - a.y), [nx, ny] = [(b.y - a.y) / len, -(b.x - a.x) / len], half = wide * 0.26;
      for (const s of [-1, 1]) { const [px, py] = [x + nx * half * s, y + ny * half * s]; p.push(MID + px, py, carved(px, py, 0) + 0.2); }
      if (i) { const k = i * 2; id.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
    });
    const g = new BufferGeometry(), many = p.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(p), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(many * 2), 2));
    // Beide Seiten, denn je nach Lauf der Linie zeigt das Band nach hinten.
    g.setIndex([...id, ...id.toReversed()]);
    g.setAttribute("normal", new BufferAttribute(Float32Array.from({ length: many * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    return g;
  });
  return { rock, glow };
}
export type { Tone };

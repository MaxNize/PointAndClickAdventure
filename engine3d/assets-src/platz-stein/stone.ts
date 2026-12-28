// Der Stein aus der Nähe: dieselben großen Risse wie auf dem Vorplatz (src/hauptspiel/forecourt/incendium.ts), hier als Spalten im Netz.
// Ihr Fuß ist mannshoch breit. Die Glut steht tief darin und beleuchtet nur ihre Wände. Sie ruht: nichts pulsiert.
// Die Oberfläche besteht aus Bruchflächen in zwei Größen (facets.ts), jede mit scharfen Graten zu ihren Nachbarn.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { mix, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { Kit } from "../kit/types.ts";
import { along, cells, type Flake, overlay, refine } from "./facets.ts";
import { clamp, MID, smooth, STONE } from "../platz-huelle/plan.ts";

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
const HOT = rgb(0xff8a3a), COAL = rgb(0xa8421c), CRUST = rgb(0x161a24), PALE = rgb(0x262d3c), LIT = rgb(0x566a8c), DARK = rgb(0x0a0c13), DUSK = rgb(0x1c2436), EMBER = rgb(0x64190d);

/** Teilt jede Strecke mehrmals und schiebt die Mitte zur Seite: So bricht Stein. */
function shatter(line: readonly P[], roll: () => number, times: number): P[] {
  let points = [...line];
  for (let n = 0; n < times; n++) points = points.flatMap((b, i) => { const a = points[i - 1]; if (!a) return [b]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]], off = (roll() - 0.5) * 0.72; return [[(a[0] + b[0]) / 2 - dy * off, (a[1] + b[1]) / 2 + dx * off] as const, b]; });
  return points;
}

/** `painted`: gemalt, nimmt kein Licht an. Sonst trägt das Netz echte Normalen, und die Farbe steuert nur das Material. */
export function stone(kit: Kit, painted = false): { rock: BufferGeometry; glow: BufferGeometry[] } {
  const roll = kit.rng("incendium-nah"), [hx, hy, hz] = STONE.half, [, cy, cz] = STONE.at;
  const lines = CRACKS.map(({ line, low, high }) => { const points = shatter(line, roll, 4), last = points.length - 1; return points.map(([x, y], i) => ({ x, y, w: (low + (high - low) * (i / last)) * (0.4 + 0.95 * roll()) * Math.min(1, (last - i) / 3 + 0.12) })); });
  /** Nächste Spalte: Abstand in halben Breiten (0 in der Mitte), Abstand zum Rand in Metern und Richtung dorthin. Weiter als 7 m zählt keine. */
  const near = (x: number, y: number) => {
    const best = { n: 99, d: 7, dx: 0, dy: 0 };
    for (const points of lines) for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (x < Math.min(a.x, b.x) - 7 || x > Math.max(a.x, b.x) + 7 || y < Math.min(a.y, b.y) - 7 || y > Math.max(a.y, b.y) + 7) continue;
      const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)), px = a.x + dx * t - x, py = a.y + dy * t - y, wide = Math.max(0.12, a.w + (b.w - a.w) * t), far = Math.hypot(px, py);
      best.n = Math.min(best.n, far / wide);
      if (far - wide < best.d) Object.assign(best, { d: far - wide, dx: px / (far || 1), dy: py / (far || 1) });
    }
    return best;
  };
  // Große Schollen, wie der Aufschlag sie gebrochen hat, darin die kleineren Abschläge
  const area = [-58, -9, 58, 62] as const, big = cells(roll, area, 8, 0.74, 5, along(0.05, [0.9, -0.44], 0.35)), small = cells(roll, area, 2.7, 0.4, 1.1, along(0.09, [0.95, 0.3], 0.4));
  const round = (x: number, y: number) => cz + hz * Math.sqrt(Math.max(0.0004, 1 - (x / hx) ** 2 - ((y - cy) / hy) ** 2));
  /** Kein Abschlag reicht tiefer als `DEEPEST`, sonst läge der Stein dort hinter der Sicht der Kamera. Grate bleiben, wo sie sind. */
  const DEEPEST = 7, held = (v: number) => (v < 0 ? DEEPEST * (Math.exp(v / DEEPEST) - 1) : v), share = (v: number) => (v < 0 ? Math.exp(v / DEEPEST) : 1);
  const base = (x: number, y: number) => round(x, y) + held(big.at(x, y)) + small.at(x, y);
  const rough = (x: number, y: number) => (kit.noise(x * 0.8, y * 0.8, 5) - 0.5) * 0.3 + (kit.noise(x * 2.6, y * 2.6, 8) - 0.5) * 0.12;
  const carved = (x: number, y: number, n: number) => base(x, y) + rough(x, y) - 2.6 * (1 - smooth(0.55, 1.12, n));
  const spots: number[] = [], colors: number[] = [], normals: number[] = [], index: number[] = [], normal = new Vector3(), e = 0.05;
  /** Kante der Maschen: fein an den Spalten, mittel im Blickfeld, sonst grob */
  const mesh = (x: number, y: number) => { const away = Math.max(0, -22 - x, x - 25, -3 - y, y - 28); return Math.min(0.62 + away * 0.16, Math.max(0.2, 0.2 + 0.4 * Math.max(0, near(x, y).d - 0.35)) + away * 0.05); };
  const paint = (x: number, y: number, one: Flake, two: Flake, own: number): Tone => {
    const { n, d, dx, dy } = near(x, y);
    const [ax, ay] = one.slope(x, y), [bx, by] = two.slope(x, y), k = 0.35 + 0.65 * share(big.at(x, y));
    normal.set((round(x - e, y) - round(x + e, y)) / (2 * e) - ax * k - bx, (round(x, y - e) - round(x, y + e)) / (2 * e) - ay * k - by, 1).normalize();
    // Letztes Licht von oben links, kalt. Schein der Mulde von unten. Die Kruste selbst ist fast schwarz.
    const sky = clamp(normal.y * 0.95 - normal.x * 0.6 + 0.16), low = clamp(0.22 - normal.y * 1.1) * Math.exp(-Math.max(0, y + 3) / 7), grain = kit.noise(x * 1.3, y * 1.3, 2) * 0.6 + kit.noise(x * 4.1, y * 4.1, 6) * 0.4;
    let tone = mix(mix(DARK, CRUST, 0.45 + 0.75 * grain), PALE, own * 0.5);
    tone = mix(tone, LIT, sky ** 1.7 * (0.62 + 0.45 * grain) * (0.85 + 0.3 * own));
    tone = mix(tone, COAL, low * 0.28);
    // Schichten, schräg wie in der Ferne (forecourt/incendium.ts): Auf jeder Stufe liegt etwas Himmel, darunter ein schmaler Schatten.
    const t = (x * 0.34 + y * 0.93) * 0.55 + (kit.noise(x * 0.16, y * 0.16, 7) - 0.5) * 3 + (kit.noise(x * 0.7, y * 0.7, 12) - 0.5) * 0.35, step = t - Math.floor(t), fine = kit.noise(x * 2.3, y * 2.3, 15), clear = smooth(0.2, 1.4, d);
    tone = mix(tone, LIT, clear * 0.42 * smooth(0.62, 0.86, step) * smooth(1, 0.9, step) * (0.3 + fine) * clamp(0.35 + sky));
    tone = mix(tone, DARK, clear * (0.6 * smooth(0.14, 0.02, step) + 0.16 * smooth(0.5, 0.3, fine)));
    // Neben der Spalte glimmt nur, was sich ihr zuneigt.
    tone = mix(tone, COAL, 0.75 * clamp(normal.x * dx + normal.y * dy + 0.12) * Math.exp(-Math.max(0, d) / 0.75));
    tone = mix(tone, DUSK, 0.5 * smooth(14, 44, y));
    // In der Spalte: unten hell, die Wand hinauf rasch dunkler. Auf der Kruste daneben bleibt nichts davon.
    return mix(tone, mix(mix(HOT, EMBER, smooth(0.12, 0.45, n)), DARK, 0.75 * smooth(0.5, 1, n)), smooth(1.25, 0.85, n));
  };
  /** Verdeckung, Abnutzung, Schmutz und Ton: fast schwarze Kruste, an den Schichten heller, in der Spalte offen */
  const skin = (x: number, y: number, own: number): number[] => {
    const layer = Math.abs((((x * 0.34 + y * 0.93) * 0.42 + kit.noise(x * 0.2, y * 0.2, 7) * 2.4) % 1) - 0.5) * 2, grain = kit.noise(x * 1.3, y * 1.3, 2) * 0.6 + kit.noise(x * 4.1, y * 4.1, 6) * 0.4, inside = smooth(1.25, 0.85, near(x, y).n);
    return [255, 0, 255 * clamp(0.95 - 0.4 * layer * grain - 0.35 * own * grain - 0.7 * inside), 255 * clamp(0.02 + 0.3 * own * grain + 0.35 * inside)].map(Math.round);
  };
  for (const { corners, one, two } of overlay(big, small)) {
    if (corners.every(([x, y]) => (x / hx) ** 2 + ((y - cy) / hy) ** 2 > 0.97)) continue;
    const { points, triangles } = refine(corners, mesh), first = spots.length / 3, own = 0.5 * one.own + 0.5 * two.own;
    for (const [x, y] of points) { spots.push(MID + x, y, carved(x, y, near(x, y).n)); const tone = paint(x, y, one, two, own); normals.push(normal.x, normal.y, normal.z); colors.push(...(painted ? [...tone.map(Math.round), 0] : skin(x, y, own))); }
    for (const i of triangles) index.push(first + i);
  }
  const rock = new BufferGeometry(), count = spots.length / 3;
  rock.setAttribute("position", new BufferAttribute(Float32Array.from(spots), 3));
  rock.setAttribute("normal", new BufferAttribute(Float32Array.from(normals), 3));
  rock.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: count * 2 }, (_, i) => spots[Math.floor(i / 2) * 3 + (i % 2)]), 2));
  rock.setAttribute("color", new BufferAttribute(Uint8Array.from(colors), 4, true));
  rock.setIndex(index);
  if (painted) rock.userData.painted = true;
  // Die Glut selbst: schmale Bänder tief in den Spalten, damit nur sie überstrahlt
  const glow = lines.map((points) => {
    const p: number[] = [], id: number[] = [];
    points.forEach(({ x, y, w: wide }, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.y - a.y), [nx, ny] = [(b.y - a.y) / len, -(b.x - a.x) / len], half = wide * 0.26;
      for (const s of [-1, 1]) { const [px, py] = [x + nx * half * s, y + ny * half * s]; p.push(MID + px, py, carved(px, py, 0) + 0.25); }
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

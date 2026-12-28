// Der Stein in der Ferne, gemalt: aus einer Kugel gebrochen, große Schollen mit scharfen Graten, darin kleinere Abschläge. Schnee liegt nur auf
// dem, was nach oben zeigt, darunter steht dunklerer Fels. Die Risse sind dieselben wie auf dem Vorplatz (forecourt/cracks.ts).
import { Vector3 } from "three";
import { CRACK_SEED, cracks } from "../../src/hauptspiel/forecourt/cracks.ts";
import { dice } from "../../src/hauptspiel/forecourt/soil/fields.ts";
import { clamp, mix, type Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { Kit, V2 } from "../kit/index.ts";
import { along, cells, type Flake, overlay, refine } from "../platz-huelle/facets.ts";
import { onto, RING, STONE } from "../tore-huelle/plan.ts";
import { AIR, quad, SUN } from "./tones.ts";

const DEEP = rgb(0x2b3052), ROCK = rgb(0x66749c), PALE = rgb(0xb9c6e0), COLD = rgb(0xa9badf), WHITE = rgb(0xf7fbff), GAP = rgb(0x1f2342);
const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Umriss: Halbmesser je Winkel, von großen Ebenen rundum abgeschlagen */
function outline(kit: Kit): (a: number) => number {
  const roll = kit.rng("stein"), planes = Array.from({ length: 120 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 120, t = i * 2.39996 + roll() * 1.6, r = Math.sqrt(1 - y * y);
    return { n: new Vector3(Math.cos(t) * r, y + (roll() - 0.5) * 0.3, Math.sin(t) * r).normalize(), d: STONE * (0.915 + 0.075 * roll()) };
  }), d = new Vector3(), n = 720;
  const far = Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n; let most = 0; for (let k = 0; k <= 14; k++) { const tilt = 1.05 + 0.045 * k, s = Math.sin(tilt); d.set(Math.cos(a) * s, Math.sin(a) * s, Math.cos(tilt)); most = Math.max(most, s * planes.reduce((least, q) => { const c = d.dot(q.n); return c > 0.2 ? Math.min(least, q.d / c) : least; }, STONE)); } return most; });
  return (a) => { const t = ((a / (2 * Math.PI) + 1) % 1) * n, i = Math.floor(t); return far[i % n]! + (far[(i + 1) % n]! - far[i % n]!) * (t - i); };
}

export function boulder(kit: Kit, p: Painting): void {
  const edge = outline(kit), roll = kit.rng("schollen"), wide = Math.PI / 2, normal = new Vector3();
  // Gezeichnet in Bogenmaß ab der Mitte: Zum Rand hin verkürzen sich die Schollen von selbst.
  const box = [-1.65, -0.7, 1.65, 1.65] as const, big = cells(roll, box, 0.36, 0.52, 0.09, along(0.5, [0.9, -0.44], 0.4)), small = cells(roll, box, 0.1, 0.55, 0.008, along(3.4, [0.95, 0.3], 0.55));
  const place = (x: number, y: number) => { const q = Math.min(wide, Math.hypot(x, y)), a = Math.atan2(y, x), r = Math.sin(q); return { q, a, u: Math.cos(a) * r * edge(a), v: Math.sin(a) * r * edge(a) }; };
  /** Farbe an einer Ecke. Die Neigung gilt in der Mitte des Abschlags (`mx`, `my`), so steht jede Kante scharf. */
  const paint = (x: number, y: number, mx: number, my: number, one: Flake, two: Flake, own: number): Tone => {
    const { q, a } = place(x, y), [ax, ay] = one.slope(0.6 * mx + 0.4 * x, 0.6 * my + 0.4 * y), [bx, by] = two.slope(0.75 * mx + 0.25 * x, 0.75 * my + 0.25 * y), gx = 0.9 * ax + 0.55 * bx, gy = 0.9 * ay + 0.55 * by, c = Math.cos(a), s = Math.sin(a), out = gx * c + gy * s, round = -gx * s + gy * c;
    normal.set(c * Math.sin(q) - out * c * Math.cos(q) + round * s, s * Math.sin(q) - out * s * Math.cos(q) - round * c, Math.cos(q) + out * Math.sin(q)).normalize();
    const grain = kit.noise(mx * 14, my * 14, 3, 3) - 0.5, fine = kit.noise(x * 30, y * 30, 4, 5) - 0.5, sun = normal.dot(SUN), light = clamp(0.25 + 0.66 * sun + 0.12 * grain + 0.34 * (own - 0.5));
    // Fels: Schatten blau, zur Sonne hin silbern, mit schrägen Schichten
    const band = Math.sin((x * 0.34 + y * 0.93) * 46 + 5 * grain) * 0.5 + 0.5, rock = mix(mix(DEEP, ROCK, 1.7 * light), PALE, ease(0.5, 0.98, light + 0.1 * fine) * (0.86 + 0.14 * band));
    const lies = ease(0.5, 0.6, normal.y + 0.3 * grain + 0.05 * fine + 0.2 * (own - 0.5) + 0.12 * ease(0.5, 1.3, y)), snow = mix(COLD, WHITE, ease(0.2, 0.86, sun + 0.16 * grain + 0.12 * (own - 0.5)));
    // Unten steht er im Dunst des Tals, am Rand liegt Luft davor.
    return mix(mix(rock, snow, lies), AIR, 0.05 + 0.5 * ease(0.35, -0.35, y) + 0.12 * Math.sin(q) ** 6);
  };
  for (const { corners, one, two } of overlay(big, small)) {
    if (corners.every(([x, y]) => Math.hypot(x, y) > wide)) continue;
    const mx = corners.reduce((s, c) => s + c[0], 0) / corners.length, my = corners.reduce((s, c) => s + c[1], 0) / corners.length, middle = place(mx, my);
    // Was hinter der Brüstung des Rings verschwindet, braucht keine Dreiecke.
    if (middle.v < -RING.b * Math.sqrt(Math.max(0, 1 - (middle.u / RING.a) ** 2)) - 0.35) continue;
    const { points, triangles } = refine(corners, (x, y) => (Math.hypot(x, y) > 1.4 ? 0.05 : 0.075)), own = 0.45 * one.own + 0.55 * two.own;
    for (let i = 0; i < triangles.length; i += 3) {
      const t = [0, 1, 2].map((k) => points[triangles[i + k]!]!); let k = 0;
      const spots = t.map(([x, y]) => { const at = place(x, y); return onto([at.u, at.v], -28.6 + 1.6 * Math.cos(at.q)); }), [m, n, o] = spots as [typeof spots[0], typeof spots[0], typeof spots[0]];
      if (Math.abs((n[0] - m[0]) * (o[1] - m[1]) - (o[0] - m[0]) * (n[1] - m[1])) > 1e-7) p.poly(spots, () => { const [x, y] = t[k++]!; return paint(x, y, mx, my, one, two, own); });
    }
  }
  fissures(p);
}

/** Risse: ein dunkler Spalt, seine untere linke Lippe fängt das Licht. In den breitesten ahnt man die Tiefe. */
function fissures(p: Painting): void {
  const roll = dice(CRACK_SEED), k = STONE / 50, z = -26.95;
  for (const { points, sizes } of cracks(roll)) {
    // Der Vorplatz zeigt den Stein bis zum Boden, hier taucht er tiefer in den Dunst: Der große Riss läuft darin aus.
    const at = points.map(([x, y]): V2 => [x * k, y * k]), half = (i: number) => (0.3 * k * ((sizes[i - 1] ?? 0) + (sizes[i] ?? 0))) / 2 + 0.005, side = (i: number): V2 => { const a = at[Math.max(0, i - 1)]!, b = at[Math.min(at.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const strip = (i: number, from: number, to: number, tone: Tone) => { const [a, b, s, t] = [at[i]!, at[i + 1]!, side(i), side(i + 1)], q = ([x, y]: V2, [nx, ny]: V2, o: number): V2 => [x + nx * o, y + ny * o], ring = [q(a, s, from * half(i)), q(b, t, from * half(i + 1)), q(b, t, to * half(i + 1)), q(a, s, to * half(i))]; const area = (ring[2]![0] - ring[0]![0]) * (ring[3]![1] - ring[1]![1]) - (ring[3]![0] - ring[1]![0]) * (ring[2]![1] - ring[0]![1]); quad(p, area > 0 ? ring : ring.reverse(), z + (from > 0.9 || to < -0.9 ? 0 : 0.03), tone); };
    for (let i = 0; i < at.length - 1; i++) {
      const [nx, ny] = side(i), sunny = nx * SUN.x + ny * SUN.y > 0 ? -1 : 1, fog = 0.5 * ease(1.1, -0.9, at[i]![1]);
      strip(i, sunny > 0 ? 1 : -1.9, sunny > 0 ? 1.9 : -1, mix(WHITE, AIR, 0.15 + fog));
      strip(i, -1, 1, mix(GAP, AIR, 0.12 + fog));
    }
  }
}

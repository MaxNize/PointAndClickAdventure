// Reginas Schulterumhang: dichtes Tuch, das über die Schultern fällt und in weichen Tüten hängt, mit Umlegekragen, Futter und
// gewebter Borte. In der Borte leuchten nur gestickte Sterne und kleine Rauten, das Band selbst glänzt.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3, rng } from "../kit/figur/random.ts";
import { clamp, fold, keyed, mix, smooth, v3, type RGB, type Surface } from "../kit/figur/shape.ts";

const Z = -0.004;
const wide = keyed([[0, 0.051], [0.16, 0.09], [0.32, 0.131], [0.48, 0.16], [0.72, 0.185], [1, 0.204]]), deep = keyed([[0, 0.047], [0.2, 0.066], [0.45, 0.083], [0.72, 0.097], [1, 0.111]]), high = keyed([[0, 1.286], [0.16, 1.279], [0.32, 1.264], [0.48, 1.238], [0.72, 1.19], [1, 1.133]]);
/** Winkel von vorn (+Z) nach rechts (+X), halbe Öffnung vorn je Höhe */
const gap = (v: number) => mix(0.5, 0.62, smooth(0, 1, v));

/** Fläche des Umhangs. `turn` Winkel von vorn, `v` 0 am Hals, 1 am Saum. Auch das Haar legt sich darauf. */
export function capeAt(turn: number, v: number, lift = 0): Vector3 {
  const s = Math.sin(turn), c = Math.cos(turn), side = Math.abs(s), power = 2.35, a = wide(v), b = deep(v), r = (Math.abs(s / a) ** power + Math.abs(c / b) ** power) ** (-1 / power);
  // Über dem Arm liegt das Tuch straff, vorn und hinten fällt es in Falten, die nach unten breiter werden
  const hang = smooth(0.24, 1, v) * mix(1, 0.6, side ** 4), phase = turn * 4.5 + 0.7 * Math.sin(turn * 3 + 0.4) + 0.5 * Math.sin(turn * 2 - 1) + 0.35 * v;
  const waves = fold(phase), wild = noise3(s * 7, v * 5, c * 7), edge = Math.exp(-Math.max(0, Math.abs(Math.PI - Math.abs(Math.PI - ((turn % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI))) - gap(v)) / 0.07);
  const out = r + hang * (0.027 * waves + 0.004 * wild) + 0.005 * edge * smooth(0.1, 0.8, v) + 0.0016 * noise3(s * 19, v * 11, c * 19) * smooth(0.1, 0.4, v) + lift;
  return v3(out * s, high(v) - 0.013 * c * c * smooth(0.2, 1, v) - hang * 0.015 * waves - 0.004 * edge * v, Z + out * c);
}
/** Dieselbe Fläche von einer Öffnung vorn rundum zur anderen */
export const capeSurface: Surface = (u, v) => capeAt(mix(gap(v), 2 * Math.PI - gap(v), u), v);

export type Cape = { cloth: Net; lining: Net; braid: Net; thread: Net };
export function buildCape(paint: { cloth: RGB; lining: RGB; braid: RGB; thread: RGB }): Cape {
  const cloth = new Net("cape", paint.cloth), lining = new Net("futter", paint.lining), braid = new Net("borte", paint.braid), thread = new Net("capesaum", paint.thread);
  cloth.cloth(152, 30, capeSurface, { thick: 0.0026, inside: lining, open: "us" });
  collar(cloth);
  borte(braid, thread, capeSurface);
  return { cloth, lining, braid, thread };
}

/** Kragen: steht am Hals auf, legt sich um und läuft vorn in zwei weiche Spitzen aus. */
function collar(net: Net): void {
  const rise = keyed([[0, 1.279], [0.3, 1.306], [0.42, 1.311], [0.55, 1.305], [1, 1.27]]), wideC = keyed([[0, 0.049], [0.3, 0.0505], [0.42, 0.054], [0.55, 0.062], [1, 0.094]]), deepC = keyed([[0, 0.045], [0.3, 0.045], [0.42, 0.048], [0.55, 0.055], [1, 0.071]]);
  net.cloth(80, 13, (u, v) => {
    const turn = mix(0.42, 2 * Math.PI - 0.42, u), s = Math.sin(turn), c = Math.cos(turn), front = Math.exp(-(Math.min(u, 1 - u)) / 0.05), over = smooth(0.5, 1, v), r = 1 / Math.hypot(s / wideC(v), c / deepC(v));
    const out = r + over * (front * 0.013 + 0.0025 * noise3(s * 9, 1, c * 9));
    return v3(out * s, rise(v) - over * (front * 0.02 - 0.004 * Math.abs(s)) - smooth(0.6, 0, v) * front * 0.006, Z + out * c);
  }, { thick: 0.0022, open: "ous" });
}

/** Höhe der Borte und wie viele Meter Tuch zwischen `v` 0 und 1 am Saum liegen */
const HIGH = 0.0235, RUN = 0.126;
/** Gewebte Borte am Saum: silbernes Band mit zwei Kordeln. Hell leuchten nur die Sterne, die Stiche an den Kordeln glimmen. */
function borte(band: Net, thread: Net, at: Surface): void {
  const N = 760, line = Array.from({ length: N + 1 }, (_, i) => at(i / N, 1)), run = [0];
  for (let i = 1; i <= N; i++) run.push(run[i - 1]! + line[i]!.distanceTo(line[i - 1]!));
  const total = run[N]!, uAt = (s: number) => { let i = run.findIndex((r) => r >= s); if (i < 0) i = N; i = Math.max(1, i); return (i - 1 + (s - run[i - 1]!) / (run[i]! - run[i - 1]!)) / N; };
  /** Ort auf der Borte: `s` Länge am Saum, `h` Höhe über ihm, `up` Abstand vom Tuch */
  const spot = (s: number, h: number, up: number) => { const u = clamp(uAt(clamp(s, 0, total)), 0, 1), v = 1 - h / RUN, p = at(u, v), du = at(Math.min(1, u + 1e-3), v).sub(at(Math.max(0, u - 1e-3), v)), dv = at(u, Math.min(1, v + 0.01)).sub(at(u, v - 0.01)), n = dv.cross(du).normalize(); return { p: p.addScaledVector(n, up), n, du: du.normalize() }; };
  // Band: an den Kanten dick wie eine Kordel, in der Mitte geripptes Gewebe
  band.grid(300, 8, (u, v) => { const k = Math.abs(v - 0.5) * 2, cord = Math.exp(-(((k - 0.86) / 0.11) ** 2)) * (0.0011 + 0.0004 * Math.sin(u * total * 2600)), flat = 0.0007 * smooth(1, 0.94, k); return spot(u * total, HIGH * (1 - v) - 0.0006, flat + cord).p; });
  const next = rng(7), flat = (points: readonly (readonly [number, number, number])[], tris: readonly number[], dim = 0) => {
    const base = thread.count;
    for (const [s, h, up] of points) { const { p, n } = spot(s, h, up); thread.point(p, n, [s, h], [dim, 0.5]); }
    thread.index.push(...tris.map((t) => base + t));
  };
  /** Vierzackiger Stern oder Raute: Mitte erhaben, Zacken flach */
  const star = (s: number, h: number, long: number, tall: number, waist: number, turn: number) => {
    const ring = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + turn, far = i % 2 ? waist : i % 4 ? tall : long; return [s + Math.sin(a) * far, h + Math.cos(a) * far, 0.0012] as const; });
    flat([[s, h, 0.0021], ...ring], Array.from({ length: 8 }, (_, i) => [0, 1 + ((i + 1) % 8), 1 + i]).flat());
  };
  const mid = HIGH / 2 - 0.0006, count = Math.round(total / 0.0215), pitch = total / count;
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) * pitch + (next() - 0.5) * 0.0008, size = 0.0066 + next() * 0.0006;
    star(s, mid, size, size * 0.86, 0.0017, (next() - 0.5) * 0.12);
    if (i + 1 < count) star(s + pitch / 2, mid, 0.0019 + next() * 0.0003, 0.0019, 0.0009, 0);
  }
  // Schräge Stiche entlang beider Kordeln, ungleich lang wie von Hand
  const stitches = Math.round(total / 0.0052);
  for (let i = 0; i < stitches; i++) for (const [h, lean] of [[0.0036, 1], [HIGH - 0.0048, -1]] as const) {
    const s = ((i + 0.2) / stitches) * total, long = 0.0028 + next() * 0.0008, dim = 0.62 + next() * 0.22;
    flat([[s, h - 0.0005, 0.0013], [s + long, h - 0.0005 + lean * 0.0006, 0.0013], [s + long, h + 0.0005 + lean * 0.0006, 0.0013], [s, h + 0.0005, 0.0013]], [0, 1, 2, 0, 2, 3], dim);
  }
}

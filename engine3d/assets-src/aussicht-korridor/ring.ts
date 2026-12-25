// Der Ring um das Incendium, wie man ihn aus den Fenstern der Akademie sieht: derselbe Bau wie auf dem Vorplatz
// (src/hauptspiel/forecourt/arena.ts), mit dessen Maßen, Geschossen und Posten. Die Akademie steht rechts vom Platz, deshalb
// sieht man ihn von dort um ein Joch gedreht: Tor und Turm rücken nach links aus dem Stein heraus vor den Himmel. Hier entstehen
// nur die Flächen in Metern ab dem Fuß des Steins. Jedes Fenster malt sie mit seinen eigenen Farben (`coat`).
import { ARENA, POSTS, standing, STOREYS } from "../../src/hauptspiel/forecourt/arena.ts";
import { clamp, mix, type Tone } from "./brush.ts";

/** Ort aus der Sicht des Fensters: nach rechts, nach oben, auf den Betrachter zu (m) */
export type Spot = readonly [x: number, y: number, near: number];
type Kind = "back" | "wall" | "inside" | "edge" | "flame" | "guard";
export type Face = { kind: Kind; corners: Spot[]; high: number[]; tone: number; heat: number[] };
/** Farben eines Fensters. `fire`: wie stark die Wachfeuer gegen das Tageslicht ankommen, `fog`: Dunst vor dem ganzen Bau */
export type Light = { wall: Tone; haze: Tone; edge: Tone; ember: Tone; lamp: Tone; fire: number; fog: number };

const RAD = Math.PI / 180, STEP = (2 * Math.PI) / ARENA.bays, SIDE = Math.tan(STEP / 2) * ARENA.radius;
/** So weit ist der Ring gegen die Sicht vom Platz gedreht, und so steil blickt die Akademie auf ihn hinab */
const TURN = 7.6 * RAD, LOOK = 3.4 * RAD;
/** Maßstab eines Fensters, in dem der Stein den Halbmesser `size` hat: In der Breite sind das die 55 m des Vorplatzes. */
export const unitOf = (size: number): number => (size * 1.12) / 55;
/** Tiefe der Kulisse: Der Stein steht hier, der Ring wölbt sich davor und dahinter, flacher als in Wirklichkeit. */
export const DEPTH = 39;
export const depthOf = (near: number): number => DEPTH - near * 0.0135;
/** Tor und Turm wie auf dem Vorplatz */
const GATE = { at: -4.72 * STEP, half: 4.6, tall: 15.6, tower: 23.5, clear: 1.6 * STEP } as const;
/** Was von der Rückseite steht. Vom Platz aus sieht man sie nie. Winkel wie in `standing`, rechts im Uhrzeigersinn. */
const REAR: readonly (readonly [number, number])[] = [[-2.75, 1], [-2.45, 1.6], [-2.2, 2.5], [-1.9, 3], [-1.6, 3], [1.6, 1.7], [1.95, 1.9], [2.2, 1.2], [2.5, 1]];
const rear = (a: number): number => { const n = Math.min(REAR.length - 1, Math.max(1, REAR.findIndex(([at]) => at > a))), [x0, s0] = REAR[n - 1], [x1, s1] = REAR[n]; return s0 + (s1 - s0) * clamp((a - x0) / (x1 - x0)); };

type Frame = (u: number, v: number, w?: number) => Spot;
/** Rahmen an der Mauer: `u` entlang, `v` über dem Fuß, `w` nach außen */
const frame = (a: number, radius: number = ARENA.radius): Frame => {
  const sin = Math.sin(a - TURN), cos = Math.cos(a - TURN);
  return (u, v, w = 0) => { const r = radius + w - ARENA.lean * v, near = r * cos - u * sin; return [r * sin + u * cos, v * Math.cos(LOOK) - near * Math.sin(LOOK), near]; };
};
type Opening = { low: number; high: number; half: number; spring: number; point: number; deep: number };
type Bay = { f: Frame; s: Opening; side: number; top: (u: number) => number; tone: number; kind: "wall" | "back"; steps: number; /** Seite der Laibung, die man sieht: 1 links, −1 rechts, 0 keine */ jamb: number };

class Wall {
  faces: Face[] = [];
  fires: { at: Spot; size: number }[] = [];
  /** `lift`: so viele Meter weiter vorn, damit aufgesetzte Flächen nicht flimmern */
  add(kind: Kind, f: Frame, corners: readonly (readonly [u: number, v: number, w?: number])[], tone = 1, lift = 0): void {
    this.faces.push({ kind, corners: corners.map((c) => { const [x, y, near] = f(...c); return [x, y, near + lift] as const; }), high: corners.map(([, v]) => v), tone, heat: [] });
  }
  /** Feuer auf der Mauer: Flamme aus zwei Vielecken, ihr Schein liegt auf den Steinen ringsum */
  fire(f: Frame, u: number, v: number, size: number): void {
    const [x, y, near] = f(u, v), flame = (k: number, tone: number, lift: number) => this.faces.push({ kind: "flame", corners: ([[-0.5, 0], [0.5, 0], [0.4, 0.5], [0.08, 1], [-0.38, 0.55]] as const).map(([p, q]) => [x + p * k, y + q * k * 1.5, near + lift] as const), high: [20, 20, 20, 20, 20], tone, heat: [] });
    this.fires.push({ at: [x, y + size * 0.6, near], size });
    flame(size, 0.6, 4); flame(size * 0.55, 1, 6);
  }
  done(): Face[] {
    for (const face of this.faces) face.heat = face.corners.map(([x, y]) => clamp(this.fires.reduce((sum, { at, size }) => sum + Math.exp(-Math.hypot(at[0] - x, (at[1] - y) * 0.8) / (1.5 * size)), 0)));
    return this.faces;
  }
}

/** Ein Joch eines Geschosses: zwei Pfeiler, darüber die Mauer bis zur Bogenlinie, dazu die sichtbare Laibung */
function bay(m: Wall, { f, s, side, top, tone, kind, steps, jamb }: Bay): void {
  const { low, half, spring } = s, line = Array.from({ length: steps + 1 }, (_, i) => { const c = Math.cos(Math.PI * (1 - i / steps)); return [half * c, spring + half * (Math.sqrt(1 - c * c) + (s.point - 1) * (1 - Math.abs(c)) * 1.15)] as const; });
  for (const [a, b] of [[-side, -half], [half, side]] as const) { const v = Math.min(spring, top(a), top(b)); m.add(kind, f, [[a, low], [b, low], [b, v], [a, v]], tone); if (Math.max(top(a), top(b)) > v) m.add(kind, f, [[a, v], [b, v], [b, Math.max(v, top(b))], [a, Math.max(v, top(a))]], tone); }
  for (let i = 0; i < steps; i++) { const [[u0, v0], [u1, v1]] = [line[i], line[i + 1]]; if (top(u0) > v0 && top(u1) > v1) m.add(kind, f, [[u0, v0], [u1, v1], [u1, top(u1)], [u0, top(u0)]], tone); }
  const v = Math.min(spring + half * 0.5, top(-half * jamb));
  if (jamb) m.add("inside", f, [[-half * jamb, low], [-half * jamb, low, -s.deep], [-half * jamb, v, -s.deep], [-half * jamb, v]], tone);
}

/** Oberkante eines Geschosses: heil gerade, an der Bruchkante mit groben Zähnen zur niedrigeren Seite hin */
function edge(s: Opening, k: number, up: number, sides: readonly [number, number], random: () => number): (u: number) => number {
  const tall = s.high - s.low, whole = up - k > 0.97, rag = [random(), random(), random(), random()], [l, r] = sides.map((n) => (clamp(n - k) * tall + clamp(up - k) * tall) / 2);
  return (u) => { if (whole) return s.high; const t = clamp((u / SIDE + 1) / 2); return s.low + clamp((l + (r - l) * t - 2 * rag[Math.min(3, Math.floor(t * 4))]) / tall) * tall; };
}

/** Joche in einem Bereich, die fernen zuerst */
function bays(m: Wall, kind: "wall" | "back", list: readonly number[], up: (a: number) => number, random: () => number): void {
  for (const i of list) {
    const a = i * STEP, f = frame(a), here = up(a), seen = Math.cos(a - TURN), away = Math.sin(a - TURN), jamb = kind === "wall" && Math.abs(away) > 0.12 ? -Math.sign(away) : 0;
    const steps = seen > 0.6 ? 6 : 4;
    STOREYS.forEach((s, k) => {
      const tone = 0.8 + 0.4 * random(), top = edge(s, k, here, [up(a - STEP), up(a + STEP)], random);
      if (here - k < 0.05 || (kind === "back" && k === 0)) return;
      bay(m, { f, s, side: SIDE + 0.05, top, tone, kind, steps, jamb });
      if (here - k > 0.97) m.add(kind === "wall" ? "edge" : "back", f, [[-SIDE, s.high - 0.3], [SIDE, s.high - 0.3], [SIDE, s.high + 0.6], [-SIDE, s.high + 0.6]], k + 1 > here - 0.5 ? 1 : 0.35, 3);
    });
    if (kind === "wall") m.add("wall", f, [[-SIDE - 0.1, -7], [SIDE + 0.1, -7], [SIDE + 0.1, 0.4], [-SIDE - 0.1, 0.4]], 0.9, 1);
  }
}
/** Strebepfeiler zwischen den Jochen. Wo die Mauer daneben fehlt, stehen sie allein und ragen etwas auf. */
function piers(m: Wall, list: readonly number[], random: () => number): void {
  for (const i of list) {
    const a = (i + 0.5) * STEP, stand = Math.min(standing(a - STEP / 2), standing(a + STEP / 2)), k = Math.min(STOREYS.length - 1, Math.floor(stand)), s = STOREYS[k], v = Math.min(s.high - 0.8, s.low + (s.high - s.low) * (stand - k) + 2.5 * random());
    if (Math.abs(a - GATE.at) > GATE.clear) m.add("wall", frame(a), [[-1.1, -5, 2.4], [1.1, -5, 2.4], [0.8, v, 0.6], [-0.8, v, 0.6]], 0.7 + 0.25 * random(), 1.5);
  }
}

/** Turm der Wache links neben dem Tor: schwerer Schaft mit rechter Flanke, oben offen, darin das größte Feuer */
function tower(m: Wall): void {
  const f = frame(GATE.at, ARENA.radius + 1.5), mid = -GATE.half - 7, r = 4.4, t = GATE.tower, top = t + 7.6;
  const block = (u0: number, u1: number, v0: number, v1: number, w: number, tone: number, lift = 2) => m.add("wall", f, [[mid + u0, v0, w], [mid + u1, v0, w], [mid + u1, v1, w], [mid + u0, v1, w]], tone, lift);
  m.add("inside", f, [[mid + r, -5, 2], [mid + r, -5, -6], [mid + r, t, -6], [mid + r, t, 2]], 0.5, 1);
  block(-r - 0.9, r + 0.9, -7, t * 0.45, 3, 0.9); block(-r - 0.2, r + 0.2, t * 0.45, t, 2.4, 1);
  block(-r - 1.1, r + 1.1, t - 0.4, t + 1, 3, 1.25, 3);
  for (const x of [-1, 1]) block(x * 3.6 - 0.9, x * 3.6 + 0.9, t + 1, top, 2, 1);
  bay(m, { f: (u, v, w = 0) => f(mid + u, v, w + 2), s: { low: top - 2.4, high: top, half: 2.7, spring: top - 3.6, point: 1.15, deep: 1 }, side: 2.75, top: () => top, tone: 1, kind: "wall", steps: 6, jamb: 0 });
  block(-r - 0.8, r + 0.8, top, top + 1.2, 2.6, 1.2, 3); block(-r + 0.4, 0.8, top + 1.2, top + 3, 2, 0.9);
  m.add("edge", f, [[mid - r - 0.8, top + 1.1], [mid + r + 0.8, top + 1.1], [mid + r + 0.8, top + 1.7], [mid - r - 0.8, top + 1.7]], 1, 6);
  m.fire(f, mid, t + 1, 4.2);
}
/** Tor: ein hoher Spitzbogen über zwei Geschosse */
function gate(m: Wall): void {
  const { half, tall, at } = GATE, s: Opening = { low: -6, high: tall, half, spring: tall * 0.5, point: 1.4, deep: 5 };
  bay(m, { f: frame(at, ARENA.radius + 2.5), s, side: half + 3.4, top: (u) => tall + (u > half ? -2.2 : u > 0 ? -0.6 : 0.4), tone: 0.9, kind: "wall", steps: 6, jamb: 1 });
  // Daneben ein abgebrochener Stumpf, er schließt die Lücke zum nächsten Joch
  m.add("wall", frame(at), [[half + 2.6, -6], [half + 8.6, -6], [half + 8.6, 7], [half + 2.6, 13]], 0.95, -1);
  tower(m);
}
/** Wache mit Spieß neben ihrem Feuer */
function post(m: Wall, i: number): void {
  const a = i * STEP, f = frame(a), v = STOREYS[Math.floor(standing(a) + 0.03) - 1].high + 0.5, u = i > 0 ? -2.9 : 2.5;
  m.add("guard", f, [[u - 0.55, v], [u + 0.55, v], [u + 0.3, v + 2.3], [u - 0.3, v + 2.3]], 1, 4);
  m.fire(f, 0, v, 3);
}

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** Alle Flächen: `back` gehört hinter den Stein, `front` davor */
export function ring(random: () => number): { back: Face[]; front: Face[] } {
  const rearWall = new Wall(), m = new Wall(), front = range(-10, 12).filter((i) => Math.abs(i * STEP - GATE.at) >= GATE.clear);
  bays(rearWall, "back", [...range(-20, -11), ...range(13, 19)], rear, random);
  bays(m, "wall", front, standing, random);
  piers(m, range(-10, 11), random);
  gate(m);
  for (const i of POSTS) post(m, i);
  return { back: rearWall.done(), front: m.done() };
}

const times = (c: Tone, k: number): Tone => c.map((v) => Math.min(255, v * k)) as unknown as Tone;
/** Farbe einer Ecke. Unten steht Dunst, auf den Laibungen liegt der Schein vom Fuß des Steins, um die Feuer wird es warm. */
export function coat({ kind, high, tone, heat }: Face, corner: number, l: Light): Tone {
  if (kind === "flame") return mix(l.haze, mix(mix(l.ember, l.lamp, 0.55), l.lamp, (tone - 0.6) * 2.5), 0.3 + 0.7 * l.fire);
  const fog = l.fog + (1 - l.fog) * 0.62 * Math.exp(-(high[corner] + 3) / 6.5), stone = times(l.wall, 0.85 + 0.25 * (tone - 1));
  const own = { back: mix(stone, l.haze, 0.42), wall: stone, inside: mix(stone, l.ember, 0.42 * tone), edge: mix(stone, l.edge, 0.62 * tone), guard: times(l.wall, 0.5) }[kind];
  return mix(mix(own, l.haze, fog), mix(l.ember, l.lamp, 0.3), 0.62 * heat[corner] * l.fire);
}
/** Farbe des Steins in der Höhe `up` (0 Fuß, 1 Scheitel): unten Dunst mit dem Schein der Risse darin, nach oben dunkel vor dem Himmel */
export const rock = (own: Tone, l: Light, up: number): Tone => mix(own, mix(l.haze, l.ember, 0.4), 0.72 * Math.exp(-(((clamp(up) + 0.04) / 0.36) ** 2)));

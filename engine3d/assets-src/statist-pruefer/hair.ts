// Kurzes, ordentliches Haar unter dem Hut: Schläfen vor dem Ohr, hinten bis in den Nacken gestuft. Drei Größen: breite Bahnen geben die
// Fläche, Strähnen gliedern sie, wenige schmale laufen mit zur selben Spitze. Darunter eine geschlossene Lage, damit nirgends Haut blitzt.
import { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { rng } from "../kit/figur/random.ts";
import { strand, THREAD } from "../kit/figur/strands.ts";
import { clamp, keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { oval } from "./cut.ts";
import { hatAt } from "./hat.ts";

const Z = -0.004;
/** Hülle des Haars um den Kopf: Seite, hinten, vorn */
const side = keyed([[1.56, 0.079], [1.585, 0.0935], [1.61, 0.1085], [1.635, 0.1185], [1.665, 0.1212], [1.695, 0.1182], [1.715, 0.113]]), back = keyed([[1.555, 0.069], [1.58, 0.083], [1.605, 0.1], [1.635, 0.1145], [1.665, 0.1195], [1.695, 0.1165], [1.715, 0.111]]), front = keyed([[1.6, 0.09], [1.63, 0.095], [1.66, 0.0995], [1.69, 0.1015], [1.715, 0.099]]);
const shell = (turn: number, y: number): number => oval(turn, side(y), Math.cos(turn) > 0 ? front(y) : back(y), 2.05);
/** Unterkante des Haars nach dem Winkel von vorn: Schläfe, Bogen über dem Ohr, Nacken */
const lowest = keyed([[0.86, 1.668], [1.02, 1.641], [1.2, 1.622], [1.33, 1.6245], [1.46, 1.6405], [1.68, 1.6385], [1.86, 1.608], [2.15, 1.587], [2.6, 1.5765], [3.1416, 1.572]]);
/** Am Haaransatz neben der Stirn liegt die Lage auf der Haut, sonst sähe man seitlich dahinter */
const SKULL = 0.096;
/** Vor diesem Winkel ist Stirn */
const FACE = 0.86;
/** So weit streicht das Haar an den Schläfen nach hinten, im Bogenmaß */
const swept = (off: number): number => 0.3 * smooth(1.4, 2.25, off);

type Lock = { root: number; fall: number; to: number; width: number; thick: number; layer: number; curl: number; bow: number; id: number; steps: number; size: keyof typeof RINGS };
const RINGS = {
  wide: [[-1, 0], [-0.72, 0.68], [-0.32, 0.86], [0, 1], [0.36, 0.84], [0.74, 0.66], [1, 0], [0, -0.3]], mid: [[-1, 0], [-0.5, 0.76], [0, 1], [0.5, 0.76], [1, 0], [0, -0.4]], fine: THREAD,
} as const;

/** Weg einer Strähne vom Hutband bis zur Spitze, `off` Meter quer dazu */
function pathOf(l: Lock): (t: number, off?: number) => Vector3 {
  const top = hatAt(l.root, 0.006, -0.009).y;
  return (t, off = 0) => {
    const y = mix(top, l.to, t), main = mix(l.root, l.fall, smooth(0.1, 1, t)) + l.bow * Math.sin(Math.PI * t), turn = main + off / shell(main, y), r = shell(turn, y) + l.layer * smooth(0, 0.3, t) - l.curl * smooth(0.55, 1, t) ** 1.6 - 0.006 * smooth(0.12, 0, t);
    return v3(Math.sin(turn) * r, y, Z + Math.cos(turn) * r);
  };
}
function grow(net: Net, l: Lock): void {
  const path = pathOf(l), length = path(0).distanceTo(path(0.5)) + path(0.5).distanceTo(path(1));
  strand(net, { ring: RINGS[l.size], steps: l.steps, length, id: l.id, open: l.size === "fine", paint: net.paint }, (k) => {
    const t = k / l.steps, along = path(Math.min(1, t + 0.02)).sub(path(Math.max(0, t - 0.02))).normalize(), taper = Math.max(0.02, 1 - smooth(l.size === "wide" ? 0.5 : 0.35, 1.02, t) ** 1.35), half = l.width * 0.5 * taper, high = l.thick * Math.max(0.08, 1 - smooth(0.6, 1.02, t));
    const corner = (a: number, b: number) => {
      const q = path(t, a * half), out = v3(q.x, 0.012, q.z - Z).normalize(), up = out.addScaledVector(along, -out.dot(along)).normalize(), across = new Vector3().crossVectors(up, along);
      return [q.addScaledVector(up, b * high), b < 0 ? up.clone().negate() : up.clone().addScaledVector(across, a * (l.size === "wide" ? 0.5 : 0.66)).normalize()] as const;
    };
    return { t, along, half, corner };
  });
}

/** Geschlossene Lage unter den Strähnen, mit derselben Faserrichtung */
function underlay(net: Net): void {
  const COLS = 60, ROWS = 9, base = net.count, at = (i: number, j: number) => { const back = FACE + 0.02 + 0.27 * (j / ROWS), turn = mix(back, 2 * Math.PI - back, i / COLS), y = mix(hatAt(turn, 0.008, -0.008).y, lowest(Math.min(turn, 2 * Math.PI - turn)) + 0.011, j / ROWS), edge = Math.min(i, COLS - i) / COLS, r = mix(SKULL, shell(turn, y) - 0.0052, smooth(0, 0.035, edge)); return v3(Math.sin(turn) * r, y, Z + Math.cos(turn) * r); };
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
    const p = at(i, j), down = at(i, Math.min(ROWS, j + 1)).sub(at(i, Math.max(0, j - 1))).normalize(), n = v3(p.x, 0, p.z - Z).normalize();
    net.point(p, n.addScaledVector(down, -n.dot(down)).normalize(), [(j / ROWS) * 0.12, (i / COLS) * 0.55], [j / ROWS * 0.8, 0.5]); net.along.push(down.x, down.y, down.z, 1);
  }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = base + j * (COLS + 1) + i, c = a + COLS + 1; net.index.push(a, c, a + 1, a + 1, c, c + 1); }
}

export function buildHair(paint: RGB, head: number): FreshPart {
  const net = new Net("haar", paint), next = rng(41), between = (a: number, b: number) => a + (b - a) * next(), TUFTS = 23;
  underlay(net);
  const add = (l: Omit<Lock, "id">) => grow(net, { ...l, id: next() }), end = (turn: number) => lowest(clamp(turn > Math.PI ? 2 * Math.PI - turn : turn, 0.86, Math.PI));
  for (let i = 0; i < TUFTS; i++) {
    // Ein Büschel: zwei breite Bahnen, darauf Strähnen, alle zur selben Spitze. Von der Mitte hinten fällt es nach beiden Seiten.
    const share = (i + 0.5) / TUFTS, at = mix(FACE, 2 * Math.PI - FACE, share), sign = at > Math.PI ? 1 : -1, off = Math.abs(at - Math.PI), lean = sign * 0.05 * smooth(0, 0.5, off) * smooth(2.4, 1.4, off) + sign * swept(off), fall = at - lean, to = end(fall) + between(-0.004, 0.005), step = (2 * Math.PI - 2 * FACE) / TUFTS, layer = i % 2 ? 0.0012 : -0.0006;
    const piece = (k: number, merge: number, rest: Pick<Lock, "width" | "thick" | "steps" | "size"> & { up: number; more: number }) => { const { up, more, ...form } = rest, root = at + k * step; add({ ...form, root, fall: fall + k * step * (1 - merge), to: to + more, layer: layer + up, curl: between(0.001, 0.005), bow: between(-0.012, 0.012) }); };
    for (const k of [-0.4, 0.4]) piece(k, 0.35, { width: 0.0205, thick: 0.0042, steps: 11, size: "wide", up: -0.001, more: between(0.003, 0.01) });
    piece(between(-0.12, 0.12), 0.7, { width: 0.0165, thick: 0.0054, steps: 12, size: "wide", up: 0.0012, more: 0 });
    for (let m = 0; m < 3; m++) piece(between(-0.8, 0.8), 0.7, { width: between(0.0045, 0.0078), thick: between(0.003, 0.0042), steps: 10, size: "mid", up: between(0.0012, 0.0032), more: between(-0.004, 0.022) });
    if (i % 2) piece(between(-0.8, 0.8), 0.45, { width: 0.0016, thick: 0.0008, steps: 9, size: "fine", up: 0.0046, more: between(0, 0.02) });
  }
  return net.part([], () => [[head, 1]]);
}

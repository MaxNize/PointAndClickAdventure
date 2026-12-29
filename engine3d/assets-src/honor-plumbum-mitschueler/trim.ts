// Alles, was auf Honors Weste sitzt: Knöpfe, Leistentaschen, Rückenspange, Gürtel mit Schnalle, der aufgenähte Flicken, die Punkte und die Plakette.
import type { Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3 } from "../kit/figur/random.ts";
import { mix, smooth, v3, type RGB } from "../kit/figur/shape.ts";
import { bell, onBody, ring, TAU, turnOfX } from "./body.ts";
import { disc } from "./sleeves.ts";
import { BUTTONS, vestAt } from "./vest.ts";

type Spot = (x: number, y: number, lift: number) => Vector3;
/** Kleine Ebene auf der Weste: Mitte als Breite und Höhe, gedreht um `tilt`. Wege in Metern auf dem Tuch */
function patchOf(at: readonly [number, number], tilt: number): Spot {
  const turn = turnOfX(at[0], at[1]), r = ring(turn, at[1]), c = Math.cos(tilt), s = Math.sin(tilt);
  return (x, y, lift) => vestAt(turn + (x * c - y * s) / r, at[1] + x * s + y * c, lift);
}
/** Ein Stich: kurzer, dicker Faden, in der Mitte höher als an den Enden */
export function dash(net: Net, a: Vector3, b: Vector3, r = 0.0008, over?: Vector3): void {
  /** Mit `over` läuft der Faden im Bogen über eine Kante */
  const at = (t: number) => (over ? a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(over, 2 * t * (1 - t)).addScaledVector(b, t * t) : a.clone().lerp(b, t));
  net.tube(over ? 5 : 3, 4, at, (t) => r * (0.55 + 0.45 * Math.sin(t * Math.PI)), { length: a.distanceTo(b) });
}
/** Rechteckiger Rahmen aus einem runden Stab, Ecken gerundet. `flat` staucht ihn zur Fläche hin */
function frame(net: Net, spot: Spot, [w, h]: readonly [number, number], r: number, lift: number): void {
  const sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.42;
  net.tube(32, 7, (t) => { const a = t * TAU; return spot(sq(Math.cos(a)) * w, sq(Math.sin(a)) * h, lift); }, () => r, { up: v3(0.13, 0.21, 0.97), length: 0.1 });
}

export function buildButtons(paint: RGB): Net {
  const net = new Net("messing", paint);
  for (const y of BUTTONS) { const turn = turnOfX(0.0002, y); disc(net, vestAt(turn, y, 0.0024), vestAt(turn, y, 0.02), 0.0043, 0.0021, 16); }
  return net;
}
/** Zwei Leistentaschen: ein doppelt gelegter Streifen, oben offen, die Enden festgenäht */
export function buildPockets(paint: RGB): Net {
  const net = new Net("leiste", paint);
  for (const s of [-1, 1]) {
    const spot = patchOf([s * 0.0392, 1.0565], s * 0.13);
    net.cloth(18, 7, (u, v) => { const x = (u - 0.5) * 0.031, k = Math.abs(u - 0.5) * 2; return spot(x, mix(0.0036, -0.0036, v), 0.0021 + 0.0013 * smooth(0.45, 0, v) * (1 - k ** 4) - 0.0006 * bell(v, 0.82, 0.07)); }, { thick: 0.0023, open: "ous" });
  }
  return net;
}
/** Rückenspange: zwei Riegel aus der Seitennaht, in der Mitte durch eine Schnalle gezogen, das Ende steht über */
export function buildStrap(paint: { cloth: RGB; metal: RGB }): Net[] {
  const cloth = new Net("spange", paint.cloth), metal = new Net("spangenschnalle", paint.metal), high = 0.0052, line = (turn: number) => 1.034 + 0.0035 * Math.cos((turn - Math.PI) * 2.2);
  for (const [from, to, lift] of [[1.86, Math.PI + 0.05, 0.0019], [Math.PI - 0.34, TAU - 1.86, 0.0036]] as const) cloth.cloth(34, 6, (u, v) => { const turn = mix(from, to, u); return vestAt(turn, line(turn) + (0.5 - v) * 2 * high * mix(1.12, 0.92, smooth(1, 0.2, Math.abs(turn - Math.PI))), lift + 0.0008 * Math.sin(u * 19) * smooth(0, 0.1, u) * smooth(1, 0.9, u) - 0.0007 * bell(Math.abs(v - 0.5), 0.36, 0.05)); }, { thick: 0.0019, open: "ous" });
  frame(metal, (x, y, lift) => vestAt(Math.PI + x / 0.0525, 1.0374 + y, lift), [0.0066, 0.0078], 0.00115, 0.0048);
  metal.tube(4, 6, (t) => vestAt(Math.PI, 1.0374 + mix(-0.0075, 0.0075, t), 0.0058), () => 0.0009, { up: v3(0, 0, 1), length: 0.014 });
  return [cloth, metal];
}

const BELT = 0.9372, TALL = 0.0068;
/** Gürtel: gebraucht und ein Loch zu weit, das Ende reicht durch die Schlaufe bis zur Seite */
export function buildBelt(paint: { leather: RGB; metal: RGB }): Net[] {
  const leather = new Net("leder", paint.leather), metal = new Net("schnalle", paint.metal);
  const at = (turn: number, v: number, lift: number) => { const y = BELT + (0.5 - v) * 2 * TALL + 0.0012 * Math.sin(turn + 0.6); return onBody(turn, y, 0).lerp(onBody(turn, BELT, 0).setY(y), 0.7).add(v3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(0.0034 + lift)); };
  const groove = (v: number) => -0.0006 * bell(Math.abs(v - 0.5), 0.36, 0.035) + 0.0007 * (1 - (2 * v - 1) ** 2);
  leather.cloth(96, 8, (u, v) => at(mix(-0.12, TAU - 0.05, u), v, groove(v) + 0.0004 * noise3(u * 30, v * 2, 3)), { thick: 0.0029, open: "ous" });
  // Das Ende läuft über die Schnalle hinaus, wird spitz und steht ein wenig ab
  leather.cloth(34, 8, (u, v) => { const turn = mix(-0.16, 0.82, u), slim = 1 - 0.85 * smooth(0.93, 1, u) ** 2, hole = [0.44, 0.6].reduce((m, k) => m - 0.0011 * bell(u, k, 0.014) * bell(v, 0.5, 0.11), 0); return at(turn, 0.5 + (v - 0.5) * slim, 0.0031 + groove(v) + 0.0026 * smooth(0.72, 1, u) + hole); }, { thick: 0.0027, open: "ous" });
  leather.cloth(4, 10, (u, v) => at(mix(0.4, 0.475, u), mix(-0.1, 1.1, v), 0.0066 - 0.004 * Math.abs(v * 2 - 1) ** 5), { thick: 0.0016, open: "ous" });
  frame(metal, (x, y, lift) => at(turnOfX(x, BELT), 0.5 - y / (2 * TALL), lift), [0.0128, 0.0108], 0.00165, 0.0052);
  metal.tube(8, 6, (t) => at(turnOfX(mix(-0.0128, 0.0126, t), BELT), 0.5, 0.0072 + 0.0014 * Math.sin(t * Math.PI)), () => 0.00115, { length: 0.026 });
  return [leather, metal];
}

/** Flicken: anderer, dickerer Stoff, von Hand zugeschnitten, am Rand umgeschlagen und mit einzelnen Stichen aufgenäht. Eine Ecke hat sich gelöst */
const PATCH = { at: [-0.0375, 1.0115], tilt: -0.085, half: [0.0145, 0.0225] } as const;
export function buildPatch(paint: { cloth: RGB; thread: RGB }): Net[] {
  const net = new Net("flicken", paint.cloth), thread = new Net("stiche", paint.thread), spot = patchOf(PATCH.at, PATCH.tilt), [w, h] = PATCH.half;
  // Kein rechter Winkel stimmt: jede Seite ist ein wenig anders geschnitten
  const place = (x: number, y: number, lift: number) => { const loose = smooth(0.35, 1, x) * smooth(0.35, 1, -y); return spot(x * w * (1 + 0.075 * y) + 0.0011 * Math.sin(y * 4 + 1) * Math.abs(x) + 0.0006 * noise3(y * 3, x, 2), y * h * (1 - 0.05 * x) + 0.0012 * Math.sin(x * 3.4) * Math.abs(y), lift + 0.0032 * loose ** 1.6); };
  net.cloth(26, 34, (u, v) => {
    const x = u * 2 - 1, y = 1 - v * 2, edge = Math.min((1 - Math.abs(x)) * w, (1 - Math.abs(y)) * h);
    // Der Umschlag liegt als Wulst rundum, dahinter sinkt das Tuch ein
    return place(x, y, 0.0028 + 0.0012 * bell(edge, 0.0022, 0.0019) - 0.0008 * bell(edge, 0.0058, 0.0016) + 0.0005 * noise3(x * 2.2, y * 2.6, 4));
  }, { thick: 0.0029, open: "ous" });
  const rim = (t: number): readonly [number, number] => { const e = Math.floor(t * 4) % 4, k = (t * 4 - e) * 2 - 1; return ([[k, 1], [1, -k], [-k, -1], [-1, k]] as const)[e]!; };
  const COUNT = 22;
  for (let i = 0; i < COUNT; i++) {
    const [x, y] = rim((i + 0.5) / COUNT), skew = 0.05 * Math.sin(i * 5.3), torn = x > 0.5 && y < -0.5;
    if (torn) continue; // hier ist der Faden gerissen
    const long = 0.16 * Math.sin(i * 2.7);
    dash(thread, place(x * (0.7 - long * 0.4) + skew * y, y * (0.8 - long * 0.3) + skew * x, 0.0027), place(x * 1.17, y * 1.11, 0.0004), 0.00092, place(x * 0.98 + skew * y * 0.5, y * 0.985 + skew * x * 0.5, 0.0078));
  }
  return [net, thread];
}

/** Die Reihe aus fünf Punkten, näher an der Mitte als im Entwurf: Dort verdeckt der Arm keinen. Jeder sitzt in einer flachen Fassung */
export function buildPoints(paint: { point: RGB; metal: RGB }): Net[] {
  const points = new Net("punkte", paint.point), rims = new Net("fassung", paint.metal);
  for (let i = 0; i < 5; i++) {
    const y = 1.1215, turn = turnOfX(-0.0212 - 0.0089 * i, y), at = vestAt(turn, y, 0.0006), n = vestAt(turn, y, 0.01).sub(at).normalize(), x = v3(0, 1, 0).cross(n).normalize(), up = n.clone().cross(x);
    const dome = (r: number, h: number, u: number) => at.clone().addScaledVector(x, Math.sin(u * TAU) * r).addScaledVector(up, Math.cos(u * TAU) * r).addScaledVector(n, h);
    points.grid(14, 6, (u, v) => { const a = (1 - v) * Math.PI * 0.5; return dome(0.0031 * Math.cos(a) + 1e-6, 0.0012 + 0.0029 * Math.sin(a), 1 - u); }, { closed: true });
    rims.grid(14, 4, (u, v) => { const [r, h] = ([[0.003, 0.0016], [0.0034, 0.0022], [0.004, 0.0019], [0.0043, 0.0008], [0.0043, -0.0004]] as const)[Math.round(v * 4)]!; return dome(r, h, 1 - u); }, { closed: true });
  }
  return [points, rims];
}
/** Kleine Plakette mit zwei Feldern */
export function buildBadge(paint: { metal: RGB; paper: RGB; field: RGB }): Net[] {
  const metal = new Net("plakettenrahmen", paint.metal), paper = new Net("plakettenfeld", paint.paper), field = new Net("plakette", paint.field), spot = patchOf([0.0335, 1.149], 0.03);
  const plate = (net: Net, [cx, cy]: readonly [number, number], [w, h]: readonly [number, number], lift: number, thick: number) => net.cloth(8, 8, (u, v) => spot(cx + (u * 2 - 1) * w, cy + (1 - v * 2) * h, lift), { thick, open: "ous" });
  // Die Platte hat runde Ecken wie der Rahmen, sonst schaut sie dahinter hervor
  metal.cloth(10, 10, (u, v) => { const a = u * 2 - 1, b = 1 - v * 2; return spot(a * 0.0069 * (1 - 0.2 * Math.abs(b) ** 7), b * 0.0097 * (1 - 0.14 * Math.abs(a) ** 7), 0.0024); }, { thick: 0.0022, open: "ous" });
  frame(metal, spot, [0.0074, 0.0102], 0.00085, 0.0026);
  plate(paper, [0, 0.0044], [0.005, 0.0035], 0.0033, 0.0011); plate(field, [0, -0.0046], [0.005, 0.0036], 0.0033, 0.0011);
  return [metal, paper, field];
}

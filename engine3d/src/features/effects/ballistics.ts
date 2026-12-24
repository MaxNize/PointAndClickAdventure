// Flugbahn mit Schwerkraft und Luftwiderstand als geschlossene Formel, dazu Aufprall auf waagerechte Flächen. Ohne
// three. Die Grafik rechnet dieselbe Formel im Vertex-Programm (`flight` in shading.ts). Ein Teilchen fliegt von
// Aufprall zu Aufprall, jeder Abschnitt beginnt mit eigener Lage und Geschwindigkeit. Trägt Funken, Glut, Wasser und
// Feuerwerk.

export type V3 = [number, number, number];
export type Air = {
  /** Beschleunigung nach oben in m/s², Schwerkraft ist negativ, Auftrieb positiv */
  lift: number;
  /** Luftwiderstand je Sekunde, größer 0 */
  drag: number;
};
/** Waagerechte Fläche, von oben hart. Ohne `x` und `z` unendlich weit. */
export type Surface = { y: number; x?: readonly [number, number]; z?: readonly [number, number] };
export type Bounce = {
  /** Anteil der senkrechten und der waagerechten Geschwindigkeit nach dem Aufprall */
  up: number; along: number;
  /** Höchstens so oft, danach bleibt es liegen */
  max: number;
};
/** Flugabschnitt ab `t` */
export type Leg = { t: number; p: V3; v: V3 };

export function positionAt({ p, v }: Leg, dt: number, { lift, drag }: Air): V3 {
  const f = (1 - Math.exp(-drag * dt)) / drag, end = lift / drag;
  return [p[0] + v[0] * f, p[1] + end * dt + (v[1] - end) * f, p[2] + v[2] * f];
}

export function velocityAt({ v }: Leg, dt: number, { lift, drag }: Air): V3 {
  const d = Math.exp(-drag * dt), end = lift / drag;
  return [v[0] * d, end + (v[1] - end) * d, v[2] * d];
}

const over = (s: Surface, p: V3) => (!s.x || (p[0] >= s.x[0] && p[0] <= s.x[1])) && (!s.z || (p[2] >= s.z[0] && p[2] <= s.z[1]));

/** Zeit bis zum ersten Aufprall von oben, höchstens `maxDt`. */
function impact(leg: Leg, air: Air, surfaces: readonly Surface[], maxDt: number): { dt: number; y: number } | undefined {
  if (air.lift >= 0) return undefined;
  const end = air.lift / air.drag;
  // Vor dem Scheitel fällt nichts. Danach sinkt die Höhe stetig, deshalb genügt Halbieren.
  const apex = leg.v[1] <= 0 ? 0 : Math.log((leg.v[1] - end) / -end) / air.drag;
  let best: { dt: number; y: number } | undefined;
  for (const s of surfaces) {
    const height = (dt: number) => positionAt(leg, dt, air)[1] - s.y;
    if (height(apex) <= 1e-5 || height(maxDt) > 0 || apex >= maxDt) continue;
    let a = apex, b = maxDt;
    for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (height(m) > 0) a = m; else b = m; }
    if (over(s, positionAt(leg, b, air)) && (!best || b < best.dt)) best = { dt: b, y: s.y };
  }
  return best;
}

/** Alle Abschnitte vom Start bis `until`. Der letzte endet mit dem Teilchen. */
export function flightLegs(start: Leg, until: number, air: Air, surfaces: readonly Surface[], bounce: Bounce, random: () => number = () => 0.5): Leg[] {
  const legs = [start];
  for (let n = 0; n < bounce.max; n++) {
    const leg = legs.at(-1)!, hit = impact(leg, air, surfaces, until - leg.t);
    if (!hit) break;
    const p = positionAt(leg, hit.dt, air), v = velocityAt(leg, hit.dt, air);
    // Der Boden ist rau: Richtung und Kraft streuen, die Energie wächst nie.
    const turn = (random() - 0.5) * 1.4, along = bounce.along * (0.6 + 0.4 * random()), up = bounce.up * (0.5 + 0.5 * random());
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    legs.push({ t: leg.t + hit.dt, p: [p[0], hit.y + 1e-4, p[2]], v: [(v[0] * c - v[2] * s) * along, -v[1] * up, (v[0] * s + v[2] * c) * along] });
  }
  return legs;
}

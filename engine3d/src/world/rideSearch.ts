// Suche nach dem ruhigsten Bogen eines Abschnitts der Türfahrt. Sie läuft beim Klick auf eine Tür im selben Bild wie das Spiel. Darum
// rechnet sie mit Zahlen statt mit Vektoren, rechnet alles nur einmal, was für jeden Bogen gleich ist, und hört auf, sobald ein Bogen
// nicht mehr der beste werden kann. `rideSearch.test.ts` begrenzt die Zahl der Proben.
import type { Vector3 } from "three";
import { bump, leg, quintic, type Leg, type Pose } from "./rideLegs.ts";

/** An so vielen Punkten, gleichmäßig über die Zeit, wird ein Bogen geprüft. */
export const SAMPLES = 40;
/** Ein Meter zu nah wiegt schwerer als jede Unruhe. */
const TROUBLE = 5000;
/** Schärfer (m/s²) beschleunigt keine Kamera, sonst ruckt es. Was darüber liegt, wiegt so schwer wie zu wenig Abstand. */
const MOST_PUSH = 20, HARSH = 200;

/** Der Abschnitt ohne Bogen. Ausweichen darf er entlang `along` und `right`, beide waagerecht, am weitesten bei `top` (rideLegs.ts). */
export type Stretch = { from: Pose; to: Pose; sec: number; top: number; door: "start" | "end"; along: Vector3; right: Vector3 };
/** So viele Meter fehlen an der Probe `i` am Ort x, y, z, 0 oder weniger heißt frei. */
export type Missing = (i: number, x: number, y: number, z: number) => number;
export type Found = { leg: Leg; cost: number; trouble: number; /** So viele Punkte hat die Suche angesehen. */ probes: number };

/** Erstes Raster der Bögen: entlang der Fahrt und zur Seite (m) */
const GRID = [-0.6, 0, 0.6].flatMap((along) => { const row: { along: number; aside: number }[] = []; for (let aside = -2.4; aside < 2.5; aside += 0.4) row.push({ along, aside }); return row; });
const AROUND = [-1, 0, 1].flatMap((along) => [-1, 0, 1].map((aside) => ({ along, aside })));

/** Eine Größe an jeder Probe, dazu ihre zweite Differenz (Beschleunigung mal Zeitschritt zum Quadrat) */
type Row = { at: Float64Array; push: Float64Array };
function rowOf(value: (s: number) => number): Row {
  const at = new Float64Array(SAMPLES + 1), push = new Float64Array(SAMPLES + 1);
  for (let i = 0; i <= SAMPLES; i++) at[i] = value(i / SAMPLES);
  for (let i = 1; i < SAMPLES; i++) push[i] = at[i - 1]! + at[i + 1]! - 2 * at[i]!;
  return { at, push };
}

/** Ausschlag des Bogens. Er hängt nur von `top` und der Seite der Tür ab. */
const bows = new Map<string, Row>();
function bowOf(top: number, door: "start" | "end"): Row {
  const key = `${top} ${door}`, known = bows.get(key);
  if (known) return known;
  const made = rowOf((s) => bump(door === "start" ? s : 1 - s, top));
  bows.set(key, made);
  return made;
}

/** Wie unruhig der Abschnitt mit einem Bogen ist, der waagerecht um `bx`, `bz` ausschlägt: im Mittel quadratisch in dessen Weite, die Summen genügen also für jeden. */
function unrest(x: Row, y: Row, z: Row, bow: Row, sec: number) {
  let base = 0, crossX = 0, crossZ = 0, square = 0;
  for (let i = 1; i < SAMPLES; i++) {
    const ax = x.push[i]!, ay = y.push[i]!, az = z.push[i]!, w = bow.push[i]!;
    base += ax * ax + ay * ay + az * az;
    crossX += ax * w;
    crossZ += az * w;
    square += w * w;
  }
  const unit = (SAMPLES / sec) ** 4;
  return {
    /** Mittlere Beschleunigung zum Quadrat */
    mean: (bx: number, bz: number) => ((base + 2 * (bx * crossX + bz * crossZ) + (bx * bx + bz * bz) * square) * unit) / (SAMPLES - 1),
    /** Beschleunigung (m/s²) an der Probe `i` */
    push(i: number, bx: number, bz: number) {
      const w = bow.push[i]!, ax = x.push[i]! + bx * w, ay = y.push[i]!, az = z.push[i]! + bz * w;
      return Math.sqrt((ax * ax + ay * ay + az * az) * unit);
    },
  };
}

/**
 * Größter Wert über alle Proben, mindestens 0, oder `undefined`, sobald er `limit` erreicht. Es beginnt dort, wo der letzte Bogen
 * gescheitert ist: Der nächste scheitert meist an derselben Stelle.
 */
function worstOf(value: (i: number, bx: number, bz: number) => number) {
  let hot = 0, probes = 0;
  return {
    get probes() { return probes; },
    find(bx: number, bz: number, limit: number): number | undefined {
      let most = 0;
      for (let k = 0; k <= SAMPLES; k++) {
        const i = (hot + k) % (SAMPLES + 1), v = value(i, bx, bz);
        probes++;
        if (v > most) most = v;
        if (most >= limit) { hot = i; return undefined; }
      }
      return most;
    },
  };
}

/** Sucht den ruhigsten Bogen, bei dem nichts zu nahe kommt: erst im Raster, dann feiner um den besten Fund. */
export function calmest(stretch: Stretch, missing: Missing): Found {
  const { from, to, sec, top, door, along: a, right: r } = stretch, way = quintic(from, to, sec), bow = bowOf(top, door);
  const x = rowOf((s) => way("x", s)), y = rowOf((s) => way("y", s)), z = rowOf((s) => way("z", s)), { mean, push } = unrest(x, y, z, bow, sec);
  const gap = worstOf((i, bx, bz) => missing(i, x.at[i]! + bx * bow.at[i]!, y.at[i]!, z.at[i]! + bz * bow.at[i]!)), jerk = worstOf(push);
  let best = { cost: Infinity, trouble: 0, along: 0, aside: 0 };
  const look = ({ along, aside }: { along: number; aside: number }) => {
    const bx = a.x * along + r.x * aside, bz = a.z * along + r.z * aside, calm = mean(bx, bz);
    if (calm >= best.cost) return;
    const most = gap.find(bx, bz, (best.cost - calm) / TROUBLE);
    if (most === undefined) return;
    const hardest = jerk.find(bx, bz, (best.cost - calm - most * TROUBLE) / HARSH + MOST_PUSH);
    if (hardest === undefined) return;
    const trouble = most * TROUBLE + HARSH * Math.max(0, hardest - MOST_PUSH), cost = trouble + calm;
    if (cost < best.cost) best = { cost, trouble, along, aside };
  };
  // Die ruhigsten zuerst: Ist einer davon frei, fallen alle übrigen ohne Probe weg.
  const calmness = ({ along, aside }: { along: number; aside: number }) => mean(a.x * along + r.x * aside, a.z * along + r.z * aside);
  GRID.map((at) => ({ at, calm: calmness(at) })).sort((p, q) => p.calm - q.calm).forEach(({ at }) => look(at));
  for (const step of [0.2, 0.1, 0.05]) {
    const { along, aside } = best;
    for (const d of AROUND) look({ along: along + d.along * step, aside: aside + d.aside * step });
  }
  const bend = a.clone().multiplyScalar(best.along).addScaledVector(r, best.aside);
  return { leg: leg(from, to, sec, bend, top, door), cost: best.cost, trouble: best.trouble, probes: SAMPLES + 1 + gap.probes + jerk.probes };
}

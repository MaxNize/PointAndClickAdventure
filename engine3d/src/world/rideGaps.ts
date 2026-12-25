// Was der Kamera auf der Türfahrt im Weg steht: Wände des Saals und der offene Flügel, waagerecht gemessen.
import { Vector3 } from "three";
import { DOOR_SIZE, type Door } from "./doors.ts";
import { SAMPLES, type Missing, type Stretch } from "./rideSearch.ts";
import type { AxisOf } from "./rideWalk.ts";
import { METERS_PER_UNIT } from "./roomFrame.ts";
import type { TransitEnds } from "./transitPath.ts";

/** So viel Abstand hält die Kamera waagerecht (m) zu jeder Figur. Gemessen im Spiel sind es überall mindestens 0,9. */
export const CLEARANCE = 0.93;
/** Zur eigenen Figur: Sie geht zur Seite, und neben mancher Tür steht gleich dahinter eine Säule. */
export const OWN_CLEARANCE = 0.75, AHEAD_CLEARANCE = 1;

/** So viel Abstand soll die Kamera waagerecht halten (m), dazu `CLEARANCE` zu jeder Figur: zu den Saalwänden mit ihren Vorhängen und Pfeilern, zum offenen Flügel, zu schmalen Dingen wie der Vorhangkordel */
const WALL_GAP = 0.8, LEAF_GAP = 0.4, POST_GAP = 0.44;
/** Türen mit `side`: So weit vor ihnen steht der Brunnen im geraden Weg. Die Kamera kommt auf der anderen Seite an ihm vorbei, so weit neben der Achse. */
const FOUNTAIN = { from: 4.6, to: 6.2, aside: 0.8 } as const;

/** Waagerechter Abstand (m) eines Punktes der Welt */
type Gap = (x: number, z: number) => number;

/** Abstand zu den Wänden des Saals. Die offene Seite, vor der die Kamera steht, zählt nicht, die Türwand erst neben der Tür. */
function wallGap({ hall, door, from, viewFrom, viewTo }: TransitEnds): Gap {
  if (!hall) return () => Infinity;
  const { into } = door, view = (door.back === from ? viewFrom : viewTo).position, back = door.position.clone().addScaledVector(into, DOOR_SIZE.wall);
  // Der Abstand zu einer Wand ist linear im Ort. Drei Punkte legen ihn fest, danach genügen zwei Multiplikationen.
  const planes = hall.edges.map((e) => {
    const at = (x: number, z: number) => { const [u, v] = hall.toPlan(new Vector3(x, 0, z)); return ((e.d - e.nx * u - e.ny * v) / Math.hypot(e.nx, e.ny)) * METERS_PER_UNIT; };
    const c = at(0, 0), gx = at(1, 0) - c, gz = at(0, 1) - c;
    return { c, gx, gz, own: Math.abs(c + gx * back.x + gz * back.z) < 0.5 };
  }).filter(({ c, gx, gz }) => c + gx * view.x + gz * view.z > 0);
  return (x, z) => {
    const wx = x - back.x, wz = z - back.z, depth = wx * into.x + wz * into.z;
    if (depth < 0) return Infinity; // Vor der Tür ist die Kamera noch im anderen Raum.
    const atDoor = wx * wx + wz * wz - depth * depth < 1.2 ** 2;
    let least = Infinity;
    for (const { c, gx, gz, own } of planes) if (!own || !atDoor) least = Math.min(least, c + gx * x + gz * z);
    return least;
  };
}

/** Waagerechter Abstand zum ganz offenen Flügel. Er schlägt nach vorn auf, die Angel sitzt an der Kante der Öffnung. */
function leafGap({ position, into, leaf }: Door): Gap {
  const across = new Vector3(-into.z, 0, into.x), turn = (Math.abs(leaf) * Math.PI) / 180, side = Math.sign(leaf), { width } = DOOR_SIZE;
  const hinge = position.clone().addScaledVector(across, (side * width) / 2), reach = across.multiplyScalar(-side * Math.cos(turn)).addScaledVector(into, -Math.sin(turn));
  return (x, z) => {
    const dx = x - hinge.x, dz = z - hinge.z, k = Math.min(width, Math.max(0, dx * reach.x + dz * reach.z));
    return Math.sqrt((dx - reach.x * k) ** 2 + (dz - reach.z * k) ** 2);
  };
}

/** Waagerechter Abstand zum nächsten dieser Punkte */
function nearestOf(points: readonly Vector3[]): Gap {
  const flat = points.map(({ x, z }) => ({ x, z }));
  return (x, z) => {
    let least = Infinity;
    for (const p of flat) least = Math.min(least, (p.x - x) ** 2 + (p.z - z) ** 2);
    return Math.sqrt(least);
  };
}

/** Lios Weg, soweit die Kamera ihm ausweicht: sein Ort nach `t` Sekunden und der Abstand, den er braucht */
type Company = { plan(t: number): { x: number; z: number }; clearance: number };

/** Was der Kamera auf einem Abschnitt fehlt, der nach `offset` Sekunden beginnt. Die Spielfigur geht dabei. */
export function obstacles(ends: TransitEnds, { inward, front, axis: { right } }: AxisOf, walk: Company): (offset: number, stretch: Stretch) => Missing {
  const { door, figures = [], posts = [] } = ends, wall = wallGap(ends), leaf = leafGap(door), figure = nearestOf(figures), post = nearestOf(posts), given = inward ? door.side : -door.side;
  return (offset, { from: { position: a }, to: { position: b }, sec }) => {
    const own = Array.from({ length: SAMPLES + 1 }, (_, i) => walk.plan(offset + (i / SAMPLES) * sec)), [atA, atB] = [wall(a.x, a.z), wall(b.x, b.z)];
    const reach = (p: Vector3, x: number, y: number, z: number) => Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2) / 2;
    return (i, x, y, z) => {
      const lio = own[i]!, side = wall(x, z);
      let most = Math.max(walk.clearance - Math.sqrt((lio.x - x) ** 2 + (lio.z - z) ** 2), CLEARANCE - figure(x, z), POST_GAP - post(x, z), LEAF_GAP - leaf(x, z));
      // Steht eine Ansicht selbst nah an der Wand, zählt dort erst, was noch näher kommt. Sonst verdeckte das jede zu nahe Figur.
      if (side < WALL_GAP) most = Math.max(most, Math.min(WALL_GAP, atA + reach(a, x, y, z), atB + reach(b, x, y, z)) - side);
      const vx = x - front.x, vz = z - front.z, ahead = -(vx * door.into.x + vz * door.into.z);
      return given && ahead > FOUNTAIN.from && ahead < FOUNTAIN.to ? Math.max(most, FOUNTAIN.aside + (vx * right.x + vz * right.z) * given) : most;
    };
  };
}

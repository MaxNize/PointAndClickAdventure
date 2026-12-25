// Haut der Akademie: aus welchem Stoff jedes Bauteil ist und wie dessen Muster darauf liegt. Das Muster selbst steht in courses.ts,
// gerechnet wird es in wall.ts. `look`: x = Stoff, y = Dunst davor, z und w = Lage in Metern, waagrecht um den Bau und nach oben.
import { Vector3, type BufferGeometry } from "three/webgpu";
import type { V3 } from "../plan.ts";
import { dress, SOLID, WALL } from "../shapes.ts";

/** Stein je Bauzeit. Weiter hinten steht mehr Abendluft davor. */
export const STONE = { keep: "#24161b", gothic: "#1b1015", copper: "#2f1a17", brick: "#2b1613", roof: "#150c11", rock: "#160d10", second: "#38222a", third: "#573432", last: "#7a4a3e" } as const;
/** Lagen der Musterkarte */
export const LAYER = { quader: 0, ziegel: 1, schiefer: 2, kupfer: 3, fels: 4, holz: 5, eisen: 6 } as const;
export type Layer = (typeof LAYER)[keyof typeof LAYER];
/** Schritt in `look.x` von Stoff zu Stoff */
export const STEP = 0.01;
/** So weit (in Schritten) liegt `look.x` höher, wenn die Fläche eine schmale Seite ist: Pfeiler, Gesims, Zinne. Aus der Ferne ist sie dünner als ein Bildpunkt. */
export const SLIM = 0.3;
/** Bis zu dieser Breite (m) gilt eine Seite als schmal. */
const NARROW = 2.6;

type Skin = { wall: Layer; roof: Layer; haze: number };
const front = (wall: Layer): Skin => ({ wall, roof: wall, haze: 0 }), rear = (haze: number): Skin => ({ wall: LAYER.quader, roof: LAYER.schiefer, haze });
const SKINS: Readonly<Record<string, Skin>> = {
  [STONE.keep]: front(LAYER.quader), [STONE.gothic]: front(LAYER.quader), [STONE.brick]: front(LAYER.ziegel), [STONE.roof]: front(LAYER.schiefer), [STONE.copper]: front(LAYER.kupfer), [STONE.rock]: front(LAYER.fels),
  [STONE.second]: rear(0.3), [STONE.third]: rear(0.55), [STONE.last]: rear(0.8),
};

type Spots = readonly [Vector3, Vector3, Vector3];
/** Lage der drei Ecken eines Dreiecks im Muster */
export type Lay = (corners: Spots, normal: Vector3) => readonly (readonly [number, number])[];
const UP = new Vector3(0, 1, 0), side = new Vector3(), rise = new Vector3();
/** Ebene Wand oder Dachfläche: waagrecht quer zum Blick, dazu die Falllinie hinauf */
export const flat: Lay = (corners, normal) => {
  if (Math.abs(normal.y) > 0.97) return corners.map((p) => [p.x, p.z] as const);
  side.crossVectors(UP, normal).normalize(); rise.crossVectors(normal, side);
  return corners.map((p) => [p.dot(side), p.dot(rise)] as const);
};
/** Rund um eine senkrechte Achse. Die Naht liegt hinten. An der Spitze eines Helms gilt der Winkel der Ecken darunter. */
export const around = ([cx, , cz]: V3): Lay => (corners, normal) => {
  if (Math.abs(normal.y) > 0.97) return flat(corners, normal);
  const far = corners.map((p) => Math.hypot(p.x - cx, p.z - cz)), widest = far.indexOf(Math.max(...far)), turn = (i: number) => Math.atan2(corners[i]!.x - cx, corners[i]!.z - cz), first = turn(widest);
  return corners.map((p, i) => {
    let a = far[i]! < 0.12 ? first : turn(i);
    if (a - first > Math.PI) a -= 2 * Math.PI; else if (first - a > Math.PI) a += 2 * Math.PI;
    return [a * far[i]!, p.y - far[i]! * 0.5] as const;
  });
};

/** Zuschlag zu `look.x` für Seiten quer zur Front, die so schmal sind, dass ein heller Streifen darauf im Schwenk in jedem Bild anders zerfiele. Nur an Mauern, nie an Dach, Rohr oder Turm */
const walled = (wall: Layer, lay: Lay, roof: boolean) => lay === flat && !roof && wall <= LAYER.ziegel;
function slim(normal: Vector3, laid: ReturnType<Lay>): number {
  const across = laid.map(([u]) => u);
  return Math.abs(normal.x) > 0.7 && Math.max(...across) - Math.min(...across) < NARROW ? SLIM * STEP : 0;
}

/** Färbt ein Bauteil. Farben der Akademie bekommen ihren Stoff samt Lage, alle anderen bleiben glatt. */
export function clad(source: BufferGeometry, color: string, lay: Lay, roof = false): BufferGeometry {
  const skin = SKINS[color], g = dress(source, color, skin ? WALL + STEP * (roof ? skin.roof : skin.wall) : SOLID, skin?.haze ?? 0);
  if (!skin) return g;
  // Die Giebelwand unter dem Dach ist gemauert.
  const gable = (m: Vector3) => roof && skin.roof === LAYER.schiefer && lay === flat && Math.abs(m.y) < 0.05;
  const edged = walled(skin.wall, lay, roof) ? slim : () => 0;
  const { position, look } = g.attributes, spots: Spots = [new Vector3(), new Vector3(), new Vector3()], a = new Vector3(), n = new Vector3();
  for (let i = 0; i < position!.count; i += 3) {
    spots.forEach((p, k) => p.fromBufferAttribute(position!, i + k));
    n.subVectors(spots[1], spots[0]).cross(a.subVectors(spots[2], spots[0])).normalize();
    const laid = lay(spots, n), kind = (gable(n) ? WALL + STEP * LAYER.quader : look!.getX(i)) + edged(n, laid);
    laid.forEach(([u, v], k) => { look!.setX(i + k, kind); look!.setZ(i + k, u); look!.setW(i + k, v); });
  }
  return g;
}

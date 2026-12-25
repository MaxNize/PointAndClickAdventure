// Welche Kacheln Gras im Bild sind und wie viele Halme jede bekommt, ohne Grafikkarte. Das Eckenprogramm (grass.ts) lässt Halme mit
// dem Abstand schrumpfen, jenseits von `shareAt` sind sie weg. Je schmaler die Stufen, desto weniger Verschwundene werden gerechnet.
import { Box3, DataUtils, Frustum, Matrix4, Vector3, type DataTexture, type PerspectiveCamera } from "three/webgpu";
import { FIELD, heightAt, turfAt } from "./plan.ts";

export const TILE = 4, FULL = 2200, MOST = 900;
export const NEAR = 5.5, FALL = 1.32, LEAST = 0.012;
export const shareAt = (m: number) => Math.min(1, Math.max(LEAST, (NEAR / Math.max(m, NEAR)) ** FALL));
const ZOOM = Math.tan((17 * Math.PI) / 180);

/** Halme bis zu dieser Höhe der Karte (m) sind mit vier Abschnitten rund genug, sobald sie weiter weg sind als `LOW_FROM`: Die Sehne weicht dort um weniger als einen Bildpunkt vom Bogen ab. */
const LOW = 0.1, LOW_FROM = 2;
type Level = { /** Abstand bei 34° Bildwinkel (m) */ from: number; to: number; segments: number; /** Nur kurzer Rasen */ low: boolean };
const steps = (segments: number, low: boolean, ...edges: number[]): Level[] => edges.slice(1).map((to, i) => ({ from: edges[i]!, to, segments, low }));
export const LEVELS: readonly Level[] = [
  ...steps(7, false, 0, NEAR, 6.2, 7), ...steps(4, true, LOW_FROM, NEAR, 7),
  ...steps(4, false, 7, 8, 9.5, 11.5, 13.5, 16), ...steps(2, false, 16, 19, 23, 27, 33, 40), ...steps(1, false, 40, 50, 70, 400),
];
export const bladesOf = ({ from }: Level) => Math.ceil(FULL * shareAt(from));
/** Nummer der Stufe. `low`: Kachel mit kurzem Rasen */
export function levelOf(m: number, low: boolean): number {
  const fits = (short: boolean) => LEVELS.findIndex((l) => l.low === short && m >= l.from && m < l.to), own = low ? fits(true) : -1, any = own < 0 ? fits(false) : own;
  return any < 0 ? LEVELS.length - 1 : any;
}

/** `low`: Hier wächst nur kurzer Rasen */
export type Tile = { x: number; z: number; low: boolean; box: Box3 };
/** Höchster Rasen der Karte im Umkreis der Kachel, samt Halmen, die über ihren Rand stehen */
function tallest({ image }: DataTexture, x: number, z: number): number {
  const { data, width: w, height: h } = image as { data: Uint16Array; width: number; height: number }, cell = (v: number, size: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor((v / size) * n)));
  let most = 0;
  for (let j = cell(z - 1 - FIELD.z, FIELD.depth, h); j <= cell(z + TILE + 1 - FIELD.z, FIELD.depth, h); j++) for (let i = cell(x - 1 - FIELD.x, FIELD.width, w); i <= cell(x + TILE + 1 - FIELD.x, FIELD.width, w); i++) most = Math.max(most, data[(j * w + i) * 4 + 1]!);
  return DataUtils.fromHalfFloat(most); // Halbe Zahlen über 0 sind geordnet wie ihre Bits.
}
export function tiles(ground: DataTexture): Tile[] {
  const found: Tile[] = [], third = [0, 0.5, 1];
  for (let x = FIELD.x + TILE; x < FIELD.x + FIELD.width - TILE; x += TILE) for (let z = FIELD.z + TILE; z < FIELD.z + FIELD.depth - TILE; z += TILE) {
    const highs = third.flatMap((a) => third.map((b) => heightAt(x + a * TILE, z + b * TILE))), turf = Math.max(...third.flatMap((a) => third.map((b) => turfAt(x + a * TILE, z + b * TILE, 9))));
    if (turf > 0.02) found.push({ x, z, low: tallest(ground, x, z) < LOW, box: new Box3(new Vector3(x - 0.5, Math.min(...highs) - 0.2, z - 0.5), new Vector3(x + TILE + 0.5, Math.max(...highs) + turf * 1.5, z + TILE + 0.5)) });
  }
  return found;
}

export type Seen = { tile: Tile; id: number; level: number };
/** Kacheln im Bild, nach Stufen geordnet, darin von vorn nach hinten. `zoom`: Bildwinkel gegen 34° */
export function createLawn(all: readonly Tile[]) {
  const frustum = new Frustum(), matrix = new Matrix4();
  return (camera: PerspectiveCamera): { zoom: number; seen: Seen[] } => {
    const zoom = Math.tan((camera.fov * Math.PI) / 360) / ZOOM;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()), camera.coordinateSystem);
    const near = all.flatMap((tile, id) => (frustum.intersectsBox(tile.box) ? [{ tile, id, m: tile.box.distanceToPoint(camera.position) * zoom }] : [])).sort((a, b) => a.m - b.m).slice(0, MOST);
    return { zoom, seen: near.map(({ tile, id, m }) => ({ tile, id, level: levelOf(m, tile.low) })).sort((a, b) => a.level - b.level) };
  };
}

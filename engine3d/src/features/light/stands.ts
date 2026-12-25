// Eine Sonne in mehreren Ständen: das Hauptlicht und Partnerinnen (`with`) mit eigenem Ort. Der Spielstand schaltet immer genau
// einen Stand an. Dazwischen gleitet die Richtung, und Farbe und Stärke mischen sich nach denselben Anteilen, die Summe bleibt 1.
// Eine Partnerin ohne eigenen Ort (die Dämmerung) scheint vom Hauptlicht aus: Erst geht die Sonne aus, dann springt der dunkle Platz
// dorthin, dann geht sie an. Solange die Sonne ausgeht, bleibt sie stehen. So sieht es nach dem Laden genauso aus wie im Spiel.
import { MathUtils, Vector3 } from "three/webgpu";
import type { RoomDrives } from "../../world/drives.ts";
import { isStand, partnerOf } from "./shared.ts";
import type { LightSpec, RoomLight, V3 } from "./values.ts";

type Drives = Pick<RoomDrives, "lightLevel">;
type Lights = Pick<RoomLight, "lights">;

/** Unter dieser Summe geht die Sonne aus. Beim Gleiten fällt sie nie so tief, auch nicht mit drei Ständen zugleich. */
const FAINT = 0.25;
/** So weit darf eine Lampe mit `seat` angehen, bis die andere am Platz ganz aus ist (levels.ts). */
export const HANDOVER = 0.2;
/** Dasselbe für die Partnerin ohne Ort nach der Sonne. Später, denn eine untergehende Sonne soll weich ausgehen. */
export const SUNSET = 0.5;

/** Hauptlicht mit Ständen, zu dem diese Lampe gehört, als Stand oder als Partnerin ohne Ort */
export function sunOf({ lights }: Lights, { name }: Pick<LightSpec, "name">): LightSpec | undefined {
  const own = lights.find((l) => l.name === name), host = own && lights.find((l) => l.name === (partnerOf(own) ?? name));
  return host && lights.some((l) => isStand(l) && partnerOf(l) === host.name) ? host : undefined;
}
const belongs = (l: LightSpec, host: LightSpec) => l.name === host.name || (isStand(l) && partnerOf(l) === host.name);

/** Pegel einer Lampe, die zu einer Sonne mit Ständen gehört (`host` aus `sunOf`) */
export function standLevel({ lights }: Lights, drives: Drives, host: LightSpec, name: string): number {
  let sum = 0, other = 0, own = drives.lightLevel(name), stand = false;
  for (const l of lights) {
    if (belongs(l, host)) { sum += drives.lightLevel(l.name); stand ||= l.name === name; } else if (partnerOf(l) === host.name) other = Math.max(other, drives.lightLevel(l.name));
  }
  if (!stand) return Math.max(0, own - SUNSET) / (1 - SUNSET);
  own = sum > 0 ? own / sum : 0;
  return own * Math.min(1, sum / FAINT) * (1 - MathUtils.smoothstep(other, 0, SUNSET));
}

/** Pegel aller Stände derselben Sonne in der Schicht dieses Stands. Teilen sich zwei eine, wird sie auf dem Weg vom einen zum anderen nicht dunkler. */
export function sharedStands(values: Lights, drives: Drives, l: LightSpec): number | undefined {
  const host = sunOf(values, l);
  return host && belongs(l, host) ? values.lights.reduce((sum, s) => (s.layer === l.layer && belongs(s, host) ? sum + standLevel(values, drives, host, s.name) : sum), 0) : undefined;
}

type Way = { up: number; around: number; far: number };
/** Höhe über dem Horizont und Seitenwinkel, beide im Bogenmaß, dazu der Abstand */
export function wayOf(position: V3, target: V3 = [position[0], 0, position[2]]): Way {
  const [x, y, z] = position.map((v, i) => v - target[i]!) as [number, number, number], far = Math.hypot(x, y, z);
  return { up: Math.asin(y / far), around: Math.atan2(x, z), far };
}

/** Wie weit die Dämmerung ist: Pegel der hellsten Partnerin ohne eigenen Ort */
const nightLevel = ({ lights }: Lights, drives: Drives, host: LightSpec) => Math.max(0, ...lights.filter((l) => partnerOf(l) === host.name && !isStand(l)).map((l) => drives.lightLevel(l.name)));

/**
 * Ort und Ziel der Sonne nach den Anteilen ihrer Stände. Gemischt werden die Winkel, nicht die Orte: Sinkt der Stand, sinkt sie
 * in jeder Zwischenlage. Der Abstand ist immer der des Hauptlichts, sonst wanderte der Raum aus der Schattenkamera.
 * `false`: Sie bleibt, wo sie ist, weil kein Stand an ist oder weil sie gerade ausgeht. Dabei verlöschen die Stände verschieden
 * schnell, die Anteile kippten sonst zum höheren Stand zurück. Steht sie am dunklen Platz (`at` ist der Ort des Hauptlichts), gilt
 * das nicht: Beim Laden und auf dem Rückweg aus der Dämmerung nimmt sie ihren Ort ein, bevor sie wieder hell ist.
 */
export function standPlace({ lights }: Lights, drives: Drives, host: LightSpec, out: { position: Vector3; target: Vector3 }, /** Wo sie gerade steht */ at: Vector3): boolean {
  const base = wayOf(host.position, host.target), night = nightLevel({ lights }, drives, host);
  // Scheint die Partnerin ohne Ort, ist die Sonne schon aus: Der dunkle Platz springt zurück, von dort ist ihr Licht gebacken.
  if (night >= SUNSET) {
    out.position.set(...host.position); out.target.set(...(host.target ?? [host.position[0], 0, host.position[2]]));
    return true;
  }
  if (night > 0 && at.distanceToSquared(new Vector3(...host.position)) > 1e-10) return false;
  let sum = 0, up = 0, around = 0, x = 0, y = 0, z = 0;
  for (const l of lights) {
    const share = belongs(l, host) ? drives.lightLevel(l.name) : 0;
    if (share <= 0) continue;
    const way = wayOf(l.position, l.target), [tx, ty, tz] = l.target ?? [l.position[0], 0, l.position[2]];
    // Kürzester Weg herum, auch über ±180° hinweg
    const turn = MathUtils.euclideanModulo(way.around - base.around + Math.PI, 2 * Math.PI) - Math.PI;
    sum += share; up += share * way.up; around += share * turn; x += share * tx; y += share * ty; z += share * tz;
  }
  if (sum <= 0) return false;
  up /= sum; around = base.around + around / sum;
  out.target.set(x, y, z).divideScalar(sum);
  out.position.set(Math.sin(around) * Math.cos(up), Math.sin(up), Math.cos(around) * Math.cos(up)).multiplyScalar(base.far).add(out.target);
  return true;
}

// Schnee auf dem Dach der Pförtnerluke: eine Haube aus einem Stück, ungleich dick. An der Traufe hängt sie in Lappen über und rollt sich
// darunter ein, rechts ist sie schon ein Stück abgerutscht.
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { HIGH } from "../tore-luke/index.ts";
import { smooth } from "./drift.ts";
import { ease } from "./heights.ts";

/** Dach der Luke im Raum: Mitte, halbe Breite des Schnees, Neigung, Länge der Schräge bis zur Traufe */
const ROOF = { x: 11.2, half: 0.497, tilt: (38 * Math.PI) / 180, long: 0.385, top: HIGH + 0.318, z: 0.028 } as const;
/** Teilung quer, längs über den Rücken und um den Wulst an der Traufe */
const ACROSS = 64, DOWN = 12, LIP = 7;

/** Dicke und Überhang (m) an der Stelle `u`, -1 links bis 1 rechts */
export function capAt(u: number, noise: Kit["noise"]): { thick: number; over: number } {
  const slid = Math.exp(-(((u - 0.52) / 0.24) ** 2)), end = Math.sqrt(Math.max(0, 1 - (Math.max(0, Math.abs(u) - 0.72) / 0.28) ** 2));
  return { thick: 0.036 + (0.018 + 0.05 * ease(0.3, 0.7, noise(u * 1.9, 3, 1, 5))) * (1 - 0.45 * slid) * end, over: 0.012 + (0.05 * noise(u * 1.3, 5, 2, 9) + 0.035 * noise(u * 4.3, 2, 6, 4) + 0.03 * slid) * end };
}

export function roofCap(kit: Kit): BufferGeometry {
  const { noise } = kit, points: V3[] = [], colors: number[] = [], index: number[] = [], row = DOWN + LIP + 2, [c, s] = [Math.cos(ROOF.tilt), Math.sin(ROOF.tilt)];
  for (let i = 0; i <= ACROSS; i++) {
    const u = (2 * i) / ACROSS - 1, { thick, over } = capAt(u, noise), long = ROOF.long + over;
    /** `along` die Schräge hinab, `high` darüber. Was über die Traufe ragt, sackt durch. */
    const put = (along: number, high: number, ao: number, tone: number) => { const x = ROOF.x + u * (ROOF.half + 0.03 * (noise(along * 6, u, 2, 5) - 0.7) + 0.1 * Math.min(0, along - 0.12)); const sag = 2.2 * Math.max(0, along - ROOF.long + 0.04) ** 2; points.push([x, ROOF.top - along * s + high * c - sag, ROOF.z + along * c + high * s]); colors.push(ao, 0, 0.57, tone); };
    const deep = (t: number) => thick * (0.62 + 0.38 * t + 0.34 * (noise(u * 3.5, t * 2.6, 4, 6) - 0.5)), end = deep(1);
    for (let k = 0; k <= DOWN; k++) { const t = k / DOWN, h = deep(t); put(t * (long - end / 2), h + 0.022 * Math.exp(-((t / 0.16) ** 2)), 1, 0.5 + 0.22 * ease(0.03, 0.1, h) + 0.2 * (noise(u * 4.5, t * 3, 7, 2) - 0.5)); }
    for (let k = 1; k <= LIP; k++) { const a = (Math.PI * k) / LIP; put(long - end / 2 + (end / 2) * Math.sin(a), end / 2 + (end / 2) * Math.cos(a), 0.9 - 0.55 * (k / LIP), 0.52 - 0.34 * (k / LIP)); }
    put(ROOF.long - 0.05, -0.012, 0.3, 0.12);
  }
  for (let i = 0; i < ACROSS; i++) for (let k = 0; k < row - 1; k++) { const p = i * row + k; index.push(p, p + 1, p + row + 1, p, p + row + 1, p + row); }
  return smooth(points, colors, index);
}

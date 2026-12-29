// Übersetzt grundriss.json in die Sprache von world3d. Nur für Prüfungen und Werkzeuge: Sie halten base.json und
// Grundriss deckungsgleich. Das Spiel liest base.json.
import json from "../../tools/content3d/grundriss.json" with { type: "json" };
import type { Point } from "@engine/core/schema/index.ts";
import type { DoorDef, Room3D, Vec3 } from "./schema.ts";
import { annexAt } from "./roomShape.ts";
import type { StandardView } from "./standardView.ts";

/** `[x0, x1, y0, y1, hUnten, hOben]`: Einheiten, Höhen in cm. `drehung`: Grad um die Mitte, von oben im Uhrzeigersinn */
export type PlanBox = { box: number[]; drehung?: number };
type Stand = { walkTo: Point };
type PlanCamera = { position: Vec3; target: Vec3; fov: number; folgen: { mitte: number; totzone: number; faktor: number; vor?: { ab: number; faktor: number; blick?: true } } };
/** Höhen der Öffnung in cm, `gieren` ist die Drehgrenze in Grad */
type PlanAnnex = { flaeche: Point[]; hoehe_cm: number; oeffnung: { von: Point; bis: Point; h: [number, number] }; gieren?: number; ansicht: string; kamera: PlanCamera };
type Slope = { flaeche?: Point[]; h?: number; von?: { y: number; h: number }; bis?: { y: number; h: number }; stufen?: number };
export type PlanRoom = {
  hoehe_cm: number;
  rahmen: { position: Vec3; rotationY: number; umriss: Point[]; boden?: Slope[] };
  kamera: PlanCamera;
  anbau?: Record<string, PlanAnnex>;
  walkable: { outer: Point[]; holes?: Point[][] };
  hotspots: Record<string, PlanBox & Stand & { facing: string }>;
  items: Record<string, PlanBox & Stand & { at: Point }>;
  characters: Record<string, Stand & { at: Point; breite_cm: number; hoehe_cm: number }>;
  objekte: Record<string, number[] | PlanBox>;
};
const NOT_ROOMS = ["einheit", "tueren", "sequenzen", "runden"];
export const PLAN = Object.fromEntries(Object.entries(json).filter(([k]) => !NOT_ROOMS.includes(k))) as unknown as Record<string, PlanRoom>;
export const SEQUENCES = json.sequenzen as unknown as Record<string, { raum: string; walkTo: Point[] }>;

export const planBox = (b: number[] | PlanBox): PlanBox => (Array.isArray(b) ? { box: b } : b);
/** Größe einer Figur, ein Kasten um ihren Fußpunkt. `width` und `depth` in cm. */
export const figureBox = ([x, y]: Point, width: number, height: number, floor = 0, depth = 30): PlanBox =>
  ({ box: [x - width, x + width, y - depth, y + depth, floor * 100, floor * 100 + height] });

/** Acht Ecken in raumlokalen Metern */
export function boxCorners({ box, drehung = 0 }: PlanBox): Vec3[] {
  const [x0, x1, y0, y1, h0, h1] = box as [number, number, number, number, number, number], a = (drehung * Math.PI) / 180;
  const [cx, cy, c, s] = [(x0 + x1) / 2, (y0 + y1) / 2, Math.cos(a), Math.sin(a)];
  return [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [h0, h1].map((h): Vec3 =>
    [(cx + (x - cx) * c - (y - cy) * s) * 0.005, h / 100, (cy + (x - cx) * s + (y - cy) * c) * 0.005])));
}

/** Liegt der Punkt (x, y in Einheiten, Höhe in cm) im Kasten oder höchstens `margin` cm daneben? */
export function insideBox({ box, drehung = 0 }: PlanBox, [x, y, h]: readonly [number, number, number], margin = 0): boolean {
  const [x0, x1, y0, y1, h0, h1] = box as [number, number, number, number, number, number], a = (drehung * Math.PI) / 180;
  const [dx, dy] = [x - (x0 + x1) / 2, y - (y0 + y1) / 2], [u, v] = [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)];
  return Math.abs(u) <= (x1 - x0) / 2 + 2 * margin && Math.abs(v) <= (y1 - y0) / 2 + 2 * margin && h >= h0 - margin && h <= h1 + margin;
}

/** `frame` für base.json */
export function planFrame({ hoehe_cm, rahmen }: PlanRoom): Room3D["frame"] {
  const floor = rahmen.boden?.map(({ flaeche, h, von, bis, stufen }) =>
    ({ ...(flaeche && { area: flaeche }), ...(h !== undefined && { h }), ...(von && { from: von }), ...(bis && { to: bis }), ...(stufen && { steps: stufen }) }));
  return { position: rahmen.position, rotationY: rahmen.rotationY, height: hoehe_cm / 100, outline: rahmen.umriss, ...(floor && { floor }) };
}

/** `cameras.standard` für base.json */
export function planView({ kamera: { position, target, fov, folgen: f } }: Pick<PlanRoom, "kamera">): StandardView {
  return { position, target, fov, follow: { center: f.mitte, deadZone: f.totzone, factor: f.faktor, ...(f.vor && { ahead: { from: (f.vor.ab * 5) / 1000, factor: f.vor.faktor, ...(f.vor.blick && { target: true }) } }) } };
}

/** `annex` für base.json, ohne Anbau `undefined` */
export function planAnnex({ anbau }: PlanRoom): Room3D["annex"] {
  return anbau && Object.fromEntries(Object.entries(anbau).map(([name, { flaeche, hoehe_cm, oeffnung: { von, bis, h }, gieren, ansicht }]) =>
    [name, { area: flaeche, height: hoehe_cm / 100, opening: { from: von, to: bis, h: [h[0] / 100, h[1] / 100] }, camera: ansicht, ...(gieren && { yaw: gieren }) }]));
}

/** Ansicht am Ort `p`, wie `viewAt`: im Anbau dessen eigene */
export function planViewAt(plan: PlanRoom, p: Point): StandardView {
  const name = annexAt(planAnnex(plan), p);
  return planView(name === undefined ? plan : plan.anbau![name]!);
}

type PlanDoor = { offen: boolean; seite: -1 | 0 | 1; fluegel: number; platz: Record<string, { at: Point; rotationY: number }> } & Record<string, unknown>;
const DOORS = json.tueren as unknown as Record<string, PlanDoor>;

/** Türen eines Raums: `doors` und die Lage ihrer Assets für base.json. `seite` steht nur im Raum, den der Grundriss zuerst nennt. */
export function planDoors(id: string): { hotspot: string; def: DoorDef; at: Point; rotationY: number }[] {
  return Object.entries(DOORS).filter(([, d]) => d.platz[id]).map(([asset, d]) => {
    const first = Object.keys(d.platz)[0] === id;
    return { hotspot: d[id] as string, def: { asset, leaf: d.fluegel, ...(d.offen && { open: true }), ...(first && d.seite && { side: d.seite }) }, ...d.platz[id]! };
  });
}

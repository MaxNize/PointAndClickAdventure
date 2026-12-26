// Graukästen aus base.json (`grey` am Asset): stehen, drehen und klicken sich wie die GLB, die später an ihre Stelle tritt.
// Räume, die ihre Kästen noch im Code haben (greybox.ts), bauen sie weiter von dort.
import { BoxGeometry, Euler, Group, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Point, Room } from "@engine/core/schema/index.ts";
import { buildGreyAsset, buildParts, TARGET_PADDING, targetBody, type GreyAsset } from "./greyAsset.ts";
import { ASSET_BOXES } from "./greybox.ts";
import type { GreyKit, Paint } from "./greyKit.ts";
import { greyName } from "./greyNames.ts";
import type { GreyData } from "./greySchema.ts";
import { floorHeight, METERS_PER_UNIT } from "./roomShape.ts";
import type { AssetPlacement, Room3D } from "./schema.ts";

/** Ding mit Oberkante über dieser Höhe (m über dem Boden) ist keine Ablage: Eine Lampe hängt über dem Tisch, nichts liegt auf ihr. */
const REACH = 2;

type Hotspots = Room["hotspots"];

/** Stellt ein Asset an seinen Platz im Raum, die GLB genauso wie ihren Graukasten. */
export function standAt(root: Object3D, { at = [0, 0], elevation = 0, rotationY = 0 }: AssetPlacement): void {
  root.position.set(METERS_PER_UNIT * at[0], elevation, METERS_PER_UNIT * at[1]);
  root.rotation.y = MathUtils.degToRad(rotationY);
}

/** Schrift auf der Seite des Kastens, die nach vorn in den Raum zeigt, auch wenn Asset und Kasten gedreht sind. */
function sign(k: GreyKit, text: string, { box: [w, h, d], at }: GreyData, turned: number): Object3D {
  const quarter = Math.round(-turned / 90), side = quarter % 2 !== 0, height = Math.min(0.12, h * 0.5);
  const holder = new Group();
  holder.rotation.y = (quarter * Math.PI) / 2;
  // An hohen Dingen auf Augenhöhe
  holder.add(k.label(text, height, [0, MathUtils.clamp(1.75 - at[1], height - h / 2, h / 2 - height), (side ? w : d) / 2 + 0.006], { maxWidth: (side ? d : w) * 0.94 }));
  return holder;
}

function boxMesh(k: GreyKit, g: GreyData, text: string | undefined, rotationY: number): Object3D {
  const root = new Group(), turn = g.turn ?? 0;
  root.position.set(...g.at);
  root.rotation.y = MathUtils.degToRad(turn);
  root.add(k.box(g.box, [0, 0, 0], (g.color as Paint | undefined) ?? (g.hotspot ? "target" : "metal")));
  if (text !== undefined) root.add(sign(k, text, g, rotationY + turn));
  return root;
}

/** Ein Klickkörper je Hotspot über alle seine Kästen. Sein Ursprung ist die Mitte, dorthin schaut die Figur. */
function clickBody(hotspot: string, boxes: readonly GreyData[]): Object3D {
  const pad = 2 * TARGET_PADDING, one = new Vector3(1, 1, 1);
  const pieces = boxes.map(({ box: [w, h, d], at, turn = 0 }) =>
    new BoxGeometry(w + pad, h + pad, d + pad).applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(0, MathUtils.degToRad(turn), 0)), one)));
  const whole = mergeGeometries(pieces);
  whole.computeBoundingBox();
  const middle = whole.boundingBox!.getCenter(new Vector3()), body = targetBody(whole.translate(-middle.x, -middle.y, -middle.z), hotspot);
  body.position.copy(middle);
  return body;
}

/** Kästen aus den Daten in Asset-Koordinaten, wie eine GLB noch ohne Platz im Raum. */
export function buildGreyData(k: GreyKit, { id, grey = [], rotationY = 0 }: AssetPlacement, hotspots: Hotspots = {}): GreyAsset {
  // Eine Schrift je Hotspot, an seinem ersten Kasten. Ein Asset ohne Hotspot trägt am ersten Kasten seinen Namen (greyNames.ts).
  const first = new Map(grey.toReversed().flatMap((g) => (g.hotspot ? [[g.hotspot, g] as const] : [])));
  const textOf = (g: GreyData) => (first.size ? (g.hotspot && first.get(g.hotspot) === g ? hotspots[g.hotspot]?.name ?? g.hotspot : undefined) : g === grey[0] ? greyName(id) : undefined);
  const mesh = (g: GreyData) => boxMesh(k, g, textOf(g), rotationY);
  const bodies = [...first.keys()].map((h) => clickBody(h, grey.filter((g) => g.hotspot === h)));
  const parts = grey.flatMap((g) => (g.part ? [{ asset: id, when: g.part, build: () => mesh(g) }] : []));
  return buildParts(parts, [...grey.filter((g) => !g.part).map(mesh), ...bodies], k);
}

/**
 * Was für ein Asset ohne GLB im Raum steht: seine Kästen aus base.json, sonst die aus greybox.ts, sonst nichts. Kennt
 * greybox.ts den Raum, aber nicht das Asset, ist das ein Fehler (`asset.unknown`).
 */
export function buildGrey(k: GreyKit, { id: room }: Room3D, { hotspots }: Room, a: AssetPlacement): GreyAsset {
  if (!a.grey) return ASSET_BOXES[room] ? buildGreyAsset(k, room, a.id) : buildParts([], [], k);
  const asset = buildGreyData(k, a, hotspots);
  standAt(asset.root, a);
  return asset;
}

/** Dasselbe für ein Asset, das in mehreren Räumen an derselben Stelle steht. Die Bühne stellt es selbst auf. */
export function buildSharedGrey(k: GreyKit, worlds: Iterable<Room3D>, id: string): GreyAsset | undefined {
  const placed = [...worlds].flatMap((w) => w.assets).find((a) => a.id === id && a.grey);
  return placed && buildGreyData(k, placed);
}

/** Liegt der Punkt (raumlokale Meter) im Grundriss des Kastens? */
function over({ at = [0, 0], rotationY = 0 }: AssetPlacement, g: GreyData, x: number, z: number): boolean {
  const back = (px: number, pz: number, deg: number) => { const a = MathUtils.degToRad(deg), [c, s] = [Math.cos(a), Math.sin(a)]; return [c * px - s * pz, s * px + c * pz] as const; };
  const [ax, az] = back(x - at[0] * METERS_PER_UNIT, z - at[1] * METERS_PER_UNIT, rotationY), [bx, bz] = back(ax - g.at[0], az - g.at[2], g.turn ?? 0);
  return Math.abs(bx) <= g.box[0] / 2 && Math.abs(bz) <= g.box[2] / 2;
}

/**
 * Höhe (m über Raumnull), in der etwas am Punkt `p` des Grundrisses liegt: auf dem höchsten Kasten darunter, der immer da ist
 * (ohne `part`), sonst auf dem Boden. In den Räumen aus grundriss.json nennt der die Höhe selbst (greybox.ts, `itemBox`).
 */
export function restHeight({ frame, assets }: Pick<Room3D, "frame" | "assets">, p: Point): number {
  const floor = floorHeight(frame.floor, p), [x, z] = [p[0] * METERS_PER_UNIT, p[1] * METERS_PER_UNIT];
  const tops = assets.flatMap((a) => (a.grey ?? []).filter((g) => !g.part && over(a, g, x, z)).map((g) => (a.elevation ?? 0) + g.at[1] + g.box[1] / 2));
  return Math.max(floor, ...tops.filter((h) => h <= floor + REACH));
}

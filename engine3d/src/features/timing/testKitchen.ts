// Erfundener Raum für die Tests der Zeitspiele (FA-E-63, FA-E-64): ein Topf mit eigenen Knoten, zwei Figuren und die echten Marken.
import { BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, Vector3, type Object3D } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { METERS_PER_UNIT } from "../../world/roomShape.ts";
import { createSceneFlags } from "../../world/sceneFlags.ts";
import type { StageRoom } from "../../world/stage.ts";
import { timingView, type TimingView } from "../../world/timingSchema.ts";
import { createDesk } from "../director/desk.ts";
import { fakeSource } from "./testTiming.ts";
import { createTimingView, creatingTimingView, type ViewContext } from "./view.ts";

export const ROUND = { slotMs: 1000, slots: "x-", listen: 1, times: 2 };
const still = { view: "nah", wide: 15, sec: 2, exposure: 0.5, look: "kettle", nodes: { skin: "pivot:suppe", streaks: "pivot:fett", foam: "part:haube", paddleMaterial: "kelle" } };
/** Suppe mit eigenen Zutaten und drei Flammenstufen: nichts davon kennt der Code. */
export const BREW = { fires: ["herdfeuer"], embers: ["pivot:kohle"], sizes: [0.5, 1.5, 2.5], steam: "qualm", warn: 0.85, unseen: ["pivot:rand"], drops: { linsen: "mushrooms", petersilie: "sprig" } } as const;
const near = { ...still, lagMs: 20 };
export const TIMINGS: Record<"takt" | "ruf" | "suppe", TimingView> = {
  takt: timingView.parse({ ...near, talk: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 }, thin: { qualm: 0.2 }, rounds: [{ phase: "blubbern", bubbles: ["pivot:blase"] }] }),
  ruf: timingView.parse({ ...near, hide: ["player", "koch"], quiet: ["blubbern"], stir: { turnSec: 2, startSec: 0.3, swapSec: 0.5 }, acts: { schief: { turnSec: 1, tool: "tin" } } }),
  suppe: timingView.parse({ ...still, hide: ["koch"], quiet: ["blubbern"], brew: BREW }),
};
const ball = (name: string) => { const material = new MeshBasicNodeMaterial(); material.name = `topf:${name}`; return new Mesh(new BoxGeometry(0.1, 0.1, 0.1), material); };

/** Schaumberg: Kranz an der Wand, Mitte und eine Zunge außen */
const heap = () => mergeGeometries([[0.28, 1], [-0.24, 1.02], [0.05, 1.15], [0.34, 0.92]].map(([x, y]) => new BoxGeometry(0.03, 0.03, 0.03).translate(x!, y!, 0)));

export function kitchen(specs = { takt: { foam: 4 }, ruf: { foam: 3 }, suppe: { foam: 3, rounds: [{}, {}] } } as Record<string, { foam: number; rounds?: object[] }>, wood = "kelle") {
  const pot = new Group(), nodes = new Map<string, Object3D>(), paddle = ball(wood), steered = new Map<string, () => { turns: number }>(), marks = createSceneFlags(), gone = new Set<string>();
  for (const name of ["pivot:suppe", "pivot:fett", "part:haube", "pivot:blase"]) { const o = new Group(); o.name = name; o.add(ball("x")); nodes.set(name, o); pot.add(o); }
  (nodes.get("part:haube")!.children[0] as Mesh).geometry = heap();
  pot.add(paddle);
  for (const [name, glow] of [["pivot:kohle", 0.4], ["pivot:rand", 0.1]] as const) { const o = new Group(), mesh = ball("x"); mesh.userData.glow = glow; o.add(mesh); nodes.set(name, o); }
  const people = new Map(["player", "figur-koch"].map((key) => [key, { root: new Group() }]));
  // Wie `actors.refresh` nach jedem Wechsel der Marken: Alle Figuren stehen neu da, nur die Spielfigur bleibt, wie sie ist.
  const refresh = () => { for (const [key, { root }] of people) if (key !== "player") root.visible = !gone.has(key); };
  marks.onChange(refresh);
  const drives = { thin: new Map<string, number>(), glow: new Map([["pivot:kohle", 0.4]]), phase: () => ({ turns: 0.5, level: 1, epoch: 0 }), steer(phase: string, lead?: () => { turns: number }) { if (lead) steered.set(phase, lead); else steered.delete(phase); } };
  const room = { id: "kueche", node: (n: string) => nodes.get(n), drives, frame: { toWorld: ([x, y]: [number, number], h: number) => new Vector3(x * METERS_PER_UNIT, h, y * METERS_PER_UNIT) }, group: new Group(), ownTimings: new Set<string>(), world: { timings: TIMINGS, phases: { blubbern: { rpm: 30 } }, cameras: { nah: { position: [0, 1, 3], target: [0, 1, 0], fov: 30 } } } } as unknown as StageRoom;
  const src = fakeSource(specs as never), host = { clock: 0 }, desk = createDesk(() => ({ position: new Vector3(0, 0, 9), target: new Vector3(), fov: 40 }));
  const ctx = { host, actor: (key: string) => people.get(key), stage: { active: room, library: () => ({ get: () => new MeshBasicNodeMaterial() }), marks } } as unknown as ViewContext;
  const made = createTimingView(ctx, desk, room, src);
  const step = (sec = 0.05) => { host.clock += sec * 1000; for (const lead of steered.values()) lead(); made?.update(); return desk.update(sec); };
  /** So viele Bilder im Menü: Die Spieluhr steht. */
  const pause = (frames = 60) => { for (let i = 0; i < frames; i++) { made?.update(); desk.update(0.05); } return desk.update(0.05); };
  const wait = (sec: number) => { for (let t = 0; t < sec; t += 0.05) step(); };
  /** Noch einmal, in Schritten */
  const again = () => creatingTimingView(ctx, desk, room, src);
  return { again, made, room, src, step, pause, wait, desk, drives, steered, marks: () => [...marks.names], pot, paddle, people, nodes, gone, refresh };
}

const foamOf = (k: ReturnType<typeof kitchen>) => k.pot.getObjectByName("zeitspiel-schaum") as Mesh;
/** Höchster Punkt (m) und Fläche (m²) des Schaums */
export function sizeOf(k: ReturnType<typeof kitchen>): [number, number] {
  const mesh = foamOf(k), p = mesh.geometry.getAttribute("position"), index = mesh.geometry.getIndex()!, at = (i: number) => new Vector3().fromBufferAttribute(p, index.getX(i));
  if (!mesh.visible) return [0, 0];
  mesh.geometry.computeBoundingBox();
  let area = 0;
  for (let i = 0; i < index.count; i += 3) { const a = at(i); area += at(i + 1).sub(a).cross(at(i + 2).sub(a)).length() / 2; }
  return [mesh.geometry.boundingBox!.max.y, area];
}

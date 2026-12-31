// Staub aller Auflösungen eines Raums (FA-E-91): je Körper ein Vorrat Flocken, je Eintrag weiche Wolken. Läuft die Front über einen Platz,
// löst sich dort eine Flocke, und jede soundsovielte bringt eine Wolke mit. Ohne Eintrag im Raum gibt es hier nichts, und solange nichts
// fällt, zeichnet niemand etwas. Den Stand rechnet world/dissolves.ts. Verhalten: docs/vertrag/aufloesung.md.
import { Box3, Group, Matrix4, Raycaster, Vector3, type Mesh, type Object3D } from "three/webgpu";
import type { DustBody, DustSource } from "../../world/dissolves.ts";
import { seedOf } from "../../world/motions.ts";
import { finish, undoing } from "../../world/steps.ts";
import type { LightGroup, Stage, StageRoom } from "../../world/stage.ts";
import { cloudsOf, createClouds, type Clouds } from "./crumbClouds.ts";
import { longest, placeOf, scatter, shareOut, spreadOf, surfaceOf, worn, type Spot, type Surface } from "./crumbField.ts";
import { createCrumbs, type Crumbs } from "./crumbs.ts";
import { createRandom } from "./emission.ts";
import { createLamps, type Lamps } from "./lamps.ts";
import { preparing, puffs, type Lease } from "./noise.ts";
import type { Shading } from "./shading.ts";

type Falling = { body: DustBody; spots: readonly Spot[]; crumbs: Crumbs; /** Nächste Stelle, die die Front erreicht, und nächster freier Platz im Vorrat */ next: number; used: number; /** Jede soundsovielte bringt eine Wolke mit */ every: number; /** War der Körper zuletzt zu sehen? */ seen: boolean; /** Bis dahin ist etwas in der Luft oder am Boden */ until: number };
type Running = { source: DustSource; /** Platz, dessen Licht der Staub hat */ group: LightGroup; lamps: Lamps; falling: Falling[]; clouds: Clouds | undefined; /** Boden unter einem Modell, bei Figuren der, auf dem sie stehen */ floor: number | undefined; leaps: number; /** Dort misst der Staub sein Licht (raumlokal) */ at: Vector3; random: () => number };
export type RoomDust = { /** Wolken im Durchgang „glow“, raumlokal */ readonly root: Group; /** Gibt zurück, ob dort etwas zu zeichnen ist */ update(time: number): boolean; dispose(): void };
type Options = { stage: Pick<Stage, "lights" | "prepare" | "seat">; room: Pick<StageRoom, "id" | "group" | "dissolves">; shading: Shading; /** Anteil der Teilchen je Stufe */ amount: number };

/** Zu sehen, bis hinauf zu `top`, sonst bis zur Szene? */
const shown = (o: Object3D | null, top: Object3D | null = null): boolean => !o || o === top || (o.visible && shown(o.parent, top)), belongs = (o: Object3D | null, to: Object3D): boolean => o !== null && (o === to || belongs(o.parent, to));
/** Nach so vielen Ecken lässt die Suche nach dem Boden ein Bild laufen. */
const AT_ONCE = 20000;
/** Fläche unter einem Modell, auch die, auf der es steht. Einmal beim Aufbau, der Strahl geht durch den ganzen Raum, je Schritt durch ein Netz. Nachgeladene Räume sind dabei noch ausgeblendet. */
function* floorUnder(root: Object3D, group: Group): Generator<string, number> {
  const box = new Box3().setFromObject(root), ray = new Raycaster(box.getCenter(new Vector3()).setY(box.min.y + 0.05), new Vector3(0, -1, 0));
  if (box.isEmpty()) return 0;
  const meshes: Object3D[] = [];
  group.traverse((o) => { if ((o as Mesh).isMesh && shown(o, group) && !belongs(o, root)) meshes.push(o); });
  let hit: { point: Vector3; distance: number } | undefined, corners = 0;
  for (const mesh of meshes) {
    const next = ray.intersectObject(mesh, false)[0];
    if (next && next.distance < ray.far) { hit = next; ray.far = next.distance; } // Weiter weg zählt nichts mehr, das spart die meisten Dreiecke.
    corners += (mesh as Mesh).geometry.attributes.position?.count ?? 0;
    if (corners > AT_ONCE) { corners = 0; yield "Boden unter dem Staub"; }
  }
  return hit ? group.worldToLocal(hit.point).y : 0;
}

/** Hat die Front die nächste Stelle schon erreicht? */
const reached = ({ next, spots }: Falling, level: number): boolean => next < spots.length && spots[next]!.level <= level;

/** In Schritten: Flächen, Plätze der Flocken je Körper, Wolken, Boden. Ein Abbruch nimmt alles wieder aus dem Raum. */
export function* creatingRoomDust(options: Options): Generator<string, RoomDust | undefined> {
  if (!options.room.dissolves.dust.length) return undefined;
  const running: Running[] = [], leases: Lease<unknown>[] = [];
  try { return yield* undoing(buildDust(options, running, leases), () => release(options.stage, running)); } finally { for (const lease of leases) lease.release(); }
}
/** Dasselbe in einem Zug */
export const createRoomDust = (options: Options): RoomDust | undefined => finish(creatingRoomDust(options));

/** Nimmt aus Raum und Speicher, was bis dahin gebaut ist. */
function release(stage: Options["stage"], running: readonly Running[]): void {
  for (const { group, falling, clouds } of running) { for (const { crumbs } of falling) { stage.seat(group).forget(crumbs.mesh); crumbs.mesh.removeFromParent(); crumbs.dispose(); } clouds?.dispose(); }
}

/** `running` und `leases`: leer. Bricht der Aufbau ab, steht darin, was schon gebaut ist. */
function* buildDust({ stage, room, shading, amount }: Options, running: Running[], leases: Lease<unknown>[]): Generator<string, RoomDust> {
  const sources = room.dissolves.dust, root = new Group(), toRoom = new Matrix4(), at = new Vector3();
  room.group.updateWorldMatrix(true, true);
  const surfaces: Surface[][] = [];
  for (const { bodies } of sources) { const own: Surface[] = []; surfaces.push(own); for (const body of bodies) { own.push(surfaceOf(body)); yield "Flächen für den Staub"; } }
  const most = (all: readonly Surface[]) => all.reduce((n, { area }) => Math.max(n, area), 0);
  const counts = shareOut(surfaces.map((all, i) => most(all) * sources[i]!.look.dust.perM2), amount);
  /** Flocken eines Eintrags, je Körper ein Schritt, dann seine Wolken und der Boden */
  const build = function* (source: DustSource, own: readonly Surface[], count: number): Generator<string, void> {
    // Staub einer Figur hat deren Licht, sonst wäre er neben ihr viel dunkler.
    const group = source.def.actor === undefined ? room.id : "shared", random = createRandom(seedOf(source.name) * 1e6), { look, def } = source, area = most(own), cloud = cloudsOf(area, def.sec, amount), cloudy = look.cloud > 0 && cloud.count > 0;
    const falling: Falling[] = [], entry: Running = { source, group, lamps: createLamps(stage, room, group), falling, clouds: undefined, floor: undefined, leaps: NaN, at: new Vector3(), random };
    running.push(entry);
    for (const surface of own.filter((s) => s.area > 0)) {
      const spots = scatter(surface, Math.round(count * surface.area / area), random), crumbs = createCrumbs({ look, count: Math.max(1, spots.length), spread: spreadOf(area), shading, random });
      room.group.add(crumbs.mesh); stage.prepare(crumbs.mesh, group);
      falling.push({ body: surface.body, spots, crumbs, next: 0, used: 0, every: cloudy ? Math.max(1, Math.floor(spots.length / cloud.count)) : Infinity, seen: false, until: -Infinity });
      yield "Flocken";
    }
    if (cloudy) {
      leases.push(yield* preparing(puffs));
      entry.clouds = createClouds({ look, size: cloud.size, alive: cloud.alive, shading, random });
      root.add(entry.clouds.mesh);
    }
    if (def.actor === undefined && own.length) entry.floor = yield* floorUnder(own[0]!.body.root, room.group);
    yield "Staub";
  };
  for (const [i, source] of sources.entries()) yield* build(source, surfaces[i]!, counts[i]!);

  /** Nach einem Sprung liegt nichts mehr da, und was die Front dabei überging, gibt keinen Staub. */
  const leap = (r: Running) => {
    r.leaps = r.source.now.leaps;
    if (r.falling.some((f) => f.used)) r.clouds?.clear();
    for (const f of r.falling) {
      const { spots } = f, { level } = r.source.now;
      if (f.used) f.crumbs.clear();
      f.used = 0; f.until = -Infinity;
      if (f.next > 0 && spots[f.next - 1]!.level > level) f.next = 0;
      while (reached(f, level)) f.next++;
    }
  };
  /** Eine Stelle löst sich. Ihre Wolke kommt nur bei jeder soundsovielten mit. */
  const loose = (r: Running, f: Falling, spot: Spot, born: number) => {
    const { x, y, z } = placeOf(spot, at).applyMatrix4(toRoom);
    f.crumbs.birth(f.used++, x, y, z, born);
    if (f.next % f.every === 0) r.clouds?.birth(at, born);
    r.at.lerp(at, f.until === -Infinity ? 1 : 0.02);
    f.until = Math.max(f.until, born + longest(y - f.crumbs.floor, r.source.look.dust));
  };
  const loosen = (r: Running, f: Falling, time: number, since: number) => {
    const { level } = r.source.now, { spots, body: { root } } = f;
    // Im letzten Bild ist der Körper schon ausgeblendet. Dann gilt, was davor war.
    if (level < 1) f.seen = shown(root);
    if (!reached(f, level)) return;
    f.crumbs.floor = r.floor ?? at.setFromMatrixPosition(root.matrixWorld).applyMatrix4(toRoom).y;
    for (; reached(f, level); f.next++) {
      const spot = spots[f.next]!;
      if (f.seen && (level >= 1 || worn(spot, root))) loose(r, f, spot, time - r.random() * (time - since));
    }
  };
  /** Ein Bild eines Eintrags. `since` fehlt im ersten Bild und nach einer Pause des Raums. */
  const step = (r: Running, time: number, since: number | undefined) => {
    if (since === undefined || r.leaps !== r.source.now.leaps) leap(r);
    let alive = false;
    for (const f of r.falling) { loosen(r, f, time, since ?? time); f.crumbs.mesh.visible = time < f.until; alive ||= f.crumbs.mesh.visible; }
    if (alive) shine(r, time); else r.clouds?.rest(time);
  };
  let last: number | undefined;
  const shine = ({ at: spot, falling, clouds, lamps }: Running, time: number) => {
    const { light, air } = lamps.at(spot);
    for (const f of falling) f.crumbs.air.copy(air.ambient);
    clouds?.update(time, light);
  };
  return {
    root,
    update(time) {
      if (!room.group.visible) { last = undefined; return false; }
      toRoom.copy(room.group.matrixWorld).invert();
      const since = last !== undefined && time >= last ? last : undefined;
      for (const r of running) step(r, time, since);
      last = time;
      return running.some((r) => r.clouds?.mesh.visible);
    },
    dispose: () => release(stage, running),
  };
}

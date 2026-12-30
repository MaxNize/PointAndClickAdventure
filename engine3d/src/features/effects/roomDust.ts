// Staub aller Auflösungen eines Raums (FA-E-91): je Körper ein Vorrat Flocken, je Eintrag weiche Wolken. Läuft die Front über einen Platz,
// löst sich dort eine Flocke, und jede soundsovielte bringt eine Wolke mit. Ohne Eintrag im Raum gibt es hier nichts, und solange nichts
// fällt, zeichnet niemand etwas. Den Stand rechnet world/dissolves.ts. Verhalten: docs/vertrag/aufloesung.md.
import { Box3, Group, Matrix4, Raycaster, Vector3, type Light, type Object3D } from "three/webgpu";
import { addAir } from "../../render/baked/air.ts";
import type { DustBody, DustSource } from "../../world/dissolves.ts";
import { seedOf } from "../../world/motions.ts";
import type { LightGroup, Stage, StageRoom } from "../../world/stage.ts";
import { FLASH } from "../light/slots.ts";
import { cloudsOf, createClouds, type Clouds } from "./crumbClouds.ts";
import { longest, placeOf, scatter, shareOut, spreadOf, surfaceOf, type Spot, type Surface } from "./crumbField.ts";
import { createCrumbs, type Crumbs } from "./crumbs.ts";
import { createRandom } from "./emission.ts";
import { createLightSample, sampleLights } from "./lightSample.ts";
import type { Shading } from "./shading.ts";

type Falling = { body: DustBody; spots: readonly Spot[]; crumbs: Crumbs; /** Nächste Stelle, die die Front erreicht, und nächster freier Platz im Vorrat */ next: number; used: number; /** Jede soundsovielte bringt eine Wolke mit */ every: number; /** War der Körper zuletzt zu sehen? */ seen: boolean; /** Bis dahin ist etwas in der Luft oder am Boden */ until: number };
type Lamps = { /** Lampen des Raums, raumlokal, oder die der Figuren in der Welt */ readonly world: boolean; all: readonly Light[]; ambient: readonly Light[]; /** Liste der Bühne, aus der sie stammen */ from: readonly Light[] | undefined };
type Running = { source: DustSource; /** Platz, dessen Licht der Staub hat */ group: LightGroup; lights: Lamps; falling: Falling[]; clouds: Clouds | undefined; /** Boden unter einem Modell, bei Figuren der, auf dem sie stehen */ floor: number | undefined; leaps: number; /** Dort misst der Staub sein Licht (raumlokal) */ at: Vector3; random: () => number };
export type RoomDust = { /** Wolken im Durchgang „glow“, raumlokal */ readonly root: Group; /** Gibt zurück, ob dort etwas zu zeichnen ist */ update(time: number): boolean; dispose(): void };
type Options = { stage: Pick<Stage, "lights" | "prepare" | "seat">; room: Pick<StageRoom, "id" | "group" | "dissolves">; shading: Shading; /** Anteil der Teilchen je Stufe */ amount: number };

/** Zu sehen, bis hinauf zu `top`, sonst bis zur Szene? */
const shown = (o: Object3D | null, top: Object3D | null = null): boolean => !o || o === top || (o.visible && shown(o.parent, top)), belongs = (o: Object3D | null, to: Object3D): boolean => o !== null && (o === to || belongs(o.parent, to));
/** Fläche unter einem Modell, auch die, auf der es steht. Einmal beim Aufbau, der Strahl geht durch den ganzen Raum. Nachgeladene Räume sind dabei noch ausgeblendet. */
function floorUnder(root: Object3D, group: Group): number {
  const box = new Box3().setFromObject(root), ray = new Raycaster(box.getCenter(new Vector3()).setY(box.min.y + 0.05), new Vector3(0, -1, 0));
  const hit = box.isEmpty() ? undefined : ray.intersectObject(group, true).find(({ object }) => shown(object, group) && !belongs(object, root));
  return hit ? group.worldToLocal(hit.point).y : 0;
}
/** Diese Fassung eines Netzes hängt am Netz der Figur, das je nach Aussehen fehlt. */
const worn = ({ mesh }: Spot, root: Object3D): boolean => { for (let o: Object3D | null = mesh; o && o !== root; o = o.parent) if (!o.visible) return false; return true; };

const listOf = (group: string): Lamps => ({ world: group === "shared", all: [], ambient: [], from: undefined });
/** Neu ausgewählt wird nur, wenn die Bühne eine andere Liste hat */
function relist(lamps: Lamps, now: readonly Light[]): void {
  if (now === lamps.from) return;
  lamps.from = now; lamps.all = now.filter((l) => l.name !== FLASH);
  lamps.ambient = lamps.all.filter((l) => "isAmbientLight" in l || "isHemisphereLight" in l);
}

/** Hat die Front die nächste Stelle schon erreicht? */
const reached = ({ next, spots }: Falling, level: number): boolean => next < spots.length && spots[next]!.level <= level;

export function createRoomDust({ stage, room, shading, amount }: Options): RoomDust | undefined {
  const sources = room.dissolves.dust;
  if (!sources.length) return undefined;
  const root = new Group(), light = createLightSample(), air = createLightSample(), toRoom = new Matrix4(), at = new Vector3();
  room.group.updateWorldMatrix(true, true);
  const surfaces = sources.map((source) => [...source.bodies].map(surfaceOf)), most = (all: readonly Surface[]) => all.reduce((n, { area }) => Math.max(n, area), 0);
  const counts = shareOut(surfaces.map((all, i) => most(all) * sources[i]!.look.dust.perM2), amount);
  const running = sources.map((source, i): Running => {
    // Staub einer Figur hat deren Licht, sonst wäre er neben ihr viel dunkler.
    const group = source.def.actor === undefined ? room.id : "shared", random = createRandom(seedOf(source.name) * 1e6), { look, def } = source, area = most(surfaces[i]!), puffs = cloudsOf(area, def.sec, amount), cloudy = look.cloud > 0 && puffs.count > 0;
    const falling = surfaces[i]!.filter((s) => s.area > 0).map((surface): Falling => {
      const spots = scatter(surface, Math.round(counts[i]! * surface.area / area), random), crumbs = createCrumbs({ look, count: Math.max(1, spots.length), spread: spreadOf(area), shading, random });
      room.group.add(crumbs.mesh); stage.prepare(crumbs.mesh, group);
      return { body: surface.body, spots, crumbs, next: 0, used: 0, every: cloudy ? Math.max(1, Math.floor(spots.length / puffs.count)) : Infinity, seen: false, until: -Infinity };
    });
    const clouds = cloudy ? createClouds({ look, size: puffs.size, alive: puffs.alive, shading, random }) : undefined;
    if (clouds) root.add(clouds.mesh);
    return { source, group, lights: listOf(group), falling, clouds, floor: def.actor === undefined && surfaces[i]!.length ? floorUnder(surfaces[i]![0]!.body.root, room.group) : undefined, leaps: NaN, at: new Vector3(), random };
  });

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
  const release = (r: Running, f: Falling, spot: Spot, born: number) => {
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
      if (f.seen && (level >= 1 || worn(spot, root))) release(r, f, spot, time - r.random() * (time - since));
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
  const shine = ({ at: spot, falling, clouds, lights }: Running, time: number) => {
    relist(lights, stage.lights(lights.world ? "shared" : room.id));
    at.copy(spot); if (lights.world) at.applyMatrix4(room.group.matrixWorld);
    sampleLights(lights.all, at, light); addAir(room.group, spot, light.ambient);
    sampleLights(lights.ambient, at, air); addAir(room.group, spot, air.ambient);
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
    dispose() { for (const { group, falling, clouds } of running) { for (const { crumbs } of falling) { stage.seat(group).forget(crumbs.mesh); crumbs.mesh.removeFromParent(); crumbs.dispose(); } clouds?.dispose(); } },
  };
}

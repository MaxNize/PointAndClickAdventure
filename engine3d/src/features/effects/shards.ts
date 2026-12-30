// Splitter der Tusche (FA-E-96): Endet das Verbergen aus Angst, bricht sie in Schollen, und von der Figur fallen kleine Stücke. Es sind dieselben
// Flocken wie beim Auflösen (crumbs.ts), hier dunkel, größer und wenige. Nur Räume mit einem Eintrag `fear` haben sie. Den Stand führt features/figureShade.
import { Matrix4, Vector3, type Object3D } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { WorldContext } from "../../world/context.ts";
import type { DissolveStuff } from "../../world/dissolveSchema.ts";
import type { FigureShade } from "../../world/figureShade.ts";
import { seedOf } from "../../world/motions.ts";
import type { Stage, StageRoom } from "../../world/stage.ts";
import { longest, placeOf, spotsOn, surfaceOf, worn, type Spot } from "./crumbField.ts";
import { createCrumbs, type Crumbs } from "./crumbs.ts";
import { createRandom } from "./emission.ts";
import { createLamps, type Lamps } from "./lamps.ts";
import type { Shading } from "./shading.ts";

/** Trockene Tusche: an den Kanten grau, sonst fast schwarz */
const INK: Pick<DissolveStuff, "color" | "dark" | "dust"> = { color: "#3a3532", dark: "#141112", dust: { perM2: 0, size: [0.012, 0.04], fall: 1.9, wind: [0, 0] } };
/** So viele fallen, mal Anteil der Teilchen je Qualitätsstufe. `spread`: So weit streuen sie bis zum Boden (m) */
const COUNT = 90, SPREAD = 0.2;
/** Plätze je Splitter: Von manchem Netz gibt es zwei Fassungen, zu sehen ist nur eine. */
const SPARE = 3;
/** Die letzten lösen sich, bevor die Tusche ganz weg ist. */
const LAST = 0.9;

type Fallen = {
  who: string; crumbs: Crumbs; lamps: Lamps; random: () => number;
  /** Mögliche Plätze je Körper: Die Spielfigur wechselt ihn mit der Kleidung. */ places: WeakMap<FigureShade, readonly Spot[]>;
  /** Was in diesem Lauf fällt, nach Zeit sortiert. Fehlt zwischen den Läufen. */ due: readonly Spot[] | undefined; next: number; used: number;
  /** Nach einem Sprung fällt nichts mehr, bis der Lauf vorbei ist. */ muted: boolean;
  /** Bis dahin ist etwas in der Luft oder am Boden */ until: number; at: Vector3;
};
export type RoomShards = { /** Ein Bild weiter. `calm`: „Bewegung verringern“ */ update(time: number, calm: boolean): void; /** Nichts fällt oder liegt mehr, etwa nach dem Überspringen */ clear(): void; dispose(): void };
type Options = { stage: Pick<Stage, "active" | "lights" | "prepare" | "seat">; actor: WorldContext["actor"]; room: Pick<StageRoom, "id" | "group" | "world">; shading: Shading; /** Anteil der Teilchen je Stufe */ amount: number };

export function createRoomShards({ stage, actor, room, shading, amount }: Options): RoomShards | undefined {
  const afraid = new Set(Object.values(room.world.shades).flatMap((e) => (e.fear ? [e.actor] : []))), count = Math.max(1, Math.round(COUNT * amount));
  if (!afraid.size) return undefined;
  const toRoom = new Matrix4(), at = new Vector3();
  const all = [...afraid].map((who): Fallen => {
    const random = createRandom(seedOf(`splitter-${who}`) * 1e6), crumbs = createCrumbs({ look: INK, count, spread: SPREAD, shading, random });
    room.group.add(crumbs.mesh); stage.prepare(crumbs.mesh, "shared");
    return { who, crumbs, lamps: createLamps(stage, room, "shared"), random, places: new WeakMap(), due: undefined, next: 0, used: 0, muted: false, until: -Infinity, at: new Vector3() };
  });
  const bodyOf = (who: string) => (who !== PLAYER ? actor(`figur-${who}`, room.id) : stage.active.id === room.id ? actor(PLAYER) : undefined);
  /** Beim ersten Bild mit diesem Körper, nicht erst, wenn es bricht: Die Rechnung geht über alle seine Dreiecke. */
  const placesOf = (f: Fallen, shade: FigureShade) => {
    const known = f.places.get(shade), { skin } = shade;
    if (known || !skin.length) return known ?? [];
    const rest = new Matrix4(), made = spotsOn(surfaceOf({ parts: skin.map((mesh) => ({ mesh, arm: false, toRest: rest })) }), count * SPARE, f.random, () => f.random() * LAST);
    f.places.set(shade, made);
    return made;
  };
  const empty = (f: Fallen) => { if (f.used) f.crumbs.clear(); f.used = 0; f.until = -Infinity; };
  const clear = (f: Fallen) => { empty(f); f.due = undefined; f.muted = true; };
  const release = (f: Fallen, spot: Spot, born: number) => {
    const { x, y, z } = placeOf(spot, at).applyMatrix4(toRoom);
    f.at.lerp(at, f.used ? 0.1 : 1);
    f.crumbs.birth(f.used++, x, y, z, born);
    f.until = Math.max(f.until, born + longest(y - f.crumbs.floor, INK.dust));
  };
  /** Ein Lauf beginnt: Was vom letzten noch liegt, verschwindet. */
  const begin = (f: Fallen, root: Object3D, places: readonly Spot[]): readonly Spot[] => {
    empty(f); f.next = 0;
    f.crumbs.floor = at.setFromMatrixPosition(root.matrixWorld).applyMatrix4(toRoom).y;
    return places.filter((s) => worn(s, root)).slice(0, count).sort((a, b) => a.level - b.level);
  };
  const step = (f: Fallen, time: number, since: number) => {
    const { root, shade } = bodyOf(f.who) ?? {}, places = shade ? placesOf(f, shade) : [];
    if (!root || !shade?.crumble) { f.due = undefined; f.muted = false; return; }
    if (f.muted) return;
    const due = (f.due ??= begin(f, root, places));
    for (; f.next < due.length && due[f.next]!.level <= shade.crumble; f.next++) release(f, due[f.next]!, time - f.random() * (time - since));
  };
  let last: number | undefined;
  return {
    update(time, calm) {
      const jumped = last === undefined || time < last;
      if (!room.group.visible) { if (last !== undefined) all.forEach(clear); last = undefined; return; }
      toRoom.copy(room.group.matrixWorld).invert();
      for (const f of all) {
        if (jumped || calm) clear(f);
        step(f, time, last ?? time);
        f.crumbs.mesh.visible = time < f.until;
        if (f.crumbs.mesh.visible) f.crumbs.air.copy(f.lamps.at(f.at).air.ambient);
      }
      last = time;
    },
    clear() { all.forEach(clear); },
    dispose() { for (const { crumbs } of all) { stage.seat("shared").forget(crumbs.mesh); crumbs.mesh.removeFromParent(); crumbs.dispose(); } },
  };
}

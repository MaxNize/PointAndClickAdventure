// Raumplätze: Lampen, Materialien und was die Pakete dazu brauchen, gehören einem Platz, nicht dem Raum. Ein Raum setzt sich
// auf einen Platz und gibt Werte hinein. Geht er, bleibt der Platz mit allen Programmen für den nächsten stehen: Ein Raum
// auf einem gebrauchten Platz baut weder Programme noch Shader (seats.test.ts). Ein neuer Platz baut seine Shader auf der CPU
// auf, in einem echten Raum über eine Sekunde. Deshalb lässt sich einer im Voraus anlegen (`spare`).
import { Group, type Light, type LightsNode, type Material, type Mesh, type Object3D } from "three/webgpu";
import { lights as lightsNode } from "three/tsl";
import { createLibrary, type Library } from "../materials/library.ts";
import { isKept } from "../materials/kept.ts";
import { createGreyKit, type GreyKit } from "./greyKit.ts";

/** `baked`: Raum mit Lichtdatei, seine Lampen sitzen auf festen Plätzen. `free`: eigene Lampenliste, jeder Raum anders. */
export type SeatKind = "baked" | "free";
export type SeatPart = { dispose(): void };

export type Seat = {
  readonly id: number;
  readonly kind: SeatKind;
  readonly library: Library;
  /** Farbtöne der Graukästen */
  readonly kit: GreyKit;
  readonly lightsNode: LightsNode;
  /** Lampen in den Achsen des Raums, die Bühne stellt sie dorthin */
  readonly root: Group;
  readonly lights: readonly Light[];
  /** Was Pakete je Platz behalten, unter ihrem Namen, etwa das gemischte Licht (features/light) */
  readonly parts: Map<string, SeatPart>;
  /** Ersetzt die Lampen und baut alle Programme des Platzes neu, also nur beim Laden. */
  setLights(lights: readonly Light[]): void;
  /** Setzt die Oberflächen der GLB ein (`mat:<name>`, Graukästen haben keine) und bindet alles unter `root` an die Lampen. */
  prepare(root: Object3D): void;
  /** Vergisst fremde Materialien, die nicht dem Platz gehören: die unter `root` oder alle. Mit `root` aufrufen, bevor es freigegeben wird. */
  forget(root?: Object3D): void;
};

export type Seats = {
  /** Platz für einen Raum: ein freier derselben Art oder ein neuer. */
  take(room: string, kind: SeatKind): Seat;
  /** Platz eines Raums, der sitzt */
  of(room: string): Seat | undefined;
  /** Der Raum steht auf, sein Platz vergisst alles Fremde und wartet auf den nächsten. */
  give(room: string): void;
  /** Freier Platz, notfalls ein neuer. Er gehört niemandem und ist beim nächsten `take` derselben Art dran. */
  spare(kind: SeatKind): Seat;
  readonly count: number;
};

const materialsOf = (mesh: Mesh): Material[] => [mesh.material].flat();
/** Alle Materialien gezeichneter Netze unter `root`, ohne Klickkörper */
function eachMaterial(root: Object3D, visit: (m: Material) => void): void {
  root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) materialsOf(o as Mesh).forEach(visit); });
}

function createSeat(id: number, kind: SeatKind): Seat {
  const node: LightsNode = lightsNode([]), root = new Group(), bound = new Set<Material>(), library = createLibrary({ lights: node });
  let lights: readonly Light[] = [];
  return {
    id, kind, library, root, lightsNode: node, kit: createGreyKit(), parts: new Map(),
    get lights() { return lights; },
    setLights(next) {
      root.clear();
      for (const light of next) root.add(light, ...("target" in light ? [light.target as Object3D] : []));
      lights = next;
      node.setLights([...next]);
      for (const m of bound) m.needsUpdate = true;
    },
    prepare(o) {
      library.apply(o);
      eachMaterial(o, (m) => { if (!bound.has(m)) { (m as Material & { lightsNode?: LightsNode }).lightsNode = node; bound.add(m); } });
    },
    forget(o) {
      const drop = (m: Material) => { if (!isKept(m)) bound.delete(m); };
      if (o) eachMaterial(o, drop); else bound.forEach(drop);
    },
  };
}

export function createSeats(): Seats {
  const taken = new Map<string, Seat>(), free: Seat[] = [];
  let count = 0;
  const find = (kind: SeatKind) => {
    const at = free.findIndex((s) => s.kind === kind);
    return at < 0 ? createSeat(count++, kind) : free.splice(at, 1)[0]!;
  };
  return {
    take(room, kind) {
      if (taken.has(room)) throw new Error(`seats.taken: „${room}“ hat schon einen Platz`);
      const seat = find(kind);
      taken.set(room, seat);
      return seat;
    },
    of: (room) => taken.get(room),
    give(room) {
      const seat = taken.get(room);
      if (!seat) throw new Error(`seats.empty: „${room}“ hat keinen Platz`);
      taken.delete(room);
      seat.forget(); // auch, was ein Paket schon aus der Gruppe genommen hat
      free.push(seat);
    },
    spare(kind) {
      const seat = find(kind);
      free.unshift(seat);
      return seat;
    },
    get count() { return count; },
  };
}

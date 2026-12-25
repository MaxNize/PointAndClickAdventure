// Physik der Werkstatt: Zahnräder in der Glaskugel, das Rad in der Schale und die Kette mit Lasthaken. Rapier
// rechnet in einem eigenen Faden (worker.ts) und nur, solange sich etwas bewegt. Fehlt ein Asset, bleibt dessen Teil aus.
// `?physics=0` schaltet alles ab.
import { Euler, type InstancedMesh, Matrix4, type Object3D, Quaternion, Vector3 } from "three/webgpu";
import type { Feature, RoomPart, WorldContext } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import { undoable } from "../../world/undoable.ts";
import { createCrank } from "./crank.ts";
import { pack, unpack, type FromWorker, type Pose, type ToWorker } from "./messages.ts";

const ROOM = "werkstatt", SPENDER = "hotspot-spender", GEAR = "zahnrad";
/** Drehung, mit der das Rad in der Schale gebaut ist (assets-src/spender/index.ts) */
const TRAY = new Quaternion().setFromEuler(new Euler(...([-24, 10, 12].map((d) => (d * Math.PI) / 180) as [number, number, number])));
/** Luftzug beim Eintreten und Schlag der Presse, m/s am Haken und in den Gliedern */
const DRAFT = { v: [-0.28, 0, 0.12], rattle: 0.18 } as const, STROKE = { v: [0.03, 0, -0.04], rattle: 0.18 } as const;

const matrix = new Matrix4(), at = new Vector3(), turn = new Quaternion(), size = new Vector3();
const instances = (node: Object3D | undefined) => { let found: InstancedMesh | undefined; node?.traverse((o) => { if ((o as InstancedMesh).isInstancedMesh) found ??= o as InstancedMesh; }); return found; };
/** Exemplare eines InstancedMesh in den Achsen des Assets. `shift` ist die Lage ihres Knotens. */
function read(mesh: InstancedMesh, shift: Vector3): Pose[] {
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    matrix.decompose(at, turn, size);
    return { p: at.add(shift).toArray(), q: turn.toArray(), scale: size.x };
  });
}
function write(mesh: InstancedMesh, shift: Vector3, poses: readonly Pose[]): void {
  poses.forEach(({ p, q, scale }, i) => mesh.setMatrixAt(i, matrix.compose(at.set(...p).sub(shift), turn.set(...q), size.setScalar(scale))));
  mesh.instanceMatrix.needsUpdate = true;
}
/** Die Hüllkugel gilt für die Ruhelage, ein Ausschlag soll am Bildrand nicht verschwinden. */
const widen = (mesh: InstancedMesh, by: number) => { mesh.computeBoundingSphere(); mesh.boundingSphere!.radius += by; };

/** Spender: Räder in der Kugel und eins in der Schale. Ohne beides gibt es ihn nicht. */
function dispenserIn(room: StageRoom) {
  const asset = room.asset("spender"), globe = instances(asset?.node("part:kugel-raeder")), tray = asset?.node("part:schale-rad");
  return asset && globe && tray ? { asset, globe, tray, center: asset.node("part:kugel-raeder")!.position.clone() } : undefined;
}
/** Kette mit Lasthaken */
function chainIn(room: StageRoom) {
  const asset = room.asset("kette"), links = instances(asset?.node("part:kette-glieder")), hook = asset?.node("pivot:haken");
  return links && hook ? { links, hook } : undefined;
}

/** Der Rechenfaden läuft nur, solange die Werkstatt steht. `later`: undoable.ts */
function startWorkshop({ stage, events, host }: WorldContext, room: StageRoom, later: (undo: () => void) => void): Pick<RoomPart, "update"> {
  const dispenser = dispenserIn(room), chain = chainIn(room);
  if (new URLSearchParams(location.search).get("physics") === "0" || (!dispenser && !chain)) return {};

  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }), send = (m: ToWorker) => worker.postMessage(m);
  later(() => worker.terminate());
  /** `waiting`: eine Antwort steht aus. `busy`: beim letzten Mal bewegte sich etwas, oder gleich wird es. `fresh`: seit dem letzten
   * Schritt kam ein neuer Anstoß, die ausstehende Antwort weiß davon noch nichts. */
  let waiting = false, busy = false, fresh = false, owed = 0;
  const act = (m: ToWorker) => { send(m); busy = fresh = true; };
  worker.onerror = (e) => console.error(`physics.worker: ${e.message}`);

  const none = new Vector3();
  let crank: ReturnType<typeof createCrank>;
  if (dispenser) {
    const { asset, globe, tray, center } = dispenser;
    send({ do: "dispenser", gears: pack(read(globe, center)), tray: pack([{ p: tray.position.toArray(), q: TRAY.toArray(), scale: 1 }]) });
    crank = createCrank(asset, act);
  }
  if (chain) {
    const { links, hook } = chain;
    widen(links, 0.4);
    send({ do: "chain", links: pack(read(links, none)), hook: pack([{ p: hook.position.toArray(), q: hook.quaternion.toArray(), scale: 1 }]) });
  }
  const back = TRAY.clone().invert();
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    waiting = false;
    busy = fresh || data.dispenser !== undefined || data.chain !== undefined;
    if (data.dispenser && dispenser) {
      const { globe, tray, center } = dispenser;
      const poses = unpack(data.dispenser), last = poses.pop()!;
      write(globe, center, poses);
      tray.position.set(...last.p);
      tray.quaternion.set(...last.q).multiply(back);
    }
    if (data.chain && chain) {
      const { links, hook } = chain;
      const poses = unpack(data.chain), last = poses.pop()!;
      write(links, none, poses);
      hook.position.set(...last.p);
      hook.quaternion.set(...last.q);
    }
  };

  // Beim Zugreifen hat der Kern das Zahnrad schon gegeben. Ob eins dazukam, zeigt der Vergleich mit dem Bild davor.
  const owned = () => host.runtime.state.inventory.get(GEAR) ?? 0;
  let had = owned();
  [
    events.on("interactionStarted", ({ target, verb }) => { if (target === SPENDER && verb === "use") crank?.start(owned() > had ? "kurbeln" : "klonk"); }),
    events.on("phaseHit", ({ key }) => { if (key === "emitters.funken" && stage.active.id === ROOM) act({ do: "push", v: [...STROKE.v], rattle: STROKE.rattle }); }),
    events.on("transit", ({ phase, to }) => { if (phase === "threshold" && to === ROOM) act({ do: "push", v: [...DRAFT.v], rattle: DRAFT.rattle }); }),
  ].forEach(later);
  return {
    update({ dt }) {
      had = owned();
      crank?.update(dt);
      if (dispenser && crank) dispenser.tray.scale.setScalar(Math.max(1e-3, crank.tray));
      if (!room.group.visible || dt <= 0) return;
      owed = busy ? Math.min(0.1, owed + dt) : 0;
      if (!busy || waiting) return;
      waiting = true;
      fresh = false;
      send({ do: "step", dt: owed });
      owed = 0;
    },
  };
}

const physics: Feature = (ctx) => ({ room: (room) => (room.id === ROOM ? undoable((later) => startWorkshop(ctx, room, later)) : undefined), dispose() {} });
export default physics;

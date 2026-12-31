// Zeitspiel an einem Kessel (FA-E-63, FA-E-64, FA-E-66): Schaum zählt die Fehler, das Rührholz antwortet auf den Schlag oder zeigt, was jemand
// falsch macht, und beim Brauen (brewing.ts) zeigt der Sud seine Hitze. Welche Knoten das sind, sagt der Raum. Solange niemand spielt, zeigt der Raum seine eigenen Netze.
import { Group, Mesh, type Object3D } from "three/webgpu";
import type { CreateLook, LookFrame } from "../look.ts";
import { createBrew } from "./brew.ts";
import { createBrewing } from "./brewing.ts";
import { creatingFoam } from "./foam.ts";
import { createPaddle } from "./paddle.ts";
import { createStir, type Stir } from "./stir.ts";
import { createTin } from "./tin.ts";

/** Stufe, ab der der Schaum über den Rand läuft, und wie lange er dort bleibt (s) */
const FULL = 3, SPILL = 2.3;
/** Sekunden, nach denen jede Bewegung am Ziel ist: So steht mit dem Ende des Spiels alles wieder an seinem Platz, auch wenn die Uhr gerade steht. */
const AT_ONCE = 60;
const meshes = (root: Object3D | undefined) => { const all: Mesh[] = []; root?.traverse((o) => { if (o instanceof Mesh) all.push(o); }); return all; };
/** Materialien im GLB heißen `<asset>:<name>` oder nur `<name>`. */
const isOf = (mesh: Mesh, name: string) => ((mesh.material as { name?: string }).name ?? "").split(":").at(-1) === name;

type Room = Parameters<CreateLook>[0];
function potOf(node: Room["node"], names: Parameters<CreateLook>[1]) {
  const skin = node(names.skin), froth = node(names.foam), kettle = skin?.parent;
  const model = kettle?.children.find((c): c is Mesh => c instanceof Mesh && isOf(c, names.paddleMaterial)), [blue] = meshes(skin), [pale] = meshes(node(names.streaks)), [bubbles] = meshes(froth);
  return kettle && froth && model && blue && pale && bubbles ? { kettle, froth, model, blue, pale, bubbles } : undefined;
}

/** Der Schaum rechnet am längsten und steht zuerst. Erst mit dem letzten Schritt hängt etwas am Kessel. */
export const createKettle: CreateLook = function* (room, names, brews) {
  const { node, library } = room, pot = potOf(node, names);
  if (!pot) return undefined;
  const { kettle, froth, model, blue, pale, bubbles } = pot;
  const foam = yield* creatingFoam(bubbles);
  yield "Schaum";
  const paddle = createPaddle(model), brew = createBrew(blue, pale), group = new Group();
  const tin = createPaddle(createTin(library)), brewing = brews && createBrewing(room, brew, pale);
  group.name = "zeitspiel-kessel"; tin.mesh.name = "zeitspiel-zinn"; tin.mesh.visible = paddle.mesh.visible = foam.mesh.visible = false;
  group.add(foam.mesh, paddle.mesh, tin.mesh, ...brew.meshes, ...(brewing?.meshes ?? []));
  kettle.add(group);
  /** `spilt`: Sekunden seit dem Überkochen. `own`: Zeigte der Raum seinen Schaum, als das Spiel begann? */
  let stir: Stir | undefined, spilt = Infinity, own: boolean | undefined;

  const cover = () => { own ??= froth.visible; froth.visible = false; };
  const uncover = () => { if (own !== undefined) froth.visible = own; own = undefined; };
  const rise = (now: LookFrame) => {
    const { open, limit, playedSec } = now, faults = !open || open.phase === "boiled" ? 0 : (FULL * open.faults) / limit, level = Math.max(faults, brewing?.update(now, faults) ?? 0);
    spilt = open ? spilt + playedSec : Infinity;
    if (spilt < SPILL) foam.to(FULL, 1.3); else foam.to(level, level ? 0.4 : 1.2);
    // Ist das Spiel zu, führt wieder der Raum. Dann ist der eigene Schaum im selben Bild weg.
    foam.update(open ? playedSec : AT_ONCE);
    if (open) cover(); else uncover();
  };
  const lead = ({ spec, act, playedSec, near, still }: LookFrame) => {
    if (!spec?.stir) { if (stir) { stir = undefined; paddle.lead(); brew.drag(0); } tin.mesh.visible = false; return; }
    stir ??= createStir(spec.stir);
    stir.update(playedSec, act);
    paddle.lead({ angle: stir.angle, out: stir.own });
    brew.drag(stir.speed);
    tin.mesh.visible = near && stir.other < 1;
    tin.take(near); tin.lead({ angle: stir.angle, out: stir.other }); tin.update(playedSec, still);
  };
  return {
    update(now) {
      rise(now);
      lead(now);
      paddle.take(now.near); paddle.update(now.open ? now.playedSec : AT_ONCE, now.still);
      paddle.mesh.visible = paddle.held; model.visible = !paddle.held;
      brew.update(now.playedSec, now.still, now.near);
    },
    hit(bubble, early) {
      if (!bubble) { brew.shine(); return; }
      paddle.stir(); brew.stir(); brew.burst(bubble.x, bubble.z, early);
    },
    miss(spec) { if (spec.rounds) paddle.knock(); },
    drop(item, kind, spec) { brewing?.drop(item, kind, spec); if (kind === "in") { paddle.stir(); brew.stir(); } },
    boil() { spilt = 0; },
    dispose() {
      model.visible = true; uncover(); brewing?.dispose();
      foam.dispose(); paddle.dispose(); brew.dispose(); tin.mesh.geometry.dispose(); tin.dispose(); group.removeFromParent();
    },
  };
};

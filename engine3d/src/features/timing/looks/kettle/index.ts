// Zeitspiel an einem Kessel (FA-E-63, FA-E-64): Schaum zählt die Fehler, das Rührholz antwortet auf den Schlag oder zeigt, was jemand falsch
// macht. Welche Knoten das sind, sagt der Raum. Solange niemand spielt, zeigt der Raum seine eigenen Netze.
import { Group, Mesh, type Object3D } from "three/webgpu";
import type { CreateLook, LookFrame } from "../look.ts";
import { createBrew } from "./brew.ts";
import { createFoam } from "./foam.ts";
import { createPaddle } from "./paddle.ts";
import { createStir, type Stir } from "./stir.ts";
import { createTin } from "./tin.ts";

/** Stufe, ab der der Schaum über den Rand läuft, und wie lange er dort bleibt (s) */
const FULL = 3, SPILL = 2.3;
const meshes = (root: Object3D | undefined) => { const all: Mesh[] = []; root?.traverse((o) => { if (o instanceof Mesh) all.push(o); }); return all; };
/** Materialien im GLB heißen `<asset>:<name>` oder nur `<name>`. */
const isOf = (mesh: Mesh, name: string) => ((mesh.material as { name?: string }).name ?? "").split(":").at(-1) === name;

type Room = Parameters<CreateLook>[0];
function potOf(node: Room["node"], names: Parameters<CreateLook>[1]) {
  const skin = node(names.skin), froth = node(names.foam), kettle = skin?.parent;
  const model = kettle?.children.find((c): c is Mesh => c instanceof Mesh && isOf(c, names.paddle)), [blue] = meshes(skin), [pale] = meshes(node(names.streaks)), [bubbles] = meshes(froth);
  return kettle && froth && model && blue && pale && bubbles ? { kettle, froth, model, blue, pale, bubbles } : undefined;
}

export const createKettle: CreateLook = ({ node, library }, names) => {
  const pot = potOf(node, names);
  if (!pot) return undefined;
  const { kettle, froth, model, blue, pale, bubbles } = pot;
  const foam = createFoam(bubbles), paddle = createPaddle(model), brew = createBrew(blue, pale), group = new Group();
  const tin = createPaddle(createTin(library));
  group.name = "zeitspiel-kessel"; tin.mesh.name = "zeitspiel-zinn"; tin.mesh.visible = paddle.mesh.visible = foam.mesh.visible = false;
  group.add(foam.mesh, paddle.mesh, tin.mesh, ...brew.meshes);
  kettle.add(group);
  let stir: Stir | undefined, spilt = 0;

  const rise = ({ open, limit }: LookFrame, dt: number) => {
    const over = open?.phase === "boiled", level = !open || over ? 0 : (FULL * open.faults) / limit;
    spilt = over ? spilt + dt : 0;
    if (over && spilt < SPILL) foam.to(FULL, 1.3); else foam.to(level, level ? 0.4 : 1.2);
    // Ist das Spiel zu, führt wieder der Raum. Dann ist der eigene Schaum im selben Bild weg.
    foam.update(open ? dt : 60);
    if (open) froth.visible = false;
  };
  const lead = ({ spec, act, playedSec, near, still }: LookFrame, dt: number) => {
    if (!spec?.stir) { if (stir) { stir = undefined; paddle.lead(); brew.drag(0); } tin.mesh.visible = false; return; }
    stir ??= createStir(spec.stir);
    stir.update(playedSec, act);
    paddle.lead({ angle: stir.angle, out: stir.own });
    brew.drag(stir.speed);
    tin.mesh.visible = near && stir.other < 1;
    tin.take(near); tin.lead({ angle: stir.angle, out: stir.other }); tin.update(dt, still);
  };
  return {
    update(dt, now) {
      rise(now, dt);
      lead(now, dt);
      paddle.take(now.near); paddle.update(dt, now.still || !now.open);
      paddle.mesh.visible = paddle.held; model.visible = !paddle.held;
      brew.update(dt, now.still, now.near);
    },
    hit(bubble, early) {
      if (!bubble) { brew.shine(); return; }
      paddle.stir(); brew.stir(); brew.burst(bubble.x, bubble.z, early);
    },
    miss(spec) { if (!spec.stir) paddle.knock(); },
    dispose() {
      model.visible = true;
      foam.dispose(); paddle.dispose(); brew.dispose(); tin.mesh.geometry.dispose(); tin.dispose(); group.removeFromParent();
    },
  };
};

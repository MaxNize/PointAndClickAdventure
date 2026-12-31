// Übersetzt die Programme der Räume, bevor man sie sieht: der Startraum vor dem Titelbild, jeder weitere in kleinen Portionen,
// sobald er gebaut ist (roomHost.ts). Das Übersetzen dauert zehnmal so lang wie das Bauen.
//
// Erst übersetzt three die Farbe aller Meshes im Hintergrund (`compileAsync`), eines nach dem anderen. Es bekommt dafür nur das
// eine Mesh, die übrige Szene fasst dabei niemand an. Danach zeichnen Bilder, die niemand sieht, je eine Portion samt Schatten,
// das sind wenige Meshes. Nur dafür liegen alle anderen auf keiner Ebene.
//
// In WebGL2 ist ein Programm damit noch nicht fertig (`settle`): Chromium übersetzt es unter Windows beim ersten Zeichnen ein zweites
// Mal, und so lange steht alles. Dort zeichnet der Startraum schon hinter dem Ladebild, danach kommt je Bild höchstens ein neues Material.
import { Layers, type InstancedBufferGeometry, type Material, type Mesh, type Object3D } from "three/webgpu";
import type { Portions } from "./context.ts";
import { timed } from "./steps.ts";
import type { Stage } from "./stage.ts";
import type { Transit } from "./transit.ts";

/** Meshes je Portion, und so viele übersetzen höchstens zugleich. Die meisten teilen sich ein Programm, deshalb zählt vor allem, wie viele neu sind. */
const PORTION = 12;
const NOTHING = new Layers();
NOTHING.mask = 0;

/** Dürfen weitere Räume übersetzen? Nicht in einer Fahrt und nicht in der Eröffnung (`quiet`), sonst stockte sie. Wartet aber schon jemand auf den Raum hinter der Tür, geht es immer. */
export const mayWarm = (quiet: boolean, { active, waiting }: Pick<Transit, "active" | "waiting">): boolean => waiting || (!quiet && !active);

export type Warmup = {
  /** Übersetzt einen Raum, der später kam, in Portionen und zeigt ihn einmal, ohne dass es jemand sieht. `turn`: vor jedem Stück Arbeit, wirft, wenn ihn niemand mehr braucht */
  heat(room: string, turn: () => Promise<void>): Promise<void>;
  /** Zeichnet nach, was im Startraum noch ausgeblendet ist, etwa ein Gast, der später kommt. Einmal aufrufen */
  finish(turn: () => Promise<void>): Promise<void>;
};

export type WarmupDeps = {
  stage: Stage;
  /** Raum, in dem es beginnt. Er wird vor dem Titelbild am Stück übersetzt */
  first: string;
  /** Übersetzt im Hintergrund, was gerade sichtbar ist, oder nur `mesh` */
  compile(mesh?: Mesh): Promise<void>;
  /** Zeichnet, was gerade sichtbar ist, ohne dass es jemand sieht: für Schatten und Texturen */
  draw(): void;
  /** Zeichnet den ganzen Raum einmal durch die volle Bildkette, vor dem nächsten Bild */
  reveal(room: string): Promise<void>;
  /** Was die Pakete noch zu tun haben, sobald die Programme des Raums stehen, etwa seine Spiegelung aufnehmen */
  warmed?(room: string): readonly Portions[];
  portion?: number;
  /** Nur in WebGL2: wartet, bis die Grafik alles Gezeichnete fertig hat, und dann ein Bild (warmPass.ts) */
  settle?(): Promise<void>;
  /** So lange (ms) darf das Übersetzen ein Bild aufhalten */
  slice?(): number;
};

const meshesOf = (root: Object3D) => {
  const out: Mesh[] = [];
  root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) out.push(o as Mesh); });
  return out;
};

const isSeen = (mesh: Object3D) => { for (let o: Object3D | null = mesh; o; o = o.parent) if (!o.visible) return false; return true; };

type Undo = (() => void)[];
/** Zeigt ein Mesh auch, wenn es selbst oder etwas darüber ausgeblendet ist oder es hinter der Kamera steht. */
function uncover(mesh: Mesh, undo: Undo) {
  const { frustumCulled } = mesh;
  mesh.frustumCulled = false;
  undo.push(() => { mesh.frustumCulled = frustumCulled; });
  for (let o: Object3D | null = mesh; o; o = o.parent) if (!o.visible) { const hidden = o; hidden.visible = true; undo.push(() => { hidden.visible = false; }); }
}
const cover = (mesh: Mesh, undo: Undo) => { const { layers } = mesh; mesh.layers = NOTHING; undo.push(() => { mesh.layers = layers; }); };
const restore = (undo: Undo) => { for (const back of undo.reverse()) back(); };

/** Zeigt für `run` ein Mesh ohne die Meshes darunter und lässt die übrige Szene in Ruhe. Danach ist alles wie vorher. */
export function alone<T>(mesh: Mesh, run: () => T): T {
  const undo: Undo = [];
  for (const child of mesh.children) child.traverse((o) => { if ((o as Mesh).isMesh) cover(o as Mesh, undo); });
  uncover(mesh, undo);
  try { return run(); } finally { restore(undo); }
}

/** Zeigt für `run` nur `portion`, auch Ausgeblendetes und was hinter der Kamera steht. Danach ist alles wie vorher. */
export function only<T>(scene: Object3D, portion: readonly Mesh[], run: () => T): T {
  const undo: Undo = [], wanted = new Set<Object3D>(portion);
  for (const mesh of meshesOf(scene)) if (!wanted.has(mesh)) cover(mesh, undo);
  for (const mesh of portion) uncover(mesh, undo);
  try { return run(); } finally { restore(undo); }
}

/** Türen, Figuren und Gegenstände gehören zu keinem Raum, sie kommen mit dem ersten, der sie braucht. Hier gefragt und nicht gemerkt, sonst hielte das Aufwärmen jeden Raum fest, der später geht. */
function betweenRooms({ scene, rooms }: Stage): Mesh[] {
  const groups = new Set<Object3D>([...rooms.values()].map((r) => r.group));
  return scene.children.filter((o) => !groups.has(o)).flatMap(meshesOf);
}

/** Zählt ein Raum seine Instanzen erst, wenn er aktiv ist, steht hier noch three's Vorgabe `Infinity`. Damit bricht WebGPU mitten im
 * Bild ab, und auch die nächsten Bilder scheitern. Bis der Raum selbst zählt, genügt eine: Das Programm ist dasselbe. */
export function countInstances(meshes: readonly Mesh[]) {
  for (const { geometry } of meshes) if ((geometry as InstancedBufferGeometry).instanceCount === Infinity) (geometry as InstancedBufferGeometry).instanceCount = 1;
}

export async function createWarmup({ stage, first, compile, draw, reveal, warmed = () => [], portion = PORTION, settle, slice = () => 4 }: WarmupDeps, onProgress: (share: number) => void = () => {}): Promise<Warmup> {
  const { scene } = stage, warm = new WeakSet<Mesh>(), drawn = new WeakSet<Material>();
  const coldIn = (room: string) => { const cold = [...meshesOf(stage.room(room).group), ...betweenRooms(stage)].filter((m) => !warm.has(m)); countInstances(cold); return cold; };
  /** Nimmt aus `cold`, was in ein Bild darf. Übersetzt die Grafik erst beim Zeichnen, endet sie vor dem zweiten neuen Material. */
  const take = (cold: Mesh[]): Mesh[] => {
    let n = 0, fresh = 0;
    for (; n < Math.min(portion, cold.length); n++) {
      const added = [cold[n]!.material].flat().filter((m) => !drawn.has(m));
      if (settle && fresh && added.length) break;
      for (const m of added) drawn.add(m);
      fresh += added.length;
    }
    return cold.splice(0, n);
  };
  /** Die Schatten der Raumlampen zeichnet three nur, wenn im Bild etwas steht, das sie beleuchten. Figuren haben eigene Lampen. */
  const drawFirst = (part: readonly Mesh[]) => {
    const lit = [...stage.rooms.values()].filter((r) => r.group.visible).flatMap((r) => meshesOf(r.group)).filter(isSeen).slice(0, 1);
    try { only(scene, [...lit, ...part], draw); } catch (e) { console.error(`warmup.failed: Ausgeblendetes im Startraum kann beim ersten Auftritt stocken: ${String(e)}`); }
  };

  // Vor dem Titelbild stört nichts, also alles auf einmal: Die Grafik übersetzt dann mehrere Programme nebeneinander.
  const all = coldIn(first);
  await only(scene, all, compile);
  for (const m of all) warm.add(m);
  if (settle) for (const cold = [...all]; cold.length;) { drawFirst(take(cold)); await settle(); onProgress(1 - cold.length / all.length); }
  onProgress(1);
  for (const work of warmed(first)) while (work.next());
  // Den Startraum zeichnet ohnehin gleich das erste Bild, aber nur, was dort zu sehen ist. In WebGL2 ist schon alles gezeichnet.
  const unseen = all.splice(0).filter((m) => !settle && !isSeen(m));

  /**
   * Netz für Netz: Übergibt man three mehrere auf einmal, übersetzt es sie auch dann zu Ende, wenn inzwischen eine Fahrt beginnt.
   * Es wartet nicht auf jedes, aber offen ist höchstens eine Portion. Mehr muss eine Fahrt also nie abwarten.
   */
  const translate = async (room: string, meshes: readonly Mesh[], turn: () => Promise<void>) => {
    const open = new Set<Promise<void>>(), failed: unknown[] = [], check = () => { if (failed.length) throw failed[0]; };
    let end = -Infinity;
    try {
      for (const mesh of meshes) {
        const full = open.size >= portion;
        if (full) await Promise.race(open);
        // Auch nach dem Warten: Inzwischen kann eine Fahrt begonnen haben, oder niemand braucht den Raum noch.
        if (full || performance.now() >= end) { await turn(); end = performance.now() + slice(); }
        check();
        const one: Promise<void> = timed(`${room}: übersetzen`, () => alone(mesh, () => compile(mesh))).catch((e: unknown) => { failed.push(e); }).then(() => { open.delete(one); });
        open.add(one);
      }
    } finally { await Promise.all(open); } // Bricht jemand ab, geht der Raum erst, wenn nichts mehr an ihm übersetzt.
    check();
  };
  return {
    async heat(room, turn) {
      await turn();
      // Für ein einzelnes Mesh rechnet three die Eltern nicht nach. Ob sie spiegeln, steckt aber im Programm.
      scene.updateMatrixWorld();
      const cold = coldIn(room);
      await translate(room, cold, turn);
      while (cold.length) {
        await turn();
        const part = take(cold);
        timed(`${room}: zeichnen`, () => only(scene, part, draw));
        for (const m of part) warm.add(m);
      }
      // Danach eine Portion je Bild und nie während einer Fahrt
      for (const work of warmed(room)) do await turn(); while (timed(`${room}: Nacharbeit`, () => work.next()));
      await reveal(room);
    },
    async finish(turn) {
      while (unseen.length) {
        await turn();
        drawFirst(unseen.splice(0, portion));
      }
    },
  };
}

// Übersetzt die Programme der Räume, bevor man sie sieht: der Startraum vor dem Titelbild, die übrigen Säle dahinter in
// kleinen Portionen. Gebaut sind alle Räume von Anfang an, das kostet kaum Zeit. Das Übersetzen dauert zehnmal so lang.
//
// Eine Portion sind wenige Meshes. Alle anderen liegen so lange auf keiner Ebene. Erst übersetzt three die Farbe
// im Hintergrund (`compileAsync`), dann zeichnet ein Bild, das niemand sieht, die Portion samt Schatten.
import { Layers, type InstancedBufferGeometry, type Mesh, type Object3D } from "three/webgpu";
import type { Portions } from "./context.ts";
import type { Stage } from "./stage.ts";
import type { Transit } from "./transit.ts";

/** Meshes je Portion. Die meisten teilen sich ein Programm, deshalb zählt vor allem, wie viele neu sind. */
const PORTION = 12;
const NOTHING = new Layers();
NOTHING.mask = 0;

/** Dürfen weitere Räume übersetzen? Nicht in einer Fahrt und nicht in der Eröffnung (`quiet`), sonst stockte sie. Wartet aber schon jemand auf den Raum hinter der Tür, geht es immer. */
export const mayWarm = (quiet: boolean, { active, waiting }: Pick<Transit, "active" | "waiting">): boolean => waiting || (!quiet && !active);

export type Warmup = {
  /** Alle Programme des Raums stehen, er lässt sich ohne Stocken zeigen. */
  ready(room: string): boolean;
  /** Dieser Raum kommt als nächster dran, jemand steht schon vor seiner Tür. */
  first(room: string): void;
  /** Die übrigen Räume warten, bis `work` fertig ist: Beides zugleich hielte das Bild an. Nur ein gewünschter Raum wartet nicht. */
  after(work: Promise<unknown>): void;
  /** Erfüllt, wenn alle Räume bereit sind */
  readonly done: Promise<void>;
};

export type WarmupDeps = {
  stage: Stage;
  /** Räume in der Reihenfolge, in der sie drankommen */
  order: readonly string[];
  /** Übersetzt im Hintergrund, was gerade sichtbar ist */
  compile(): Promise<void>;
  /** Zeichnet, was gerade sichtbar ist, ohne dass es jemand sieht: für Schatten und Texturen */
  draw(): void;
  /** Wartet auf das nächste Bild des Spiels, länger, solange nichts stocken darf */
  turn(): Promise<void>;
  /** Zeichnet den ganzen Raum einmal durch die volle Bildkette, vor dem nächsten Bild */
  reveal(room: string): Promise<void>;
  /** Was die Pakete noch zu tun haben, sobald die Programme des Raums stehen, etwa seine Spiegelung aufnehmen */
  warmed?(room: string): readonly Portions[];
  portion?: number;
};

const meshesOf = (root: Object3D) => {
  const out: Mesh[] = [];
  root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) out.push(o as Mesh); });
  return out;
};

const isSeen = (mesh: Object3D) => { for (let o: Object3D | null = mesh; o; o = o.parent) if (!o.visible) return false; return true; };

/** Zeigt für `run` nur `portion`, auch Ausgeblendetes und was hinter der Kamera steht. Danach ist alles wie vorher. */
export function only<T>(scene: Object3D, portion: readonly Mesh[], run: () => T): T {
  const undo: (() => void)[] = [], wanted = new Set<Object3D>(portion);
  for (const mesh of meshesOf(scene)) {
    if (wanted.has(mesh)) continue;
    const { layers } = mesh;
    mesh.layers = NOTHING;
    undo.push(() => { mesh.layers = layers; });
  }
  for (const mesh of portion) {
    const { frustumCulled } = mesh;
    mesh.frustumCulled = false;
    undo.push(() => { mesh.frustumCulled = frustumCulled; });
    for (let o: Object3D | null = mesh; o && !o.visible; o = o.parent) { const hidden = o; hidden.visible = true; undo.push(() => { hidden.visible = false; }); }
    // Auch über einem sichtbaren Teil kann noch ein ausgeblendetes liegen.
    for (let o = mesh.parent; o; o = o.parent) if (!o.visible) { const hidden = o; hidden.visible = true; undo.push(() => { hidden.visible = false; }); }
  }
  try { return run(); } finally { for (const back of undo.reverse()) back(); }
}

/** Türen, Figuren und Gegenstände gehören zu keinem Raum, sie kommen mit dem ersten. Hier gefragt und nicht gemerkt, sonst hielte das Aufwärmen jeden Raum fest, der später geht. */
function betweenRooms({ scene, rooms }: Stage): Mesh[] {
  const groups = new Set<Object3D>([...rooms.values()].map((r) => r.group));
  return scene.children.filter((o) => !groups.has(o)).flatMap(meshesOf);
}

/** Zählt ein Raum seine Instanzen erst, wenn er aktiv ist, steht hier noch three's Vorgabe `Infinity`. Damit bricht WebGPU mitten im
 * Bild ab, und auch die nächsten Bilder scheitern. Bis der Raum selbst zählt, genügt eine: Das Programm ist dasselbe. */
export function countInstances(meshes: readonly Mesh[]) {
  for (const { geometry } of meshes) if ((geometry as InstancedBufferGeometry).instanceCount === Infinity) (geometry as InstancedBufferGeometry).instanceCount = 1;
}

/** Meldet es und gilt als erledigt */
const failed = (effect: string, e: unknown) => { console.error(`warmup.failed: ${effect}: ${String(e)}`); return true; };

export async function createWarmup({ stage, order, compile, draw, turn, reveal, warmed = () => [], portion = PORTION }: WarmupDeps, onProgress: (share: number) => void = () => {}): Promise<Warmup> {
  const { scene } = stage, left = [...order], ready = new Set<string>(), warm = new WeakSet<Mesh>();
  /** Im Startraum noch ausgeblendet, etwa ein Gast, der später kommt: übersetzt, aber noch nie samt Schatten gezeichnet */
  const unseen: Mesh[] = [];
  let wanted: string | undefined, held = 0, wake = () => {};
  const free = async () => { while (held > 0 && wanted === undefined) await new Promise<void>((go) => { wake = go; }); };

  const heat = async (room: string, first: boolean) => {
    const meshes = [...meshesOf(stage.room(room).group), ...(first ? betweenRooms(stage) : [])].filter((m) => !warm.has(m));
    countInstances(meshes);
    // Vor dem Titelbild stört nichts, also alles auf einmal: Die Grafik übersetzt dann mehrere Programme nebeneinander.
    const size = first ? meshes.length : portion;
    for (let i = 0; i < meshes.length; i += size) {
      if (!first) await free();
      const part = meshes.slice(i, i + size);
      await only(scene, part, compile);
      // Den Startraum zeichnet ohnehin gleich das erste Bild, aber nur, was dort zu sehen ist.
      if (first) unseen.push(...part.filter((m) => !isSeen(m)));
      else { await turn(); only(scene, part, draw); }
      for (const m of part) warm.add(m);
      onProgress(Math.min(1, (i + size) / meshes.length));
      // Ein anderer Raum ist dringender. Was hier fertig ist, bleibt fertig.
      if (wanted !== undefined && wanted !== room && !ready.has(wanted)) return false;
    }
    // Vor dem Titelbild am Stück, danach eine Portion je Bild und nie während einer Fahrt.
    for (const work of warmed(room)) do { if (!first) { await free(); await turn(); } } while (work.next());
    if (!first) await reveal(room);
    return true;
  };
  const finish = (room: string) => { ready.add(room); left.splice(left.indexOf(room), 1); if (wanted === room) wanted = undefined; };

  await heat(order[0]!, true);
  finish(order[0]!);
  const rest = async () => {
    // Die Schatten der Raumlampen zeichnet three nur, wenn im Bild etwas steht, das sie beleuchten. Figuren haben eigene Lampen.
    const lit = meshesOf(stage.room(order[0]!).group).filter(isSeen).slice(0, 1);
    while (unseen.length) {
      await free();
      await turn();
      const part = [...lit, ...unseen.splice(0, portion)];
      try { only(scene, part, draw); } catch (e) { failed("Ausgeblendetes im Startraum kann beim ersten Auftritt stocken", e); }
    }
    while (left.length) {
      await free();
      const room = wanted ?? left[0]!;
      await turn();
      // Lieber stockt der Raum beim ersten Zeigen, als dass der Wechsel dorthin für immer schwarz bleibt.
      if (await heat(room, false).catch((e: unknown) => failed(`„${room}“ kann beim ersten Betreten stocken`, e))) finish(room);
    }
  };
  return {
    ready: (room) => ready.has(room),
    first(room) { if (!ready.has(room)) { wanted = room; wake(); } },
    after(work) {
      const go = () => { held--; wake(); };
      held++;
      work.then(go, go);
    },
    done: rest(),
  };
}

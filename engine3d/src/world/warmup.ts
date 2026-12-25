// Übersetzt die Programme der Räume, bevor man sie sieht: der Startraum vor dem Titelbild, jeder weitere in kleinen Portionen,
// sobald er gebaut ist (roomHost.ts). Das Übersetzen dauert zehnmal so lang wie das Bauen.
//
// Eine Portion sind wenige Meshes. Erst übersetzt three ihre Farbe im Hintergrund (`compileAsync`), eines nach dem anderen, dann
// zeichnet ein Bild, das niemand sieht, die Portion samt Schatten. Alle anderen Meshes liegen so lange auf keiner Ebene.
import { Layers, type InstancedBufferGeometry, type Mesh, type Object3D } from "three/webgpu";
import type { Portions } from "./context.ts";
import { timed } from "./steps.ts";
import type { Stage } from "./stage.ts";
import type { Transit } from "./transit.ts";

/** Meshes je Portion. Die meisten teilen sich ein Programm, deshalb zählt vor allem, wie viele neu sind. */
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
  /** Übersetzt im Hintergrund, was gerade sichtbar ist */
  compile(): Promise<void>;
  /** Zeichnet, was gerade sichtbar ist, ohne dass es jemand sieht: für Schatten und Texturen */
  draw(): void;
  /** Zeichnet den ganzen Raum einmal durch die volle Bildkette, vor dem nächsten Bild */
  reveal(room: string): Promise<void>;
  /** Was die Pakete noch zu tun haben, sobald die Programme des Raums stehen, etwa seine Spiegelung aufnehmen */
  warmed?(room: string): readonly Portions[];
  portion?: number;
  /** So lange (ms) darf das Übersetzen ein Bild aufhalten */
  slice?(): number;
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

export async function createWarmup({ stage, first, compile, draw, reveal, warmed = () => [], portion = PORTION, slice = () => 4 }: WarmupDeps, onProgress: (share: number) => void = () => {}): Promise<Warmup> {
  const { scene } = stage, warm = new WeakSet<Mesh>();
  const coldIn = (room: string) => { const cold = [...meshesOf(stage.room(room).group), ...betweenRooms(stage)].filter((m) => !warm.has(m)); countInstances(cold); return cold; };

  // Vor dem Titelbild stört nichts, also alles auf einmal: Die Grafik übersetzt dann mehrere Programme nebeneinander.
  const all = coldIn(first);
  await only(scene, all, compile);
  for (const m of all) warm.add(m);
  onProgress(1);
  for (const work of warmed(first)) while (work.next());
  // Den Startraum zeichnet ohnehin gleich das erste Bild, aber nur, was dort zu sehen ist.
  const unseen = all.splice(0).filter((m) => !isSeen(m));

  /** Netz für Netz: Übergibt man three mehrere auf einmal, übersetzt es sie auch dann zu Ende, wenn inzwischen eine Fahrt beginnt. */
  const translate = async (room: string, part: readonly Mesh[], turn: () => Promise<void>) => {
    const running: Promise<void>[] = [];
    let end = -Infinity;
    try {
      for (const mesh of part) {
        if (performance.now() >= end) { await turn(); end = performance.now() + slice(); }
        running.push(timed(`${room}: übersetzen`, () => only(scene, [mesh], compile)));
      }
      await Promise.all(running);
    } finally { await Promise.allSettled(running); } // Bricht jemand ab, geht der Raum erst, wenn nichts mehr an ihm übersetzt.
  };
  return {
    async heat(room, turn) {
      for (const cold = coldIn(room); cold.length;) {
        const part = cold.splice(0, portion);
        await translate(room, part, turn);
        await turn();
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
        // Die Schatten der Raumlampen zeichnet three nur, wenn im Bild etwas steht, das sie beleuchten. Figuren haben eigene Lampen.
        const lit = [...stage.rooms.values()].filter((r) => r.group.visible).flatMap((r) => meshesOf(r.group)).filter(isSeen).slice(0, 1), part = [...lit, ...unseen.splice(0, portion)];
        try { only(scene, part, draw); } catch (e) { console.error(`warmup.failed: Ausgeblendetes im Startraum kann beim ersten Auftritt stocken: ${String(e)}`); }
      }
    },
  };
}

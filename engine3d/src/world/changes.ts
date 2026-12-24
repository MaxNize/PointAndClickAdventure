// Verwandlungen eines Raums (`changes` in world3d/<raum>/effekte.json): merkt die Netze vor, gibt ihnen die zweite Fassung ihres
// Materials und stellt je Bild, wie weit es ist. Nur Netze, die die Linie erreicht, zahlen dafür. Werte: docs/effekte.md
import { Matrix4, Vector3, Vector4, type InstancedMesh, type Material, type Mesh, type Object3D, type SkinnedMesh } from "three";
import { createRun, markChange, staysAsIs, type ChangeRun } from "../materials/changeState.ts";
import type { MaterialName } from "../materials/names.ts";
import type { ChangeLook } from "./effects.ts";

export type ChangePart = { to: string; from: "oben" | "unten" | readonly string[]; reach?: number | undefined };
export type ChangePlace = {
  /** Bezug der Ausgangspunkte und Maße, in Metern: der Raum */ base: Object3D;
  node(name: string): Object3D | undefined;
  material(name: MaterialName, mesh: Mesh): Material;
  /** „Bewegung verringern“: Der Stoff wechselt ohne Lauf */ calm?: () => boolean;
  /** Nach dem Tausch, etwa für die Lichter (stage.ts: `prepare`) */ changed(mesh: Mesh): void;
};
export type Changes = {
  /** Stand je Verwandlung, 0 bis 1. Was fehlt, steht auf 0. */ update(levels: ReadonlyMap<string, number>): void;
  /** Hält eine Verwandlung fest, `undefined` gibt sie wieder frei. Für Bilder und Tests. */ force(id: string, level: number | undefined): void;
  readonly ids: readonly string[];
};

/** Netze unter `root`, die sich verwandeln können. Klickkörper, Figuren, Leuchtendes und Glas gehören nicht dazu. */
export function changeable(root: Object3D): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((o) => {
    const mesh = o as Mesh, material = mesh.material as Material & { lights?: boolean; isRoomMaterial?: true };
    if (mesh.isMesh && !(mesh as SkinnedMesh).isSkinnedMesh && o.userData.target === undefined && o.userData.change === undefined && !Array.isArray(material) && material.isRoomMaterial && !staysAsIs(material.name)) found.push(mesh);
  });
  return found;
}

/** Ruft `visit` für jede Ecke in den Achsen von `toBase`, Instanzen mit ihrem Platz. */
function corners(mesh: Mesh, toBase: Matrix4, visit: (p: Vector3) => void) {
  const { position } = mesh.geometry.attributes, p = new Vector3(), own = new Matrix4(), many = (mesh as InstancedMesh).isInstancedMesh ? mesh as InstancedMesh : undefined;
  for (let n = 0; n < (many?.count ?? 1); n++) {
    if (many) { many.getMatrixAt(n, own); own.premultiply(toBase); } else own.copy(toBase);
    for (let i = 0; i < position.count; i++) visit(p.fromBufferAttribute(position, i).applyMatrix4(own));
  }
}

/** Verwandelt alles unter `root`, außer was schon aus diesem Stoff ist (Material heißt wie `to`, etwa vergoldete Ringe). Vor der ersten Bewegung aufrufen, denn gerechnet wird in Ruhe. `undefined`, wenn Ausgangspunkte fehlen. */
export function createChange(root: Object3D, def: ChangePart, look: ChangeLook, { base, node, material, changed }: ChangePlace): ChangeRun | undefined {
  base.updateWorldMatrix(true, true);
  root.updateWorldMatrix(true, true);
  const inverse = base.matrixWorld.clone().invert(), parts = changeable(root).filter((mesh) => (mesh.material as Material).name !== def.to).map((mesh) => ({ mesh, toRoom: inverse.clone().multiply(mesh.matrixWorld) }));
  let way: (p: Vector3) => number, from: Parameters<typeof createRun>[1];
  if (typeof def.from === "string") {
    const sign = def.from === "oben" ? -1 : 1;
    let first = Infinity;
    for (const { mesh, toRoom } of parts) corners(mesh, toRoom, (p) => { first = Math.min(first, p.y * sign); });
    from = { axis: new Vector4(0, sign, 0, -first) };
    way = (p) => p.y * sign - first;
  } else {
    const origins = def.from.flatMap((name) => { const o = node(name); if (!o) return []; o.updateWorldMatrix(true, false); return [new Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inverse)]; });
    if (!origins.length) return undefined;
    from = { origins };
    way = (p) => Math.min(...origins.map((o) => o.distanceTo(p)));
  }
  const run = createRun(look, from), spare = look.ragged + look.edge.width;
  let least = Infinity, most = 0;
  for (const { mesh, toRoom } of parts) {
    let near = Infinity, far = 0;
    corners(mesh, toRoom, (p) => { const d = way(p); near = Math.min(near, d); far = Math.max(far, d); });
    if (near > (def.reach ?? Infinity) + spare) continue;
    least = Math.min(least, near); most = Math.max(most, far);
    markChange(mesh, { run, toRoom });
    mesh.material = material((mesh.material as Material).name as MaterialName, mesh);
    changed(mesh);
  }
  run.limited = def.reach !== undefined && def.reach < most + spare;
  run.start = Math.min(least, most);
  run.end = run.limited ? def.reach! : most + spare;
  return run;
}

export function createChanges(defs: Readonly<Record<string, ChangePart & { asset?: string | undefined; node?: string | undefined }>>, looks: ReadonlyMap<string, ChangeLook>, place: ChangePlace & { asset(id: string): Object3D | undefined }): Changes {
  const runs = new Map<string, ChangeRun>(), held = new Map<string, number>(), seen = new Map<string, number>();
  // Ohne Lauf zählt nur, wohin es geht: Am Ziel gibt es keine Kante. Steht der Stand still (Pause), bleibt, was war.
  const still = (run: ChangeRun, was: number, now: number) => (now === was ? (now > 0 && now < 1 ? Math.round(run.at) : now) : now > was ? 1 : 0);
  for (const [id, def] of Object.entries(defs)) {
    const root = def.asset !== undefined ? place.asset(def.asset) : place.node(def.node!), look = looks.get(def.to), run = root && look && createChange(root, def, look, place);
    // Fehlt etwas, meldet es `npm run check` (effectChecks.ts). Mit einem Graukasten gibt es nichts zu verwandeln.
    if (run) runs.set(id, run);
  }
  return {
    ids: [...runs.keys()],
    update(levels) {
      const calm = place.calm?.() ?? false;
      for (const [id, run] of runs) {
        const now = levels.get(id) ?? 0, was = seen.get(id) ?? 0;
        run.at = held.get(id) ?? (calm ? still(run, was, now) : now);
        seen.set(id, now);
      }
    },
    force(id, level) {
      if (!runs.has(id)) throw new Error(`Keine Verwandlung „${id}“ in diesem Raum. Es gibt: ${[...runs.keys()].join(", ") || "keine"}`);
      if (level === undefined) held.delete(id); else held.set(id, level);
    },
  };
}

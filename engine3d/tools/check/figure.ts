// Misst eine Figur aus ihrer GLB: Haltung zu jedem Zeitpunkt eines Clips, Fußgleiten, Bodenkontakt, Breite in Ruhe.
import { AnimationMixer, Vector3, type AnimationClip, type Mesh, type Object3D, type SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export type Figure = {
  root: Object3D; clips: AnimationClip[]; bones: string[];
  /** Punkte aller Netze, x y z hintereinander. Ohne Clip in Ruhe. */
  points(clip?: string, t?: number, pick?: readonly number[]): Float64Array;
  meshes: SkinnedMesh[];
  /** Folgt dieser Punkt vor allem einem Fuß? */ onFoot(): (point: number) => boolean;
};

export async function loadFigure(glb: Uint8Array): Promise<Figure> {
  const { scene: root, animations: clips } = await new GLTFLoader().parseAsync(glb.slice().buffer as ArrayBuffer, ""), meshes: SkinnedMesh[] = [], bones: string[] = [], mixer = new AnimationMixer(root);
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) meshes.push(o as SkinnedMesh); if ((o as { isBone?: boolean }).isBone) bones.push(o.name); });
  const starts = meshes.map((_, i) => meshes.slice(0, i).reduce((s, m) => s + m.geometry.attributes.position.count, 0)), total = meshes.reduce((s, m) => s + m.geometry.attributes.position.count, 0), v = new Vector3();
  return {
    root, clips, bones, meshes,
    onFoot() {
      const marks = meshes.flatMap(({ skeleton, geometry }) => {
        const { skinIndex, skinWeight } = geometry.attributes, feet = new Set(skeleton.bones.flatMap((b, i) => (/^(foot|toe)_/.test(b.name) ? [i] : [])));
        return Array.from({ length: skinIndex.count }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + (feet.has(skinIndex.getComponent(i, k)) ? skinWeight.getComponent(i, k) : 0), 0) > 0.5);
      });
      return (point) => marks[point];
    },
    points(name, t = 0, pick) {
      mixer.stopAllAction();
      if (name !== undefined) {
        const clip = clips.find((c) => c.name === name);
        if (!clip) throw new Error(`Kein Clip „${name}“`);
        mixer.clipAction(clip).play();
        mixer.setTime(Math.min(t, clip.duration - 1e-6));
      }
      root.updateMatrixWorld(true);
      const list = pick ?? Array.from({ length: total }, (_, i) => i), out = new Float64Array(list.length * 3);
      let m = 0;
      list.forEach((i, k) => {
        while (m + 1 < meshes.length && i >= starts[m + 1]) m++;
        while (i < starts[m]) m--;
        meshes[m].getVertexPosition(i - starts[m], v).applyMatrix4(meshes[m].matrixWorld).toArray(out, k * 3);
      });
      return out;
    },
  };
}

/** Dreiecke aller Netze, ohne Klickkörper, wie `checkGlb` sie zählt. */
export function trianglesOf({ root }: Pick<Figure, "root">): number {
  let sum = 0;
  root.traverse((o) => {
    const { isMesh, geometry, userData, count = 1 } = o as Mesh & { count?: number };
    if (isMesh && !String(userData.name).startsWith("hotspot:")) sum += ((geometry.index ?? geometry.attributes.position).count / 3) * count;
  });
  return sum;
}

export type StepReport = { /** Weiteste Strecke, die ein aufliegender Punkt über den Boden rutscht, in Metern. */ slip: number; /** Tiefster Punkt unter dem Boden. */ sink: number; /** Längste Zeit ohne Bodenkontakt in Sekunden. */ airborne: number };

/**
 * Verfolgt die Sohle: Wer aufliegt, muss sich mit dem Boden bewegen (`stride` je Zyklus nach hinten). `onlyFeet`: Nur Punkte an
 * den Füßen zählen, sonst jeder Punkt am Boden. Bei gelieferten Figuren steht oft eine Requisite dort, die keine Sohle ist.
 */
export function measureSteps(figure: Figure, clip: string, seconds: number, stride: number, samples = 144, onlyFeet = false): StepReport {
  const rest = figure.points(), floor = Array.from({ length: rest.length / 3 }, (_, i) => i).filter((i) => rest[i * 3 + 1] < 0.004), onFoot = onlyFeet ? floor.filter(figure.onFoot()) : [], sole = onFoot.length ? onFoot : floor;
  if (!sole.length) throw new Error("Keine Sohle am Boden gefunden");
  const from = new Map<number, [number, number]>(), dt = seconds / samples, contact = 0.0025;
  let slip = 0, sink = 0, airborne = 0, air = 0;
  for (let s = 0; s <= samples * 1.5; s++) {
    const t = s * dt, p = figure.points(clip, t % seconds, sole), ground = (stride * t) / seconds;
    let touching = false;
    sole.forEach((id, k) => {
      const x = p[k * 3], y = p[k * 3 + 1], z = p[k * 3 + 2] + ground; // Lage auf dem Boden
      sink = Math.max(sink, -y);
      if (y > contact) { from.delete(id); return; }
      touching = true;
      const start = from.get(id);
      if (start) slip = Math.max(slip, Math.hypot(x - start[0], z - start[1])); else from.set(id, [x, z]);
    });
    air = touching ? 0 : air + dt;
    airborne = Math.max(airborne, air);
  }
  return { slip, sink, airborne };
}

/** Breite in Metern, auch im Stand, wenn die Figur atmet und das Gewicht verlagert. */
export function widthAtRest(figure: Figure): number {
  const idle = figure.clips.find((c) => c.name === "idle"), poses = [figure.points(), ...(idle ? [0, 0.25, 0.5, 0.75].map((t) => figure.points("idle", t * idle.duration)) : [])];
  return Math.max(...poses.map((p) => { let low = Infinity, high = -Infinity; for (let i = 0; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); } return high - low; }));
}

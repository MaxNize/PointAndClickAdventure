// Cura am Steuer und Vita hinter ihr, solange das Gefährt läuft. Es sind Abzüge der echten Figuren mit deren Material, also
// ohne neue Programme. Jedes Bild übernehmen sie die Ruhebewegung ihres Vorbilds und beugen sich dann in den Sitz.
import { BufferGeometry, MathUtils, Vector4, type Object3D, type SkinnedMesh } from "three/webgpu";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { FigureNight } from "../../materials/night.ts";
import { freeTree } from "../../world/freeRoom.ts";

/** Augen und Mund fehlen hier mit Absicht: Geschrumpft verschwinden sie, sonst stünde im Profil ein heller Strich hinter der Scheibe. */
const BODY = /^(root|hips|spine|chest|neck|head|jaw|hair|shoulder|upperarm|forearm|hand|thumb|finger|index|middle|ring|pinky|thigh|shin|foot|toe)/;
/** Beugung in Grad. `reach`: Oberarme nach vorn, ans Steuer oder in den Schoß */
const bend = (reach: number): Record<string, number> => Object.fromEntries(["l", "r"].flatMap((s) => [[`thigh_${s}`, -84], [`shin_${s}`, 82], [`upperarm_${s}`, -reach], [`forearm_${s}`, -28]]));
/** Unterschenkel und Füße reichten durch den Boden bis unter den Rumpf. Durchs Fenster sieht man sie nie, deshalb schrumpfen sie ins Knie. */
const LOWER_LEG = /^shin_/, GONE = 0.02;
/** Umhang und Korb liegen im Sitzen neben dem Körper. Gerafft lägen sie als heller Knäuel im Schoß, deshalb fehlen sie ganz. */
const LEFT_OUT = /^(umhang|prop)/;
/** Stufe des Figurenlichts (materials/night.ts, `known`). Hinter der Scheibe zeichnet die mittlere am besten: fast schwarz, mit warmem Saum vor dem hellen Abend. */
const BEHIND_GLASS = 1;
/**
 * Lichtsaum im Gegenlicht (`edge` in night.ts): Farbe mal rgb, Schärfe mal w. Mit dem Saum der Stufe hatten Gesicht, Hals und Bluse
 * die Farbe des Himmels, und Cura sah hohl aus. Er ist hier schmaler, oranger und dunkler als der Himmel. Am Gesicht ist er am
 * schärfsten, sonst löst sich das Profil auf. Am Haar bleibt ein Hauch: Aus hellen Strähnen macht die Bewegungsunschärfe ein Punktraster.
 */
export const EDGE = new Vector4(1, 0.6, 0.38, 3), EDGES: Readonly<Record<string, Vector4>> = { gesicht: new Vector4(1, 0.6, 0.38, 6), haar: new Vector4(0.25, 0.15, 0.1, 3) };
/** Das Leuchtband am Schultertuch. Bei der Belichtung der Fahrt wird es weiß und steht als Loch in der Silhouette. */
const TOO_BRIGHT = /^stoff-leuchtend-dunkel$/;
const HEAD = { rate: 0.9, nod: 1.6 };

export type Seated = { root: Object3D; update(time: number): void; dispose(): void };

/** Dasselbe Netz ohne die Dreiecke, die ganz an Knochen aus `LEFT_OUT` hängen. Ecken und damit das Programm bleiben gemeinsam. `true`: Das Netz hat jetzt eine eigene Geometrie. */
function trim(mesh: SkinnedMesh): boolean {
  const { geometry: from, skeleton } = mesh, joints = from.attributes.skinIndex, weights = from.attributes.skinWeight, { index } = from;
  if (!index || !joints || !weights || !skeleton.bones.some((b) => LEFT_OUT.test(b.name))) return false;
  const away = Array.from({ length: joints.count }, (_, i) => {
    const heaviest = [0, 1, 2, 3].reduce((best, k) => (weights.getComponent(i, k) > weights.getComponent(i, best) ? k : best), 0);
    return LEFT_OUT.test(skeleton.bones[joints.getComponent(i, heaviest)]!.name);
  }), kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) { const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (!corners.every((c) => away[c])) kept.push(...corners); }
  if (kept.length === index.count) return false;
  // Nichts übrig, etwa der Kolben in der Hand: Ein Netz ohne Dreiecke wäre ein leerer Zeichenaufruf.
  if (kept.length === 0) { mesh.visible = false; return false; }
  const g = new BufferGeometry();
  for (const [name, attribute] of Object.entries(from.attributes)) g.setAttribute(name, attribute);
  mesh.geometry = g.setIndex(kept);
  return true;
}

/** `seat`: Knoten des Sitzes, vorn ist +z */
export function seat(source: Object3D, seat: Object3D, reach: number): Seated {
  const root = clone(source), own: Object3D[] = [], from: Object3D[] = [], angles = bend(reach);
  root.traverse((o) => { own.push(o); o.frustumCulled = false; });
  source.traverse((o) => { from.push(o); });
  // `clone` schreibt die Angaben je Netz als JSON ab. Aus der Farbe der Seele wird dabei eine Zahl, und die Gesichter leuchten hellblau.
  own.forEach((o, i) => { const { userData } = from[i]!, figure = userData.figure as Partial<FigureNight> | undefined; o.userData = figure ? { ...userData, figure: { ...figure, known: BEHIND_GLASS, edge: EDGES[o.name] ?? EDGE } } : userData; if (TOO_BRIGHT.test(o.name)) o.visible = false; });
  const trimmed = own.filter((o): o is SkinnedMesh => (o as SkinnedMesh).isSkinnedMesh && trim(o as SkinnedMesh));
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.visible = true;
  const bones = own.map((o, i) => [o, from[i]!] as const).filter(([o]) => (o as { isBone?: boolean }).isBone), hips = bones.find(([o]) => o.name === "hips")?.[0];
  seat.add(root);
  return {
    root,
    update(time) {
      for (const [bone, model] of bones) {
        bone.position.copy(model.position); bone.quaternion.copy(model.quaternion);
        const angle = angles[bone.name];
        if (angle !== undefined) bone.rotateX(angle * MathUtils.DEG2RAD);
        // Rock und Umhang hingen durch den Boden: im Sitzen auf den Schoß gerafft
        if (!BODY.test(bone.name)) bone.scale.setScalar(0.12);
        if (LOWER_LEG.test(bone.name)) bone.scale.setScalar(GONE);
        if (bone.name === "head") bone.rotateX(HEAD.nod * MathUtils.DEG2RAD * Math.sin(time * HEAD.rate * 2 * Math.PI + reach));
      }
      if (hips) root.position.y = 0.1 - hips.position.y;
    },
    dispose() {
      // Die Ecken gehören dem Vorbild auf dem Platz. Gäbe das Netz sie mit seiner Geometrie her, nähme three auch ihm die Puffer.
      // Erst das Netz abmelden: Was es zuletzt gezeichnet hat, merkt sich three samt Ecken.
      for (const mesh of trimmed) {
        (mesh as unknown as { dispatchEvent(e: { type: string }): void }).dispatchEvent({ type: "dispose" });
        for (const name of Object.keys(mesh.geometry.attributes)) mesh.geometry.deleteAttribute(name);
      }
      freeTree(root);
    },
  };
}

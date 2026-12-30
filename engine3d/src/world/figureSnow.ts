// Schnee auf einer Figur: welche ihrer Netze ihn tragen und wie viel. Wer keinen hat, behält sein gewöhnliches Material.
import { Matrix4, SkinnedMesh, Vector2, Vector3, type Bone, type Material, type Mesh, type Object3D } from "three/webgpu";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { castOf } from "@engine/core/scene/placement.ts";
import type { Library } from "../materials/library.ts";
import { addSnowBed } from "../materials/snowBed.ts";
import { isSnowy, type SnowData, type SnowyName } from "../materials/settled.ts";
import { SNOW_TWIN } from "./figureNames.ts";
import { dress } from "./figureShade.ts";
import type { Room3D } from "./schema.ts";

export type FigureSnow = {
  readonly amount: number;
  /** 0 keiner bis 1 überall, wo er liegen kann. Ab dem ersten Mal über 0 bleibt das Programm mit Schnee, bis `clear`. */
  set(amount: number): void;
  /** Zurück auf das gewöhnliche Material, etwa beim Wechsel in einen Raum ohne Schnee */
  clear(): void;
  /**
   * Vor dem Aufwärmen des Raums, in dem es schneit, sonst übersetzte die Grafik beim ersten Schnee und das Bild stockte. `worn`: Die
   * Figur gehört diesem Raum und trägt die Fassung mit Schnee von Anfang an, noch ohne welchen. Sonst (Spielfigur) bekommt sie
   * ausgeblendete Zwillinge ihrer Netze, die bleiben und an denen Licht und Aufwärmen die Fassung finden.
   */
  prepare(worn: boolean): void;
  /** Rechnet je Netz, wo Schnee liegen kann, ein Netz je Schritt. Ganz, bevor die Figur in die Szene kommt: Danach darf die Form keinen Wert mehr dazubekommen (snowBed.ts). */
  lay(): Generator<string, void>;
};

/** Bleibt in diesem Raum Schnee auf Figuren liegen? */
export const snowsOnFigures = ({ emitters }: Pick<Room3D, "emitters">): boolean => Object.values(emitters).some((e) => (e.figures ?? 0) > 0);
/** Figuren, auf denen irgendwo im Spiel Schnee liegen kann: alle aus solchen Räumen und wen man spielt. Leer, wenn es keinen solchen Raum gibt. */
export function snowyFigures(worlds: ReadonlyMap<string, Pick<Room3D, "emitters">>, { rooms }: Pick<ContentIndex, "rooms">, players: Iterable<string>): Set<string> {
  const places = [...worlds].filter(([, world]) => snowsOnFigures(world));
  return new Set(places.length ? [...players, ...places.flatMap(([id]) => castOf(rooms.get(id)?.def ?? {}))] : []);
}

/** Gestalt, die bei Fremden an der Stelle von Leuchtendem steht (acquaintance.ts). Dort liegt nie Schnee. */
const VEIL = /-fremd$/;

/** Von der Mitte des Oberarms aufwärts, in Bindehaltung: Von Unterarmen, Händen und Rock fällt er beim Bewegen ab. */
function fromOf(mesh: Mesh): Vector2 | undefined {
  const { skeleton } = mesh as SkinnedMesh, joint = (name: string) => { const i = skeleton?.bones.findIndex((b: Bone) => b.name === name) ?? -1; return i < 0 ? undefined : new Vector3().setFromMatrixPosition(new Matrix4().copy(skeleton.boneInverses[i]!).invert()).y; };
  const elbow = joint("forearm_l"), arm = joint("upperarm_l");
  return elbow === undefined || arm === undefined ? undefined : new Vector2(elbow + (arm - elbow) * 0.4, elbow + (arm - elbow) * 0.75);
}

/** Nach `stage.prepare` aufrufen: Erst dann tragen die Netze ihre Oberflächen. `library` ist dieselbe wie dort. */
export function createFigureSnow(root: Object3D, library: Library): FigureSnow {
  const parts: { mesh: Mesh; name: SnowyName; plain: Material; from: Vector2 | undefined }[] = [];
  root.traverse((o) => {
    const mesh = o as Mesh, material = mesh.material as Material | undefined;
    if (!mesh.isMesh || !material || !isSnowy(material.name) || VEIL.test(mesh.name)) return;
    parts.push({ mesh, name: material.name, plain: material, from: fromOf(mesh) });
  });
  let amount = 0, always = false, twins = false;
  const wear = () => { for (const { mesh, name } of parts) dress(mesh, library.settled(name)); };
  return {
    get amount() { return amount; },
    set(next) {
      amount = Math.min(1, Math.max(0, next));
      for (const { mesh, from } of parts) Object.assign(mesh.userData, { snow: amount, ...(from ? { snowFrom: from } : {}) } satisfies SnowData);
      if (amount > 0) wear();
    },
    clear() {
      amount = 0;
      for (const { mesh, plain } of parts) { delete mesh.userData.snow; delete mesh.userData.snowFrom; if (!always) dress(mesh, plain); }
    },
    *lay() {
      yield "Körper"; // Den zu bauen dauert selbst seine Zeit.
      for (const { mesh, name } of parts) if (name !== "figur-haar" && addSnowBed(mesh.geometry)) yield `Schneefläche ${mesh.name}`; // Haar liest schon acht Werte je Ecke
    },
    prepare(worn) {
      if (worn) { always = true; wear(); }
      if (worn || twins) return;
      twins = true;
      for (const { mesh, name } of parts) {
        if (!(mesh as SkinnedMesh).isSkinnedMesh) continue;
        const { skeleton, bindMatrix, geometry, castShadow, receiveShadow, frustumCulled } = mesh as SkinnedMesh, twin = new SkinnedMesh(geometry, library.settled(name));
        // Dieselben Angaben wie das Netz: Licht und Aufwärmen sollen keinen Unterschied sehen.
        Object.assign(twin, { name: `${mesh.name}${SNOW_TWIN}`, userData: mesh.userData, visible: false, castShadow, receiveShadow, frustumCulled });
        twin.bind(skeleton, bindMatrix);
        mesh.parent!.add(twin);
      }
    },
  };
}

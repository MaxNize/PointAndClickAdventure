// Papier am Brett (FA-E-62): Stücke und Unterlage matt, mit den Farben aus dem Asset. Schrift ist ein eigenes Netz und bekommt deshalb
// dieselben Schatten und dieselbe Spur wie das Papier darunter.
import type { LightsNode, Mesh, NodeMaterial, Object3D } from "three/webgpu";
import { materialColor, mrt, vec4, velocity } from "three/tsl";
import { createLibrary } from "../../../materials/library.ts";
import type { F, V3 } from "../../../materials/surface.ts";

type Skin = { /** Was Schatten und Plätze vom Licht übrig lassen */ light: F; /** Spur der bewegten Stücke */ trail: F };
const matte = (m: NodeMaterial, { light, trail }: Skin) => {
  // Einfache Materialien wie `schnitt` haben nur eine feste Farbe.
  m.colorNode = ((m.colorNode ?? materialColor) as V3).mul(light);
  m.envNode = null;
  m.mrtNode = mrt({ velocity: vec4(velocity.xy, trail.mul(0.9), 1) });
  m.needsUpdate = true;
};

/** Unterlage und Stücke haben je eine Bibliothek: Dasselbe Papier braucht auf beiden ein anderes Material. */
export function createPaper(lights: LightsNode, skins: { mat: Skin; piece: Skin }) {
  const mat = createLibrary({ lights }), piece = createLibrary({ lights });
  const materials = (root: Object3D) => { const all = new Set<NodeMaterial>(); root.traverse((o) => { if ((o as Mesh).isMesh) all.add((o as Mesh).material as NodeMaterial); }); return all; };
  return {
    /** `sheet`: die Unterlage in `root`, alles andere darin zählt zu den Stücken */
    dress(root: Object3D, sheet: Object3D) {
      mat.apply(sheet); piece.apply(root);
      const below = materials(sheet);
      for (const m of materials(root)) matte(m, below.has(m) ? skins.mat : skins.piece);
    },
    dispose() { mat.dispose(); piece.dispose(); },
  };
}

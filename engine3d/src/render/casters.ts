// Welche Schattenwerfer ruhen, welche bewegen sich? Einmal je Bild für die ganze Szene festgestellt, nicht je Lampe: In der
// Türfahrt brauchen zwei Lampen dieselbe Antwort. Niemand meldet etwas an, der Wächter vergleicht jedes sichtbare Netz mit
// dem letzten Bild. Ruhendes und Bewegtes liegen danach zusätzlich auf eigenen Ebenen, die nur Schattenkameras sehen
// (shadowCache.ts). Kommt ohne Renderer aus.
import { coverOf, settleCover } from "./casterCovers.ts";
import type { BufferGeometry, InstancedMesh, Material, Mesh, NodeMaterial, Object3D, SkinnedMesh } from "three/webgpu";

/** Zusätzliche Ebenen der Schattenwerfer. Ebene 0 ist das Bild, 1 gehört den Klickzielen. */
export const REST_LAYER = 29, MOVING_LAYER = 30;
/** Nach so vielen Bildern ohne Änderung zählt ein bewegtes Netz wieder als ruhend. */
export const CALM_FRAMES = 120;

/** `rest` und `moving` zählen hoch, sobald sich auf der jeweiligen Seite etwas ändert. `movers`: Netze auf der bewegten Seite */
export type CasterState = { readonly rest: number; readonly moving: number; readonly movers: number };
export type CasterWatch = {
  /** Einmal je Bild, die Weltmatrizen müssen stimmen. Gibt immer dasselbe Objekt zurück. */
  look(scene: Object3D): CasterState;
};

type Caster = {
  tick: number; quiet: number; moves: boolean;
  /** Bewegt sich im Shader oder an Knochen, das sieht man von hier aus nicht */ always: boolean;
  at: number[]; geometry: BufferGeometry | undefined; position: number; count: number; instances: number; material: Material | Material[] | undefined; version: number; shown: number; gone: number;
};

/**
 * Ausgeblendetes (director/fade.ts) geht mit seiner Maske in den Schatten, der Anteil steht am Netz und wird verglichen.
 * Ebenso, was sich auflöst (materials/dissolveState.ts): `gone` am Netz. Vor und nach dem Lauf ruht es.
 * Jede andere Maske (Füllstand einer Flüssigkeit) und jede Verformung kann sich ohne Spuren am Netz ändern.
 */
function movesInShader(m: Material, hasShare: boolean): boolean {
  const { positionNode, castShadowPositionNode, maskNode, maskShadowNode, colorNode } = m as NodeMaterial & { castShadowPositionNode?: unknown; maskShadowNode?: unknown };
  return Boolean(positionNode || castShadowPositionNode || (!hasShare && (maskNode || maskShadowNode)) || (colorNode && (m.alphaTest > 0 || m.alphaHash)));
}

/** Anteile am Netz, -1: keine Angabe */
const sharesOf = ({ userData: { shown = -1, gone = -1 } }: Object3D): { shown: number; gone: number } => ({ shown: shown as number, gone: gone as number });

export function createCasterWatch(calm = CALM_FRAMES): CasterWatch {
  const known = new WeakMap<Object3D, Caster>(), state = { rest: 0, moving: 0, movers: 0 };
  let tick = 0, last: Caster[] = [], now: Caster[] = [];
  const met: NonNullable<ReturnType<typeof coverOf>>[] = [], casts = (o: Object3D) => { const c = known.get(o); return c?.tick === tick && c.moves; };

  /** Übernimmt den Stand des Netzes und sagt, ob er anders ist als der gemerkte. */
  const changed = (o: Mesh, c: Caster): boolean => {
    let other = false;
    const { elements } = o.matrixWorld, { geometry, material } = o, { instanceMatrix, count: instances = 0 } = o as unknown as Partial<InstancedMesh>;
    for (let i = 0; i < 16; i++) if (c.at[i] !== elements[i]) { c.at[i] = elements[i]!; other = true; }
    const position = (geometry.attributes.position as { version?: number } | undefined)?.version ?? 0, count = instanceMatrix ? instances : geometry.drawRange.count, moved = instanceMatrix?.version ?? 0, { shown, gone } = sharesOf(o);
    if (c.geometry !== geometry || c.position !== position || c.count !== count || c.instances !== moved || c.shown !== shown || c.gone !== gone) { Object.assign(c, { geometry, position, count, instances: moved, shown, gone }); other = true; }
    let version = 0;
    if (Array.isArray(material)) for (const m of material) version += m.version; else version = material.version;
    if (c.material !== material || c.version !== version) {
      Object.assign(c, { material, version, always: Boolean((o as SkinnedMesh).isSkinnedMesh || o.morphTargetInfluences?.length) || [material].flat().some((m) => movesInShader(m, shown >= 0 || gone >= 0)) });
      other = true;
    }
    return other;
  };

  const visit = (o: Object3D) => {
    if (!o.castShadow || !(o as Mesh).geometry || !(o.layers.mask & 1)) return;
    let c = known.get(o);
    if (!c) known.set(o, (c = { tick: -1, quiet: 0, moves: false, always: false, at: [], geometry: undefined, position: 0, count: 0, instances: 0, material: undefined, version: 0, shown: -1, gone: -1 }));
    const isNew = c.tick !== tick - 1, moved = changed(o as Mesh, c);
    if (isNew) { c.moves = c.always; c.quiet = 0; if (c.moves) state.moving++; else state.rest++; }
    else if (moved || c.always) { if (!c.moves) state.rest++; c.moves = true; c.quiet = 0; state.moving++; }
    else if (c.moves && ++c.quiet >= calm) { c.moves = false; state.rest++; state.moving++; }
    if (c.moves) state.movers++;
    // Jedes Mal: Wer die Ebenen des Netzes neu setzt, löscht auch diese.
    o.layers.mask = c.moves ? (o.layers.mask | (1 << MOVING_LAYER)) & ~(1 << REST_LAYER) : (o.layers.mask | (1 << REST_LAYER)) & ~(1 << MOVING_LAYER);
    c.tick = tick;
    now.push(c);
  };
  return {
    look(scene) {
      tick++;
      state.movers = 0;
      scene.traverseVisible((o) => { visit(o); const cover = o.castShadow && coverOf(o); if (cover) met.push(cover); });
      for (const cover of met) settleCover(cover, MOVING_LAYER, casts); // erst jetzt: Vorher steht nicht fest, wer alles wirft
      met.length = 0;
      for (const c of last) if (c.tick !== tick) { if (c.moves) state.moving++; else state.rest++; }
      [last, now] = [now, last];
      now.length = 0;
      return state;
    },
  };
}

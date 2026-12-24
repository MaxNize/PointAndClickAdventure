// Stellt die Clips der GLB auf die Zeiten aus drives.ts. Die Uhr läuft dort, der Mixer rechnet nur Haltungen und nur,
// wenn sich eine Zeit geändert hat. So kostet ein ruhender Vorhang nichts.
import { AnimationMixer, type AnimationAction, type SkinnedMesh } from "three";
import type { LoadedAsset } from "./assets.ts";
import type { RoomDrives } from "./drives.ts";

export function createClipPlayer(clips: RoomDrives["clips"], asset: (id: string) => LoadedAsset | undefined): () => void {
  const players = [...Map.groupBy(clips, (c) => c.asset)].flatMap(([id, list]) => {
    const built = asset(id), mixer = built && new AnimationMixer(built.root);
    const actions = list.flatMap((state) => { const clip = built?.clips.find((c) => c.name === state.clip); return clip ? [{ state, action: mixer!.clipAction(clip).play() as AnimationAction, shown: -1 }] : []; });
    // Die Hüllkugel gilt für die Bindehaltung, ein geraffter Vorhang fiele am Bildrand sonst weg.
    built?.root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) o.frustumCulled = false; });
    return actions.length ? [{ mixer: mixer!, actions }] : [];
  });
  return () => {
    for (const { mixer, actions } of players) {
      let moved = false;
      for (const a of actions) {
        if (a.shown === a.state.time) continue;
        moved = true;
        a.action.time = a.shown = a.state.time;
        // Eine ruhende Schleife gibt ihre Knoten frei, sonst mischten sich zwei Schleifen am selben Flügel (zucken, fliegen).
        a.action.setEffectiveWeight(a.state.mode === "loop" && a.state.time === 0 ? 0 : 1);
      }
      if (moved) mixer.update(0);
    }
  };
}

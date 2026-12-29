// Was beim Kommen und Gehen eines Raums an der Szene geschieht (Ablauf: src/world/roomHost.ts): Dateien, Bühne, Figuren, Pakete,
// Übersetzen, und rückwärts wieder weg. Die Reihenfolge ist fest: Das Licht nimmt beim `entering` der Pakete die Figuren auf.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import type { LoadedLight } from "../render/baked/loadLights.ts";
import type { Actors } from "../world/actors.ts";
import type { LoadedAsset } from "../world/assets.ts";
import type { AssetStore } from "../world/assetStore.ts";
import type { RoomExit } from "../world/roomExit.ts";
import type { RoomWork } from "../world/roomHost.ts";
import type { Features } from "../world/runFeatures.ts";
import type { Room3D } from "../world/schema.ts";
import type { Stage } from "../world/stage.ts";
import type { Warmup } from "../world/warmup.ts";

export type Rooms3D = { content: ContentIndex; worlds: ReadonlyMap<string, Room3D> };
/** Alles, was ein Raum an GLB braucht: Hülle, Türen und Möbel, Übergaben, Bretter, Figuren, Gegenstände. Was nicht gebaut ist, fehlt einfach. */
export function assetsOf(id: string, { content, worlds }: Rooms3D): string[] {
  const { characters = [], items = [] } = content.rooms.get(id)!.def;
  return [...new Set([`${id}-huelle`, ...worlds.get(id)!.assets.map((a) => a.id), ...Object.values(worlds.get(id)!.gives).map((g) => g.asset), ...Object.values(worlds.get(id)!.boards).map((b) => b.asset), ...characters.map((c) => c.character), ...items.map((i) => i.item)])];
}

type Deps = Rooms3D & {
  built: readonly string[]; store: AssetStore;
  /** Lichtdatei eines Raums. `undefined`, wenn sie nicht lädt */
  light(room: string): Promise<LoadedLight | undefined>;
  hasLight(room: string): boolean;
  /** Was jedem Raum beim letzten Laden fehlte. Der Startraum steht schon darin (roomFiles.ts). */
  lost: Map<string, readonly string[]>;
  /** Dieselbe Karte wie in `WorldContext.baked` */
  baked: Map<string, LoadedLight>;
  runtime: Runtime; stage: Stage; actors: Actors; features: Features; exit: RoomExit; warmup: Warmup;
  /** Neue Lampen nehmen die eingestellte Schattenstufe an (graphicsControl.ts). */
  newLamps(): void;
  /** Lädt eine Datei noch einmal, `false`, wenn sie fehlt */
  reachable(url: string): Promise<boolean>;
};
/** Was einem Raum fehlt, obwohl es gebaut ist, als Adressen. `light`: Hat er eine Lichtdatei, und ist sie da? */
export const gapsOf = (id: string, wanted: readonly string[], assets: ReadonlyMap<string, unknown>, light: { has: boolean; came: boolean }): string[] =>
  [...wanted.filter((a) => !assets.has(a)).map((a) => `/${a}.glb`), ...(light.has && !light.came ? [`/licht/${id}.bin`] : [])];

export type RoomFiles = { assets: ReadonlyMap<string, LoadedAsset>; light?: LoadedLight | undefined };

export function createRoomWork({ content, worlds, built, store, light, hasLight, lost, baked, runtime, stage, actors, features, exit, warmup, newLamps, reachable }: Deps): RoomWork<RoomFiles> {
  const wantedOf = (id: string) => assetsOf(id, { content, worlds }).filter((a) => built.includes(a));
  return {
    async load(id, signal) {
      const [assets, own] = await Promise.all([store.want(id, wantedOf(id), signal), hasLight(id) ? light(id) : undefined]);
      const gone = gapsOf(id, wantedOf(id), assets, { has: hasLight(id), came: own !== undefined });
      lost.set(id, gone);
      return { files: { assets, light: own }, missing: gone.length > 0 };
    },
    *build(id, files) {
      const assets = files?.assets ?? new Map<string, LoadedAsset>();
      yield* stage.adding(id, assets);
      yield "Bühne";
      yield* actors.entering(id, assets);
      if (files?.light) baked.set(id, files.light);
      try { yield* features.entering(id); } finally { baked.delete(id); }
      newLamps();
      stage.sync(runtime.state, { snap: true, room: id });
      yield "Stand";
    },
    warm: (id, turn) => warmup.heat(id, turn),
    free(id) {
      if (stage.rooms.has(id)) exit.leave(id);
      else store.release(id);
    },
    complete: async (id) => (await Promise.all((lost.get(id) ?? []).map(reachable))).every(Boolean),
  };
}

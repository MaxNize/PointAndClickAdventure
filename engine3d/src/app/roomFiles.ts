// Dateien der Räume: GLB über das gemeinsame Lager, Lichtdateien frisch je Besuch. Vor dem Titel lädt nur, was der Startraum
// und die Spielfiguren brauchen, alles andere holt später der Ablauf der Räume (rooms.ts).
import type { LoadedLight } from "../render/baked/loadLights.ts";
import { loadLights } from "../render/baked/loadLights.ts";
import { createLightReader } from "../render/baked/lightReader.ts";
import type { RoomLight } from "../features/light/values.ts";
import { loadGlb, type LoadedAsset } from "../world/assets.ts";
import { createAssetStore, type AssetStore } from "../world/assetStore.ts";
import { createFetchFile } from "../world/fetchFile.ts";
import { chooseModels, type Models } from "./modelFiles.ts";
import type { Palettes } from "../world/palettes.ts";
import { ownLights, prepareLight } from "./roomLight.ts";
import { assetsOf, gapsOf, type Rooms3D } from "./roomWork.ts";

/** Unter diesem Namen hält das Lager die Spielfiguren. Sie gehen nie. */
const PLAYERS = "spielfiguren";
type Deps = Rooms3D & { built: readonly string[]; /** je Raum mit Lichtdatei die veralteten Assets */ lights: Readonly<Record<string, readonly string[]>>; lit: readonly RoomLight[]; /** Farbwelten des Spiels */ palettes?: Palettes; /** Fassung der Figuren, steht mit dem Start fest */ models: Models };
export type RoomFiles3D = {
  store: AssetStore;
  hasLight(room: string): boolean;
  light(room: string): Promise<LoadedLight | undefined>;
  reachable(url: string): Promise<boolean>;
  /** Was den Räumen fehlt (roomWork.ts) */
  lost: Map<string, readonly string[]>;
  /** Lädt den Startraum, `onFile` nach jeder Datei mit dem Anteil von 0 bis 1 */
  start(room: string, players: readonly string[], onFile: (share: number) => void): Promise<{ assets: Map<string, LoadedAsset>; baked: Map<string, LoadedLight> }>;
  /** Ab jetzt läuft das Spiel: Das Lesen einer GLB wartet auf eine Gelegenheit zwischen zwei Bildern. */
  calmly(turn: () => Promise<void>): void;
};

export function createRoomFiles({ content, worlds, built, lights, lit, palettes, models }: Deps): RoomFiles3D {
  const get = createFetchFile(), open = createLightReader(), own = ownLights(lights, lit), never = new AbortController().signal, lost: RoomFiles3D["lost"] = new Map();
  let turn: (() => Promise<void>) | undefined, onLoaded = () => {};
  const store = createAssetStore(built, chooseModels(models, built, async (url) => { const asset = await loadGlb(url, { get, ...(turn && { turn }) }); onLoaded(); return asset; }));
  const light = async (room: string) => (await loadLights({ [room]: own[room]! }, { get, open })).get(room);
  return {
    store, light, lost, hasLight: (room) => room in own,
    reachable: (url) => get(url).then(() => true, () => false),
    async start(room, players, onFile) {
      const wanted = assetsOf(room, { content, worlds }).filter((id) => built.includes(id)), total = new Set([...players.filter((id) => built.includes(id)), ...wanted]).size, baked = new Map<string, LoadedLight>();
      let loaded = 0;
      onLoaded = () => onFile(++loaded / total);
      await prepareLight(lit, {}, palettes);
      const [figures, assets, file] = await Promise.all([store.want(PLAYERS, players, never), store.want(room, wanted, never), room in own ? light(room) : undefined]);
      onLoaded = () => {};
      if (file) baked.set(room, file);
      lost.set(room, gapsOf(room, wanted, assets, { has: room in own, came: file !== undefined }));
      return { assets: new Map([...figures, ...assets]), baked };
    },
    calmly(next) { turn = next; },
  };
}

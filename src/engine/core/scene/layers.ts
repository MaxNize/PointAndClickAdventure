// Oberste Ebenen eines Raums (Engine-Konzept: Zeichenreihenfolge, Asset-Vertrag: room.svg). Die Reihenfolge braucht
// die Darstellung, die Fehler meldet der Validator (NF-V-01). Akteure kommen mit FA-E-02 und FA-E-04 dazu.
import type { ContentError, Room } from "../schema/index.ts";

export const BACKGROUND = "layer-background";
export const HOTSPOTS = "hotspots";
export const FOREGROUND = "layer-foreground";
const MID = /^layer-mid-/;
const FIXED = new Set([BACKGROUND, HOTSPOTS, FOREGROUND]);

type Baselines = NonNullable<Room["layers"]>;

const isMid = (g: string | null): g is string => g !== null && MID.test(g);

type Add = (code: string, message: string) => void;

function groupErrors(groupIds: ReadonlyArray<string | null>, add: Add) {
  if (!groupIds.includes(BACKGROUND)) add("room.layer-missing", "Gruppe layer-background fehlt");
  for (const g of groupIds)
    if (!isMid(g) && !FIXED.has(g ?? "")) add("room.unknown-layer", `unbekannte oberste Gruppe „${g ?? "(ohne id)"}“`);
}

function baselineErrors(mids: string[], baselines: Baselines, add: Add) {
  for (const g of mids) if (!baselines[g]) add("room.layer-unmapped", `„${g}“ hat keine Basislinie in room.json`);
  for (const g of Object.keys(baselines))
    if (!mids.includes(g)) add("room.layer-unmapped", `Basislinie für „${g}“, aber keine Gruppe im SVG`);
}

/** @param groupIds IDs der obersten Gruppen im Raum-SVG, in Dateireihenfolge (`null` für Gruppen ohne ID) */
export function roomLayerErrors(groupIds: ReadonlyArray<string | null>, room: Room, file: string): ContentError[] {
  const errors: ContentError[] = [];
  const add: Add = (code, message) => errors.push({ code, file, message });
  groupErrors(groupIds, add);
  baselineErrors(groupIds.filter(isMid), room.layers ?? {}, add);
  return errors;
}

/**
 * @param groupIds IDs der obersten Gruppen im Raum-SVG, in Dateireihenfolge (`null` für Gruppen ohne ID)
 * @returns Zeichenreihenfolge: Hintergrund, Hotspots, Mittelebenen aufsteigend nach Basislinie, Vordergrund
 */
export function roomLayerOrder(groupIds: ReadonlyArray<string | null>, room: Room): string[] {
  const baselines = room.layers ?? {};
  const baseline = (g: string) => baselines[g]?.baseline ?? 0;
  const mids = groupIds.filter(isMid).sort((a, b) => baseline(a) - baseline(b));
  return [BACKGROUND, HOTSPOTS, ...mids, FOREGROUND].filter((g) => groupIds.includes(g));
}

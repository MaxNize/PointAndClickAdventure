// Nur für Tests in Node: eine Lichtdatei ohne Netze, für jeden Raum.
import { LIGHT_WIDTH, PROBE_WIDTH, type LightFile } from "../../render/baked/lightFile.ts";
import type { LoadedLight } from "../../render/baked/loadLights.ts";

export const words = (n: number) => ({ color: new Uint32Array(n), direction: new Uint32Array(n) });
/** Lichtdatei ohne Einträge: Alle Netze nehmen die Messpunkte. */
export const lightOf = (room: string): LoadedLight => ({ stale: [], file: { room, layers: ["ruhe"], base: 1, count: 1, height: 1, map: { size: 0, small: 0, corners: 0 }, probes: { min: [0, 0, 0], count: [2, 2, 2], spacing: 1 }, doors: [], entries: [], data: words(LIGHT_WIDTH), mapData: words(0), smallData: words(0), uv: new Float32Array(2), probeData: [new Float32Array(8 * PROBE_WIDTH)], words32: new Uint32Array(1) } as unknown as LightFile });

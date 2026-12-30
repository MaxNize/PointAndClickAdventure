// Eine Schicht löst nichts auf, was ein Spiel darunter in den Raum gestellt hat (FA-E-91): Dessen Licht ist samt Schatten gebacken, der
// Schatten bliebe stehen. Dasselbe gilt für `leaves`: Dessen Schatten läge schon vorher da. Figuren sind nie gebacken, und was die Schicht selbst als Beigabe mitbringt, auch nicht.
import { EXTRA } from "./extraChecks.ts";
import { dissolve } from "./dissolveSchema.ts";
import type { Issue } from "./issues.ts";
import type { AssetNodes } from "./roomChecks.ts";

type Files = Readonly<Record<string, unknown>>;
const FILE = /^world3d\/([^/]+)\/effekte\.json$/;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** IDs unter `assets`. Was keine Liste ist, meldet das Schema. */
const assetsOf = (json: unknown): string[] => (isRecord(json) && Array.isArray(json.assets) ? json.assets.flatMap((a: unknown) => (isRecord(a) && typeof a.id === "string" ? [a.id] : [])) : []);

/** `own`: Dateien der obersten Ebene, `files`: alle Ebenen zusammen, `nodes`: Knoten je gebautem Asset */
export function inheritedDissolves(own: Files, files: Files, nodes: AssetNodes): Issue[] {
  return Object.entries(own).flatMap(([file, json]) => {
    const room = FILE.exec(file)?.[1], entries = isRecord(json) && isRecord(json.dissolves) ? Object.entries(json.dissolves) : [];
    // Mit eigener base.json gehört der Raum der Schicht: Sie backt ihn auch.
    if (room === undefined || `world3d/${room}/base.json` in own) return [];
    const extra = assetsOf(own[`world3d/${room}/${EXTRA}`]), below = assetsOf(files[`world3d/${room}/base.json`]).filter((id) => !extra.includes(id));
    const has = (ids: readonly string[], node: string) => ids.some((id) => nodes.get(id)?.includes(node));
    const foreign: Record<"asset" | "node" | "leaves", (id: string) => boolean> = { asset: (id) => below.includes(id), node: (id) => has(below, id) && !has(extra, id), leaves: (id) => below.includes(id) };
    return entries.flatMap(([name, entry]): Issue[] => {
      const { data } = dissolve.safeParse(entry); // Ziele, die es nicht gibt, meldet `dissolve.target-missing`
      return (["asset", "node", "leaves"] as const).flatMap((key): Issue[] => {
        const id = data?.[key];
        if (id === undefined || !foreign[key](id)) return [];
        return [{ level: "error", code: "dissolve.inherited", file, path: `dissolves.${name}.${key}`, message: `„${id}“ gehört dem Raum des Spiels darunter, sein Schatten ist gebacken und ${key === "leaves" ? "läge schon vorher da" : "bliebe stehen"}. Lös nur Figuren auf und was die Schicht selbst in ${EXTRA} hineinstellt` }];
      });
    });
  });
}

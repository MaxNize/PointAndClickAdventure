// `inheritedSignals` in effekte.json einer Schicht: setzt die Bedingung eines Signals neu, das ein Raum unter ihr hat. Wie `inheritedParts`
// für Raumteile (layer.ts), nur auf der 3D-Seite. Was das Signal schaltet, bleibt. Regeln: docs/vertrag/schicht.md.
import { z } from "zod";
import { id } from "@engine/core/schema/common.ts";
import { condition } from "@engine/core/schema/condition.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { fromZod, suggest, type Issue } from "./issues.ts";
import { either } from "./layerRules.ts";
import type { Origins } from "./room3d.ts";
import { inheritedKey } from "./signalHome.ts";
import { strict } from "./strict.ts";

type Files = Readonly<Record<string, unknown>>;
type Json = Record<string, unknown>;

export const INHERITED = "inheritedSignals", INHERITED_FILE = "effekte.json";
/** Eine Schicht, wie Meldungen sie brauchen. `since` fehlt bei einer kaputten `schicht.json`. `world`: ihr 3D-Ordner, nur wenn noch eine Schicht darüber liegt */
export type LayerInfo = { readonly since?: string | undefined; readonly world?: string | undefined };

const schema = strict({ [INHERITED]: z.record(id, strict({ when: condition })) });
const isRecord = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** Trennt den Schlüssel vom Rest der Datei, den die Schicht wie jede andere beisteuert. */
export function takeInherited(json: unknown): { rest: unknown; inherited?: unknown } {
  if (!isRecord(json) || !Object.hasOwn(json, INHERITED)) return { rest: json };
  const { [INHERITED]: inherited, ...rest } = json;
  return { rest, inherited };
}

/** Signale eines Raums mit der Datei, in der sie stehen */
function signalsOf(files: Files, room: string): Map<string, string> {
  const own = Object.entries(files).filter(([file]) => file.startsWith(`world3d/${room}/`));
  return new Map(own.flatMap(([file, json]) => (isRecord(json) && isRecord(json.signals) ? Object.keys(json.signals).map((name): [string, string] => [name, file]) : [])));
}

/** Datei mit neuer Bedingung an einem Signal. Reihenfolge und alles andere bleiben, die Eingabe auch. */
function withWhen(json: unknown, name: string, change: (old: Condition) => Condition): unknown {
  const file = json as { signals: Record<string, { when: Condition }> }, signal = file.signals[name];
  // Was hier kein Signal ist, meldet danach das Schema.
  return isRecord(signal) && condition.safeParse(signal.when).success ? { ...file, signals: { ...file.signals, [name]: { ...signal, when: change(signal.when) } } } : json;
}

/** `under`: Dateien unter der Schicht, nur ihre Signale sind geerbt. `files`: schon zusammengeführt. Zurück kommen die geänderten Dateien. */
export function applyInherited(room: string, inherited: unknown, under: Files, files: Files, { since, world }: LayerInfo): { files: Json; issues: Issue[]; origins: Origins } {
  const file = `world3d/${room}/${INHERITED_FILE}`, json = { [INHERITED]: inherited }, { data, error } = schema.safeParse(json), changed: Json = {}, origins = new Map<string, string>();
  if (!data) return { files: changed, issues: error.issues.map((i) => fromZod(i, json, file)), origins };
  const known = signalsOf(under, room), entries = Object.entries(data[INHERITED]!);
  const issues = entries.filter(([name]) => !known.has(name)).map(([name]): Issue => ({ level: "error", code: "layer.signal-unknown", file, path: `${INHERITED}.${name}`, message: `gibt es im Grundspiel nicht. ${suggest(name, known.keys())} Ein neues Signal gehört unter „signals“` }));
  if (since === undefined) return { files: changed, issues, origins };
  const flag = { flag: since }, ctx = { since: flag, before: { not: flag } };
  for (const [name, { when }] of entries) {
    const home = known.get(name);
    if (home === undefined) continue;
    changed[home] = withWhen(changed[home] ?? files[home], name, (old) => either(ctx, when, old));
    origins.set(inheritedKey(name, since), world === undefined ? file : `${world}/${room}/${INHERITED_FILE}`);
  }
  return { files: changed, issues, origins };
}

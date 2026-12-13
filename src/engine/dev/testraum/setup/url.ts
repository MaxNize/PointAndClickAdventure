// Setup in der URL (FA-DEV-17, Architektur: Testraum). Eine Ansicht lässt sich so weitergeben und übersteht Neuladen.
// Form: `?dev=testraum&figur=<id>&at=<x>,<y>,<blick>&buehne=_studio|<raum>&tiefe=<fernY>,<fernSkala>,<nahY>,<nahSkala>`
// `&p=c:<figur>@<x>,<y>,<blick>;i:<gegenstand>@…&w.<werkzeug>=<JSON>`. Kodieren und Dekodieren sind verlustfrei:
// `decodeSetup(encodeSetup(s), base).setup` ist `s`, solange jede ID im Inhalt steht. `decodeSetup` ist die einzige
// Prüfung der Werte, der abgeleitete Inhalt läuft nicht durch Zod. Unbekannte IDs fallen weg (`testraum.ref-unknown`),
// unlesbare Werte auch (`testraum.param-invalid`).
import type { ContentIndex } from "../../../core/content/load.ts";
import type { RuntimeError } from "../../../core/runtime/events.ts";
import type { Facing, Room } from "../../../core/schema/index.ts";
import { DEFAULT_DEPTH, studio, type Placement, type Pose, type StageSource, type TestraumSetup } from "./setup.ts";

export type DecodedSetup = { setup: TestraumSetup; errors: RuntimeError[] };

/** Wert von `buehne` für das Studio. Keine gültige ID, deshalb nie gleich einem Raum, auch nicht einem namens `studio`. */
export const STUDIO_PARAM = "_studio";
/** Präfix der Abschnitte je Werkzeug, z. B. `w.zeit={"tempo":0.5}`. */
export const TOOL_PARAM = "w.";
const FACINGS: readonly string[] = ["left", "right", "front", "back"] satisfies Facing[];
const KINDS = { c: "character", i: "item" } as const;

type Errors = RuntimeError[];
const invalid = (errors: Errors, param: string, raw: string, expected: string) =>
  errors.push({ code: "testraum.param-invalid", message: `URL-Parameter ${param}=„${raw}“: erwartet ${expected}` });
const unknown = (errors: Errors, what: string, id: string) =>
  errors.push({ code: "testraum.ref-unknown", message: `${what} „${id}“ gibt es im Inhalt nicht` });

/** Endliche Zahlen, durch Komma getrennt, sonst `undefined`. */
function numbers(raw: string, count: number): number[] | undefined {
  const parts = raw.split(",");
  const values = parts.map((p) => (p.trim() === "" ? NaN : Number(p)));
  return parts.length === count && values.every(Number.isFinite) ? values : undefined;
}

function parsePose(raw: string): Pose | undefined {
  const parts = raw.split(",");
  const facing = parts.pop() ?? "";
  const xy = numbers(parts.join(","), 2);
  return xy && FACINGS.includes(facing) ? { x: xy[0]!, y: xy[1]!, facing: facing as Facing } : undefined;
}

function parseDepth(raw: string): Room["depth"] | undefined {
  const v = numbers(raw, 4);
  if (!v) return undefined;
  const [farY, farScale, nearY, nearScale] = v as [number, number, number, number];
  return nearY > farY && farScale > 0 && nearScale > 0 ? { far: { y: farY, scale: farScale }, near: { y: nearY, scale: nearScale } } : undefined;
}

/** Ohne Angabe die Spielfigur aus game.json, sonst die erste Figur nach ID. */
export function defaultPlayer(base: ContentIndex): string {
  const fromGame = base.game?.player;
  if (fromGame !== undefined && base.characters.has(fromGame)) return fromGame;
  return [...base.characters.keys()].sort()[0] ?? "";
}

function decodePlayer(raw: string | null, base: ContentIndex, errors: Errors): string {
  if (raw === null) return defaultPlayer(base);
  if (raw === "" || base.characters.has(raw)) return raw;
  unknown(errors, "Figur", raw);
  return defaultPlayer(base);
}

function decodeStudio(raw: string | null, errors: Errors): StageSource {
  if (raw === null) return studio();
  const depth = parseDepth(raw);
  if (!depth) invalid(errors, "tiefe", raw, "fernY,fernSkala,nahY,nahSkala mit nahY > fernY und Skalen > 0");
  return studio(depth);
}

function decodeStage(params: URLSearchParams, base: ContentIndex, errors: Errors): StageSource {
  const raw = params.get("buehne");
  if (raw === null || raw === STUDIO_PARAM) return decodeStudio(params.get("tiefe"), errors);
  if (base.rooms.has(raw)) return { kind: "room", id: raw };
  unknown(errors, "Raum", raw);
  return studio();
}

function decodePlacement(item: string, base: ContentIndex, errors: Errors): Placement | undefined {
  const m = /^([ci]):([^@]*)@(.*)$/.exec(item);
  const pose = m && parsePose(m[3]!);
  if (!m || !pose) return void invalid(errors, "p", item, "c:<figur>@x,y,blick oder i:<gegenstand>@x,y,blick");
  const kind = KINDS[m[1] as keyof typeof KINDS];
  const known = kind === "character" ? base.characters.has(m[2]!) : base.items.has(m[2]!);
  if (!known) return void unknown(errors, kind === "character" ? "Figur" : "Gegenstand", m[2]!);
  return { kind, ref: m[2]!, ...pose };
}

function decodePlaced(raw: string | null, base: ContentIndex, errors: Errors): Placement[] {
  if (!raw) return [];
  return raw.split(";").flatMap((item) => decodePlacement(item, base, errors) ?? []);
}

function decodeTools(params: URLSearchParams, errors: Errors): Record<string, unknown> {
  const tools: Record<string, unknown> = {};
  for (const [key, raw] of params) {
    if (!key.startsWith(TOOL_PARAM)) continue;
    try {
      tools[key.slice(TOOL_PARAM.length)] = JSON.parse(raw);
    } catch {
      invalid(errors, key, raw, "JSON");
    }
  }
  return tools;
}

function decodeAt(raw: string | null, errors: Errors): Pose | undefined {
  if (raw === null) return undefined;
  const pose = parsePose(raw);
  if (!pose) invalid(errors, "at", raw, "x,y,blick mit blick left, right, front oder back");
  return pose;
}

/** Setup aus `search` (z. B. `location.search`). Fehlt ein Wert, gilt die Vorgabe. */
export function decodeSetup(search: string, base: ContentIndex): DecodedSetup {
  const params = new URLSearchParams(search);
  const errors: Errors = [];
  const playerAt = decodeAt(params.get("at"), errors);
  const setup: TestraumSetup = {
    stage: decodeStage(params, base, errors),
    player: decodePlayer(params.get("figur"), base, errors),
    ...(playerAt ? { playerAt } : {}),
    placed: decodePlaced(params.get("p"), base, errors),
    tools: decodeTools(params, errors),
  };
  return { setup, errors };
}

const pose = (p: Pose) => `${p.x},${p.y},${p.facing}`;
const depth = (d: Room["depth"]) => `${d.far.y},${d.far.scale},${d.near.y},${d.near.scale}`;
const sameDepth = (a: Room["depth"], b: Room["depth"]) => depth(a) === depth(b);

function stageParams(stage: StageSource): [string, string][] {
  if (stage.kind === "room") return [["buehne", stage.id]];
  return sameDepth(stage.depth, DEFAULT_DEPTH) ? [["buehne", STUDIO_PARAM]] : [["buehne", STUDIO_PARAM], ["tiefe", depth(stage.depth)]];
}

// Komma, Doppelpunkt, @ und Semikolon bleiben lesbar. URLSearchParams liest sie unverändert.
const component = (v: string) => encodeURIComponent(v).replace(/%2C|%3A|%40|%3B/g, decodeURIComponent);

/** Query ohne `?`, beginnend mit `dev=testraum`. Werkzeug-Abschnitte nach ID sortiert. */
export function encodeSetup(setup: TestraumSetup): string {
  const entries: [string, string][] = [["dev", "testraum"], ["figur", setup.player]];
  if (setup.playerAt) entries.push(["at", pose(setup.playerAt)]);
  entries.push(...stageParams(setup.stage));
  if (setup.placed.length > 0) entries.push(["p", setup.placed.map((p) => `${p.kind === "character" ? "c" : "i"}:${p.ref}@${pose(p)}`).join(";")]);
  for (const id of Object.keys(setup.tools).sort()) entries.push([TOOL_PARAM + id, JSON.stringify(setup.tools[id])]);
  return entries.map(([k, v]) => `${component(k)}=${component(v)}`).join("&");
}

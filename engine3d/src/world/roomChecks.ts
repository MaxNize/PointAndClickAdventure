// Prüft einen zusammengesetzten Raum gegen den Engine-Raum (content3d) und, soweit vorhanden, gegen die Asset-Berichte:
// Zuordnung aller Teile und Hotspots, Paare, Verweise, Knoten. Was ein anderes Paket noch liefert, ist `open`.
import { partVisibility } from "@engine/core/scene/parts.ts";
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { evalCondition, subConditions } from "@engine/core/state/conditions.ts";
import { suggest, type Issue } from "./issues.ts";
import { clashAt, type ComposedRoom, type Origins } from "./room3d.ts";
import type { Drive, Room3D } from "./schema.ts";

/** Asset-ID → volle Knotennamen (`part:rad`) aus `<asset>.report.json`. Fehlt ein Asset, ist es noch nicht gebaut. */
export type AssetNodes = ReadonlyMap<string, readonly string[]>;

/** Alle Raumteile des SVG: die mit Bedingung und die, die sich nur bewegen (`glut`, `zahnrad-wand`). */
export const partNames = (def: Pick<Room, "parts" | "animations">) =>
  [...new Set([...Object.keys(def.parts ?? {}), ...(def.animations ?? []).map((a) => a.part)])];

type Ctx = { room: Room3D; def: Room; origins: Origins; file(key: string): string; add(i: Omit<Issue, "level"> & { level?: Issue["level"] }): void };

/** `hotspotAsset`: Asset, in dem der Klickkörper eines Hotspots sitzen muss (greybox.ts). */
export type CheckOptions = { nodes?: AssetNodes; /** Asset- oder Figuren-ID → Namen der Clips aus dem Bericht */ clips?: AssetNodes; hotspotAsset?: (hotspot: string) => string | undefined };

export function checkRoom({ room, origins }: ComposedRoom, def: Room, { nodes = new Map(), clips = new Map(), hotspotAsset }: CheckOptions = {}): Issue[] {
  const issues: Issue[] = [];
  const base = `world3d/${room.id}/base.json`;
  const ctx: Ctx = {
    room, def, origins,
    file: (key) => origins.get(key) ?? [...origins].find(([k]) => k.startsWith(`${key}.`))?.[1] ?? base,
    add: (i) => issues.push({ level: "error", ...i }),
  };
  checkHotspots(ctx);
  checkParts(ctx);
  checkPairs(ctx);
  checkReferences(ctx);
  checkGears(ctx);
  checkClips(ctx, clips);
  checkNodes(ctx, nodes, hotspotAsset);
  return issues;
}

function checkHotspots({ room, def, file, add }: Ctx) {
  const known = Object.keys(def.hotspots ?? {});
  for (const h of Object.keys(room.hotspots)) {
    if (!known.includes(h)) add({ code: "room3d.hotspot-unknown", file: file(`hotspots.${h}`), path: `hotspots.${h}`, message: `gibt es in content3d/rooms/${room.id}/room.json nicht. ${suggest(h, known)}` });
  }
  for (const h of known) {
    if (!room.hotspots[h]) add({ code: "room3d.hotspot-missing", file: `world3d/${room.id}/base.json`, path: `hotspots.${h}`, message: `Hotspot aus room.json ist nicht zugeordnet, erwartet { "node": "hotspot:${h}" }` });
  }
}

function checkParts({ room, def, file, add }: Ctx) {
  const known = partNames(def);
  for (const p of Object.keys(room.parts)) {
    if (!known.includes(p)) add({ code: "room3d.part-unknown", file: file(`parts.${p}`), path: `parts.${p}`, message: `ist kein data-part von „${room.id}“. ${suggest(p, known)}` });
  }
  const open = known.filter((p) => !room.parts[p]);
  if (open.length) add({ level: "open", code: "room3d.part-missing", file: `world3d/${room.id}/`, path: "parts", message: `${open.length} von ${known.length} Raumteilen sind noch keinem Fragment zugeordnet: ${open.join(", ")}` });
}

/** Alle Flags und Gegenstände einer Bedingung. */
export function atoms(c: Condition): string[] {
  if ("flag" in c) return [`f:${c.flag}`];
  if ("hasItem" in c) return [`i:${c.hasItem}`];
  return subConditions(c).flatMap(atoms);
}

/** Sind `a` und `b` in jedem Spielstand gegenteilig? Probiert alle Belegungen durch. */
export function areOpposite(a: Condition, b: Condition): boolean {
  const names = [...new Set([...atoms(a), ...atoms(b)])];
  if (names.length > 12) throw new Error(`Bedingung mit ${names.length} Flags ist zu groß zum Durchprobieren`);
  return Array.from({ length: 2 ** names.length }, (_, bits) => {
    const on = names.filter((_n, i) => bits & (1 << i));
    const pick = (kind: string) => on.filter((n) => n.startsWith(kind)).map((n) => n.slice(2));
    const state = { flags: new Set(pick("f:")), inventory: new Map(pick("i:").map((i) => [i, 1])) };
    return evalCondition(a, state) !== evalCondition(b, state);
  }).every(Boolean);
}

function checkPairs({ room, def, file, add }: Ctx) {
  const known = partNames(def);
  for (const [name, part] of Object.entries(room.parts)) {
    if (part.pair === undefined || !known.includes(name)) continue;
    const at = { file: file(`parts.${name}`), path: `parts.${name}.pair` };
    if (!known.includes(part.pair)) {
      add({ ...at, code: "room3d.part-unknown", message: `„${part.pair}“ ist kein data-part von „${room.id}“. ${suggest(part.pair, known)}` });
      continue;
    }
    const [mine, other] = [def.parts?.[name]?.visibleIf, def.parts?.[part.pair]?.visibleIf];
    if (!mine || !other || !areOpposite(mine, other))
      add({ ...at, code: "room3d.pair-not-opposite", message: `„${name}“ und „${part.pair}“ sind in room.json nicht genau gegenteilig sichtbar, sie können kein Paar sein` });
    const partner = room.parts[part.pair];
    if (part.drives.length === 0 && partner && partner.drives.length === 0)
      add({ ...at, code: "room3d.pair-empty", message: `weder „${name}“ noch „${part.pair}“ haben „drives“, das Paar tut nichts` });
  }
}

/** Alle Drives des Raums mit ihrer Fundstelle. */
export const allDrives = (room: Room3D): Array<{ drive: Drive; key: string; path: string }> =>
  (["parts", "signals"] as const).flatMap((s) => Object.entries<{ drives: Drive[] }>(room[s]).flatMap(([name, { drives }]) =>
    drives.map((drive, i) => ({ drive, key: `${s}.${name}`, path: `${s}.${name}.drives[${i}]` }))));

function checkReferences({ room, def, file, add }: Ctx) {
  const parts = partNames(def);
  /** Verweis auf einen Eintrag eines Abschnitts. Lichter, Effekte, Klänge und Kameras liefern eigene Dateien, bis dahin sind sie offen. */
  const ref = (key: string, path: string, section: "phases" | "motions" | "lights" | "emitters" | "sounds" | "cameras", name: string | undefined) => {
    if (name === undefined || Object.hasOwn(room[section], name)) return;
    const own = section === "phases" || section === "motions";
    const delivery = { lights: "lights.json", emitters: "emitters.json", cameras: "cameras.json", sounds: "sounds.json" };
    add({ level: own ? "error" : "open", code: "room3d.ref-missing", file: file(key), path,
      message: `„${name}“ steht nicht unter „${section}“. ${own ? "" : `Kommt aus ${delivery[section as keyof typeof delivery]}. `}${suggest(name, Object.keys(room[section]))}` });
  };
  for (const { drive, key, path } of allDrives(room)) {
    if (drive.do === "emit") ref(key, `${path}.emitter`, "emitters", drive.emitter);
    else if (drive.do === "light") ref(key, `${path}.light`, "lights", drive.light);
    else if (drive.do === "sound") ref(key, `${path}.sound`, "sounds", drive.sound);
    else if (drive.do === "motion" || drive.do === "pose") {
      ref(key, `${path}.motion`, "motions", drive.motion);
      const type = room.motions[drive.motion]?.type;
      if (type && (type === "pose") !== (drive.do === "pose"))
        add({ code: "room3d.drive-type", file: file(key), path, message: `„do“: „${drive.do}“ passt nicht zur Bewegung „${drive.motion}“ vom Typ „${type}“, erwartet „${type === "pose" ? "pose" : "motion"}“` });
    }
  }
  for (const [name, m] of Object.entries(room.motions)) {
    const key = `motions.${name}`;
    if (m.type === "spin" || m.type === "cycle") ref(key, `${key}.phase`, "phases", m.phase);
    const p = m.type === "spin" && m.phase !== undefined ? room.phases[m.phase] : undefined;
    if (m.type === "spin" && p) for (const k of ["upSec", "downSec"] as const) {
      if (m[k] !== undefined && m[k] !== p[k]) add({ code: "room3d.spin-timing", file: file(key), path: `${key}.${k}`, message: `mit „phase“ gilt deren Wert ${p[k]}, gefunden ${m[k]}. Weglassen genügt` });
    }
  }
  for (const [name, p] of Object.entries(room.phases)) {
    if (p.part !== undefined && !parts.includes(p.part)) add({ code: "room3d.part-unknown", file: file(`phases.${name}`), path: `phases.${name}.part`, message: `„${p.part}“ ist kein data-part von „${room.id}“. ${suggest(p.part, parts)}` });
  }
  for (const s of ["emitters", "sounds"] as const) for (const [name, e] of Object.entries(room[s])) ref(`${s}.${name}`, `${s}.${name}.phase`, "phases", e.phase);
  for (const [name, l] of Object.entries(room.lights)) ref(`lights.${name}`, `lights.${name}.rotate`, "motions", l.rotate);
  for (const [name, h] of Object.entries(room.hotspots)) ref(`hotspots.${name}.closeup`, `hotspots.${name}.closeup`, "cameras", h.closeup);
}

/** Clips an Assets und Figuren. Ob es den Clip gibt, zeigt erst der Bericht des gebauten Assets. */
function checkClips({ room, def, file, add }: Ctx, clips: AssetNodes) {
  const known = (key: string, path: string, owner: string, clip: string) => {
    const names = clips.get(owner);
    if (names && !names.includes(clip)) add({ code: "room3d.clip-missing", file: file(key), path, message: `„${owner}“ hat keinen Clip „${clip}“. ${suggest(clip, names)}` });
  };
  const modes = new Map<string, string>();
  for (const { drive, key, path } of allDrives(room)) {
    if (drive.do !== "clip") continue;
    const assets = room.assets.map((a) => a.id), id = `${drive.asset}/${drive.clip}`;
    if (!assets.includes(drive.asset)) add({ code: "room3d.ref-missing", file: file(key), path: `${path}.asset`, message: `„${drive.asset}“ steht nicht unter „assets“. ${suggest(drive.asset, assets)}` });
    else known(key, `${path}.clip`, drive.asset, drive.clip);
    if ((modes.get(id) ?? drive.mode) !== drive.mode) add({ code: "room3d.clip-mode", file: file(key), path: `${path}.mode`, message: `derselbe Clip läuft an anderer Stelle mit „${modes.get(id)}“` });
    modes.set(id, drive.mode);
  }
  const figures = (def.characters ?? []).map((c) => c.character);
  for (const [name, { clips: list }] of Object.entries(room.actors)) {
    const key = `actors.${name}`;
    if (!figures.includes(name)) add({ code: "room3d.actor-unknown", file: file(key), path: key, message: `steht nicht unter „characters“ in room.json. ${suggest(name, figures)}` });
    else list.forEach((c, i) => known(key, `${key}.clips[${i}].clip`, name, c.clip));
  }
}

/** Jede Zahnradkette endet an einem `spin`. Sonst gibt es keinen Antrieb oder einen Kreis. */
function checkGears({ room, file, add }: Ctx) {
  for (const [name, m] of Object.entries(room.motions)) {
    if (m.type !== "geared") continue;
    const at = { file: file(`motions.${name}`), path: `motions.${name}.from` };
    const source = room.motions[m.from];
    if (!source) add({ ...at, code: "room3d.ref-missing", message: `„${m.from}“ steht nicht unter „motions“. ${suggest(m.from, Object.keys(room.motions).filter((k) => k !== name))}` });
    else if (source.type !== "spin" && source.type !== "geared") add({ ...at, code: "room3d.gear-source", message: `„${m.from}“ ist vom Typ „${source.type}“, erwartet „spin“ oder „geared“` });
    else {
      const seen = [name];
      for (let next: string | undefined = m.from; next !== undefined;) {
        if (seen.includes(next)) {
          add({ ...at, code: "room3d.gear-cycle", message: `die Zahnräder treiben sich im Kreis an: ${[...seen, next].join(" → ")}` });
          break;
        }
        seen.push(next);
        const current: Room3D["motions"][string] | undefined = room.motions[next];
        next = current?.type === "geared" ? current.from : undefined;
      }
    }
  }
}

/** Alle Knoten, die world3d nennt, mit Fundstelle. */
export function namedNodes(room: Room3D): Array<{ node: string; key: string; path: string }> {
  const out: ReturnType<typeof namedNodes> = [], add = (node: string | undefined, key: string, path: string) => { if (node !== undefined) out.push({ node, key, path }); };
  for (const [name, h] of Object.entries(room.hotspots)) for (const f of ["node", "lookAt", "grip"] as const) add(h[f], `hotspots.${name}.${f}`, `hotspots.${name}.${f}`);
  for (const { drive, key, path } of allDrives(room)) if (drive.do === "show" || drive.do === "glow") add(drive.node, key, `${path}.node`);
  for (const [name, list] of Object.entries(room.covers)) list.forEach((node, i) => add(node, `covers.${name}`, `covers.${name}[${i}]`));
  for (const s of ["motions", "lights", "emitters", "sounds"] as const) for (const [name, e] of Object.entries(room[s])) add(e.node, `${s}.${name}`, `${s}.${name}.node`);
  return out;
}

function checkNodes({ room, origins, file, add }: Ctx, nodes: AssetNodes, hotspotAsset: CheckOptions["hotspotAsset"]) {
  const built = room.assets.map((a) => a.id).filter((id) => nodes.has(id));
  const pending = room.assets.map((a) => a.id).filter((id) => !nodes.has(id));
  for (const [at, ids] of Map.groupBy(pending, (id) => file(`assets.${id}`))) add({ level: "open", code: "room3d.asset-missing", file: at, path: "assets", message: `${ids.length} von ${room.assets.filter((a) => file(`assets.${a.id}`) === at).length} Assets sind noch nicht gebaut: ${ids.join(", ")}` });
  if (!built.length) return;
  for (const { node, key, path } of namedNodes(room)) {
    const owners = built.filter((id) => nodes.get(id)!.includes(node));
    if (owners.length > 1) add({ code: "room3d.node-ambiguous", ...clashAt(origins, owners, file(key), path), message: `Knoten „${node}“ gibt es in mehreren Assets: ${owners.join(", ")}. Knotennamen sind je Raum eindeutig` });
    if (owners.length) continue;
    const kind = `${node.split(":")[0]}:`;
    const same = built.flatMap((id) => nodes.get(id)!).filter((n) => n.startsWith(kind));
    const home = key.startsWith("hotspots.") && path.endsWith(".node") ? hotspotAsset?.(key.split(".")[1]!) : undefined;
    if (home !== undefined) {
      if (nodes.has(home)) add({ code: "room3d.node-missing", file: `${home}.glb`, message: `Klickkörper „${node}“ fehlt. ${suggest(node, nodes.get(home)!.filter((n) => n.startsWith(kind)))}` });
      continue; // Fehlt das Asset noch, steht es schon in der Liste oben.
    }
    // Solange Assets fehlen, kann der Knoten noch kommen. Sind alle da, ist er sicher falsch.
    add({ level: pending.length ? "open" : "error", code: "room3d.node-missing", file: file(key), path,
      message: `Knoten „${node}“ ist in keinem gebauten Asset. ${suggest(node, same)}` });
  }
}

/** Raumteile, die gerade sichtbar sind, samt denen ohne Bedingung. */
export function visibleParts(def: Room, state: Parameters<typeof partVisibility>[1]): Map<string, boolean> {
  const visible = partVisibility(def, state);
  return new Map(partNames(def).map((p) => [p, visible.get(p) ?? true]));
}

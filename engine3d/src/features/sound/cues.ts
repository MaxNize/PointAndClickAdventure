// Liest „sounds“ eines Raums und sagt je Eintrag, wann er erklingt. Ohne WebAudio und ohne three. Der Code kennt keinen
// Raum: Was ein Raum hören lässt, steht allein in seiner sounds.json (README, „Klang“).
import type { Room } from "@engine/core/schema/index.ts";
import { allDrives } from "../../world/roomChecks.ts";
import type { RoomDrives } from "../../world/drives.ts";
import type { Room3D, SoundDef } from "../../world/schema.ts";
import { timingCalls } from "../timing/calls.ts";
import { SCENE_KEY } from "./board.ts";
import { BLOCKS, blockOf, type Block } from "./blocks/index.ts";

export type Cue = { key: string; def: SoundDef; block: Block };
export type RoomCues = {
  /** Läuft, solange sein Drive an ist, ohne Drive immer */
  loops: Cue[];
  /** An festen Stellen einer Phase */
  timed: Cue[];
  /** Einmal, sobald sein Drive angeht */
  switched: Cue[];
  /** Einmal auf Zuruf: Ziel, Gegenstand, Bewegung, Zwischensequenz, Tür */
  named: ReadonlyMap<string, Cue>;
  floors: Cue[];
  hall?: Cue;
  music?: Cue;
};

/** Zurufe, die in jedem Raum gelten */
export const DOOR_OPEN = "tuer-auf", DOOR_SHUT = "tuer-zu", PICK_UP = "nehmen";
/** Boden, wo keine Zone gilt */
export const FLOOR = "boden";
/** Boden auf Podesten und Treppen: wo `frame.floor` höher als STEP liegt */
export const RAISED = "boden-erhoeht", STEP = 0.1;
/** Zustand des ganzen Bodens (`boden-nass`): hat keinen Ort und gilt, solange ein Drive ihn anschaltet. Zonen gehen ihm vor. */
export const isWholeFloor = ({ key, def }: Pick<Cue, "key" | "def">) => key.startsWith(`${FLOOR}-`) && key !== RAISED && def.node === undefined;
/** Endung für einen Griff, bei dem die Höchstmenge schon erreicht ist (`hotspot-spender-use-voll`) */
const FULL = "voll";

const drivenSounds = (room: Pick<Room3D, "parts" | "signals">) => new Set(allDrives(room as Room3D).flatMap(({ drive }) => (drive.do === "sound" ? [drive.sound] : [])));
/** `skip`: unbekannte Bausteine auslassen statt abbrechen, die Prüfung meldet sie einzeln. */
export function planRoom(room: Pick<Room3D, "sounds" | "parts" | "signals">, { skip = false } = {}): RoomCues {
  const driven = drivenSounds(room);
  const cues = Object.entries(room.sounds).filter(([, def]) => !skip || BLOCKS[def.sound]).map(([key, def]) => ({ key, def, block: blockOf(def.sound) }));
  const of = (kind: Block["kind"]) => cues.filter((c) => c.block.kind === kind), hits = of("hit");
  const hall = of("hall")[0], music = of("music")[0];
  return {
    loops: of("loop"), floors: of("floor").sort((a, b) => Number(isWholeFloor(a)) - Number(isWholeFloor(b))), ...(hall ? { hall } : {}), ...(music ? { music } : {}),
    timed: hits.filter((c) => c.def.at),
    switched: hits.filter((c) => !c.def.at && driven.has(c.key)),
    named: new Map(hits.filter((c) => !c.def.at && !driven.has(c.key)).map((c) => [c.key, c])),
  };
}

/** Der erste passende Zuruf, vom genauesten zum allgemeinen: `hotspot-fass-take`, dann `hotspot-fass`. */
export const cueFor = (cues: RoomCues, ...names: (string | undefined)[]): Cue | undefined => {
  for (const n of names) { const c = n === undefined ? undefined : cues.named.get(n); if (c) return c; }
  return undefined;
};
export const interactionNames = (target: string, how: string | undefined, full = false) =>
  [full && how !== undefined ? `${target}-${how}-${FULL}` : undefined, how === undefined ? undefined : `${target}-${how}`, target];

/**
 * Umdrehungen einer Phase. Heißt sie wie eine Clip-Schleife (`zucken`), zählt die Stelle im Clip: Der beginnt bei jedem
 * Betreten von vorn, eine freie Phase liefe daran vorbei.
 */
export function turnsOf({ drives, world }: { drives: Pick<RoomDrives, "clips" | "phase">; world: Pick<Room3D, "phases"> }, phase: string): number {
  const clip = drives.clips.find((c) => c.clip === phase && c.mode === "loop");
  return clip ? (clip.time * world.phases[phase]!.rpm) / 60 : drives.phase(phase).turns;
}

/** Wie oft die Phase seit `before` an `at` vorbeikam, höchstens einmal je Bild. Gleiche Rechnung wie `phaseHit`. Ein Clip springt am Ende auf 0. */
export const passed = (before: number, now: number, at: number) => Math.floor((now < before ? now + 1 : now) - at) > Math.floor(before - at);

/** ID aus `ids`, mit der `key` beginnt (`uhr-tick` → `uhr`), die längste gewinnt. */
export function ownerOf(key: string, ids: Iterable<string>): string | undefined {
  let best: string | undefined;
  for (const id of ids) if ((key === id || key.startsWith(`${id}-`)) && id.length > (best?.length ?? 0)) best = id;
  return best;
}

/** Erhalt eines Gegenstands. Ein Splitter kommt nie mit dem allgemeinen Griff: Wie er klingt, sagt seine Szene oder ein eigener Eintrag `nehmen-<splitter>`. */
export const pickUpNames = (item: string, splitter: boolean) => (splitter ? [`${PICK_UP}-${item}`] : [`${PICK_UP}-${item}`, PICK_UP]);

/** Türgeräusche, vom genauen Nachbarraum (`tuer-auf-pruefungssaal`) zum allgemeinen (`tuer-auf`) */
export const doorNames = (sound: typeof DOOR_OPEN | typeof DOOR_SHUT, room: string) => [`${sound}-${room}`, sound] as const;

export type KnownNames = { cutscenes: Iterable<string>; animations: Iterable<string>; items: Iterable<string> };
/** Alle Zurufe, die in diesem Raum vorkommen können */
function calls(def: Room, known: KnownNames, scene: string[], timings: string[]): Set<string> {
  const items = [...known.items], beyond = Object.values(def.hotspots ?? {}).flatMap((h) => h.exit?.room ?? []);
  const targets = [...Object.keys(def.hotspots ?? {}), ...(def.items ?? []).map((i) => i.item), ...(def.characters ?? []).map((c) => c.character)];
  return new Set([PICK_UP, ...[DOOR_OPEN, DOOR_SHUT].flatMap((d) => [d, ...beyond.map((room) => `${d}-${room}`)]), ...items.map((i) => `${PICK_UP}-${i}`), ...known.cutscenes, ...known.animations, ...scene, ...timings,
    ...targets, ...targets.flatMap((t) => ["use", "take", "open", ...items].flatMap((h) => [`${t}-${h}`, `${t}-${h}-${FULL}`]))]);
}
/** Tippfehler in sounds.json: Bausteine, die es nicht gibt, und Geräusche, die nie jemand ruft. */
export function checkCues(room: Room3D, def: Room, known: KnownNames): string[] {
  const out: string[] = [], cues = planRoom(room, { skip: true });
  for (const [key, s] of Object.entries(room.sounds)) if (!BLOCKS[s.sound]) out.push(`${key}: Klangbaustein „${s.sound}“ gibt es nicht`);
  for (const kind of ["hall", "music"] as const) {
    const all = Object.entries(room.sounds).filter(([, s]) => BLOCKS[s.sound]?.kind === kind).map(([k]) => k);
    if (all.length > 1) out.push(`${all.join(", ")}: höchstens ein Baustein der Art „${kind}“ je Raum`);
  }
  const names = calls(def, known, [...cues.named.keys()].filter((k) => k.startsWith(SCENE_KEY)), timingCalls(room)), driven = drivenSounds(room);
  for (const f of cues.floors) if (isWholeFloor(f) && !driven.has(f.key)) out.push(`${f.key}: gilt immer und verdeckt „${FLOOR}“. Es fehlt ein Drive { "do": "sound", "sound": "${f.key}" }`);
  for (const key of cues.named.keys()) if (!names.has(key)) out.push(`${key}: erklingt nie. Es fehlt „at“, ein Drive { "do": "sound", "sound": "${key}" } oder ein Name aus der Liste im README, „Klang“`);
  // Eigene Phasen für den Klang spiegeln die eines Asset-Pakets. Laufen sie auseinander, sitzt der Schlag nicht mehr.
  const phases = Object.entries(room.phases);
  for (const [a, p] of phases) for (const [b, q] of phases) if (a < b && p.part !== undefined && p.part === q.part && JSON.stringify([p.rpm, p.upSec, p.downSec]) !== JSON.stringify([q.rpm, q.upSec, q.downSec]))
    out.push(`Phasen „${a}“ und „${b}“ gehören beide zu „${p.part}“, haben aber verschiedene Werte. Am besten nur eine behalten`);
  return out;
}

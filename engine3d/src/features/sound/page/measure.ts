// Misst die fertige Mischung eines Raums im OfflineAudioContext: alles zugleich, was laut tools/check/soundMixes.mjs zusammen
// klingen kann, dazu Schritte im Laufschritt und jede Sekunde die lautesten Einzelgeräusche. Ohne Ort, also ohne Abschwächung
// durch Abstand. Lauter wird es im Spiel nicht.
import type { Room3D } from "../../../world/schema.ts";
import { renderBlock, type Clip } from "../blocks/index.ts";
import { planRoom, type Cue, type RoomCues } from "../cues.ts";
import { createMixer, KNEE } from "../mixer.ts";
import { loudness } from "../store.ts";
import { peakOf, rmsOf } from "../dsp.ts";

export type RoomLevel = { room: string; volume: number; peak: number; rms: number; /** Anteil der Werte, die die Begrenzung anfasst */ limited: number; /** Was zu hören war, das Lauteste zuerst */ sounds: string[] };
const SECONDS = 9;

const power = (c: Cue) => c.def.gain * c.block.level;
/** Was von `keys` wirklich in die Mischung kommt. `loud`: die drei lautesten Einzelgeräusche */
function heardOf(cues: RoomCues, keys: ReadonlySet<string>) {
  const among = (list: Iterable<Cue>) => [...list].filter((c) => keys.has(c.key));
  return { loops: among(cues.loops), timed: among(cues.timed), loud: among([...cues.switched, ...cues.named.values()]).sort((a, b) => power(b) - power(a)).slice(0, 3) };
}

/** `mixes`: Schlüssel aus sounds.json je Menge. Mengen, von denen nach der Auswahl dasselbe bleibt, klingen gleich und zählen einmal.
 * Volle Lautstärke hört nur die Menge mit der höchsten Spitze: Die Begrenzung hat kein Gedächtnis und lässt das Lauteste das Lauteste bleiben. */
export async function measureRoom(id: string, room: Room3D, mixes: readonly (readonly string[])[], cached: Map<string, Clip>): Promise<RoomLevel[]> {
  const cues = planRoom(room), all = mixes.map((keys) => heardOf(cues, new Set(keys))), out: RoomLevel[] = [];
  let loudest: { cues: Sum; peak: number } | undefined;
  const different = new Map(all.map((heard) => [Object.values(heard).flat().map((c) => c.key).join(), heard]));
  for (const heard of different.values()) {
    const mix = { ...cues, ...heard }, level = await measureMix(id, room, 0.7, mix, cached);
    out.push(level);
    if (!loudest || level.peak > loudest.peak) loudest = { cues: mix, peak: level.peak };
  }
  return loudest ? [...out, await measureMix(id, room, 1, loudest.cues, cached)] : out;
}

type Sum = RoomCues & { loud: Cue[] };
/** Einzelgeräusche samt der Sekunde, in der sie beginnen */
function* strikes(room: Room3D, { timed, loud, floors }: Sum): Generator<[Cue, number]> {
  for (const c of timed) {
    const turn = 60 / room.phases[c.def.phase!]!.rpm;
    for (const at of c.def.at!) for (let s = at * turn; s < SECONDS; s += turn) yield [c, s];
  }
  for (let s = 0.45; s < SECONDS; s++) for (const c of loud) yield [c, s];
  for (let s = 0; s < SECONDS; s += 0.42) for (const c of floors.slice(0, 1)) yield [c, s];
}

async function measureMix(id: string, room: Room3D, volume: number, cues: Sum, cached: Map<string, Clip>): Promise<RoomLevel> {
  const ctx = new OfflineAudioContext(2, SECONDS * 48000, 48000), mixer = createMixer(ctx), { hall, music, loops } = cues, lasting = music ? [...loops, music] : loops;
  const clip = (c: Cue) => { let x = cached.get(c.def.sound); if (!x) cached.set(c.def.sound, (x = renderBlock(c.def.sound))); return x; };
  mixer.setMaster(loudness({ muted: false, volume }), 0);
  mixer.setHearing(id, "open", 0);
  if (hall) mixer.setHall(id, clip(hall), hall.def.gain);
  for (const c of lasting) mixer.play(id, clip(c), { gain: c.def.gain, loop: true, music: c === music });
  for (const [c, delay] of strikes(room, cues)) mixer.play(id, clip(c), { gain: c.def.gain, delay });
  const out = await ctx.startRendering(), channels = [out.getChannelData(0), out.getChannelData(1)];
  const over = channels.reduce((n, c) => n + c.reduce((k, v) => k + Number(Math.abs(v) > KNEE), 0), 0);
  const sounds = [...lasting, ...cues.timed, ...cues.loud].sort((a, b) => power(b) - power(a)).map((c) => c.key);
  return { room: id, volume, peak: peakOf(channels), rms: rmsOf(channels), limited: over / (2 * out.length), sounds };
}

// Misst die fertige Mischung eines Raums im OfflineAudioContext: alle Dauerklänge zugleich, auch die sich ausschließen,
// Schritte im Laufschritt und jede Sekunde die lautesten Einzelgeräusche. Ohne Ort, also ohne Abschwächung durch Abstand.
// Lauter wird es im Spiel nicht.
import type { Room3D } from "../../../world/schema.ts";
import { renderBlock, type Clip } from "../blocks/index.ts";
import { planRoom, type Cue } from "../cues.ts";
import { createMixer, KNEE } from "../mixer.ts";
import { loudness } from "../store.ts";
import { peakOf, rmsOf } from "../dsp.ts";

export type RoomLevel = { room: string; volume: number; peak: number; rms: number; /** Anteil der Werte, die die Begrenzung anfasst */ limited: number };
const SECONDS = 9;

export async function measureRoom(id: string, room: Room3D, volume: number, cached: Map<string, Clip>): Promise<RoomLevel> {
  const ctx = new OfflineAudioContext(2, SECONDS * 48000, 48000), mixer = createMixer(ctx), cues = planRoom(room);
  const clip = (c: Cue) => { let x = cached.get(c.def.sound); if (!x) cached.set(c.def.sound, (x = renderBlock(c.def.sound))); return x; };
  mixer.setMaster(loudness({ muted: false, volume }), 0);
  mixer.setHearing(id, "open", 0);
  if (cues.hall) mixer.setHall(id, clip(cues.hall), cues.hall.def.gain);
  for (const c of [...cues.loops, ...(cues.music ? [cues.music] : [])]) mixer.play(id, clip(c), { gain: c.def.gain, loop: true, music: c === cues.music });
  for (const c of cues.timed) {
    const turn = 60 / room.phases[c.def.phase!]!.rpm;
    for (const at of c.def.at!) for (let s = at * turn; s < SECONDS; s += turn) mixer.play(id, clip(c), { gain: c.def.gain, delay: s });
  }
  const power = (c: Cue) => c.def.gain * c.block.level;
  const loud = [...cues.switched, ...cues.named.values()].sort((a, b) => power(b) - power(a)).slice(0, 3);
  for (let s = 0.45; s < SECONDS; s++) for (const c of loud) mixer.play(id, clip(c), { gain: c.def.gain, delay: s });
  for (let s = 0; s < SECONDS; s += 0.42) for (const c of cues.floors.slice(0, 1)) mixer.play(id, clip(c), { gain: c.def.gain, delay: s });
  const out = await ctx.startRendering(), channels = [out.getChannelData(0), out.getChannelData(1)];
  const over = channels.reduce((n, c) => n + c.reduce((k, v) => k + Number(Math.abs(v) > KNEE), 0), 0);
  return { room: id, volume, peak: peakOf(channels), rms: rmsOf(channels), limited: over / (2 * out.length) };
}

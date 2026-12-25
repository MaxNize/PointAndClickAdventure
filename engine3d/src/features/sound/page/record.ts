// Nimmt eine Aufnahme (takes.ts) im OfflineAudioContext auf: Orte, Kamera, Nachhall und Takte kommen aus den Daten des Raums.
import type { Point, Room } from "@engine/core/schema/index.ts";
import { createRoomDrives } from "../../../world/drives.ts";
import { createRoomFrame } from "../../../world/roomFrame.ts";
import type { Room3D, Vec3 } from "../../../world/schema.ts";
import { standardView } from "../../../world/standardView.ts";
import type { Clip } from "../blocks/index.ts";
import { SCENE_KEY } from "../board.ts";
import { FLOOR, isWholeFloor, ownerOf, planRoom, type Cue, type RoomCues } from "../cues.ts";
import { createMixer, type Mixer, type PlayOptions } from "../mixer.ts";
import { loudness } from "../store.ts";
import type { Take } from "./takes.ts";

const RATE = 48000, /** Schrittlänge von Vita in Einheiten */ STEP = 53, EAR = 0.45, HEAD = 1.5, HANDS = 1;

/** Ort auf dem Weg zur Sekunde `t` */
export function along(path: Take["path"], t: number): Point {
  const next = path.findIndex(([at]) => at > t), [a, b] = [path[Math.max(0, next - 1)]!, path[next]];
  if (next === 0 || !b) return next === 0 ? [path[0]![1], path[0]![2]] : [path.at(-1)![1], path.at(-1)![2]];
  const k = (t - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
/** Sekunden, zu denen ein Fuß aufsetzt */
export function footfalls({ path, seconds }: Pick<Take, "path" | "seconds">): number[] {
  const out: number[] = [];
  let way = 0, last = along(path, 0);
  for (let t = 0; t < seconds; t += 0.01) {
    const now = along(path, t);
    way += Math.hypot(now[0] - last[0], now[1] - last[1]);
    last = now;
    if (way >= STEP) { out.push(t); way -= STEP; }
  }
  return out;
}

/** Hörer wie im Spiel zwischen Kamera und Spielfigur. Er geht mit ihr, die Kamera steht. */
function listen(ctx: OfflineAudioContext, mixer: Mixer, take: Take, room: Room3D): void {
  const frame = createRoomFrame(room.frame), view = standardView(room), local = ([x, y, z]: Vec3) => frame.toWorld([x * 100, z * 100], y), eye = local(view.position);
  const ear = (t: number) => frame.toWorld(along(take.path, t), HEAD).sub(eye).multiplyScalar(EAR).add(eye), { listener } = ctx;
  mixer.setListener(ear(0), local(view.target).sub(eye).normalize());
  for (let t = 0.1; t < take.seconds; t += 0.1) { const p = ear(t); listener.positionX.linearRampToValueAtTime(p.x, t); listener.positionY.linearRampToValueAtTime(p.y, t); listener.positionZ.linearRampToValueAtTime(p.z, t); }
}
/** Ort eines Klangs: die Figur, `spot`, sonst das Asset, zu dem der Schlüssel gehört */
function placing(take: Take, room: Room3D) {
  const frame = createRoomFrame(room.frame), ids = room.assets.map((a) => a.id);
  return ({ key }: Cue, spot = actorOf(take, key)): Pick<PlayOptions, "at"> => {
    if (spot) return { at: frame.toWorld(spot, HANDS) };
    const asset = room.assets.find((a) => a.id === ownerOf(key, ids));
    return asset ? { at: frame.toWorld(asset.at as Point, (asset.elevation ?? 0) + 0.4) } : {};
  };
}
const actorOf = (take: Take, key: string) => Object.entries(take.figures ?? {}).find(([start]) => key.startsWith(start))?.[1];
/** Gehört der Takt einer Figur, klingt nur der Clip, den sie im Raum von selbst zeigt (`actors`). */
const shows = (take: Take, room: Room3D, { key, def }: Cue) => !actorOf(take, key) || Object.values(room.actors).some((a) => a.clips.some((c) => c.clip === def.phase));

type Sounds = { cues: RoomCues; on(c: Cue): boolean };
function soundsOf(take: Take, room: Room3D): Sounds {
  const drives = createRoomDrives({ ...room, parts: {} }, {} as Room);
  drives.sync({ flags: new Set(take.flags), inventory: new Map() }, { snap: true });
  return { cues: planRoom(room), on: (c) => !c.key.startsWith(SCENE_KEY) && drives.isOn("sounds", c.key) };
}
type Strike = { cue: Cue; at: number; spot?: Point };
/** Alle einzelnen Geräusche der Aufnahme */
export function strikes(take: Take, room: Room3D, { cues, on } = soundsOf(take, room)): Strike[] {
  const beats = cues.timed.filter((c) => on(c) && shows(take, room, c)).flatMap((cue) => {
    const turn = 60 / room.phases[cue.def.phase!]!.rpm;
    return cue.def.at!.flatMap((share) => Array.from({ length: Math.ceil(take.seconds / turn) }, (_, i) => ({ cue, at: (i + share) * turn })));
  });
  const ground = cues.floors.filter(on).find((f) => isWholeFloor(f) || f.key === FLOOR), all = [...cues.named.values(), ...cues.switched];
  const steps = ground ? footfalls(take).map((at) => ({ cue: ground, at, spot: along(take.path, at) })) : [];
  const hits = take.hits.map(({ key, at, spot }) => {
    const cue = all.find((c) => c.key === key);
    if (!cue) throw new Error(`„${take.title}“: „${key}“ steht nicht als Geräusch in ${take.room}/sounds.json`);
    return { cue, at, ...(spot && { spot }) };
  });
  return [...beats, ...steps, ...hits].filter((s) => s.at < take.seconds).sort((a, b) => a.at - b.at);
}

/** Zwei Kanäle, so laut wie im Spiel bei Lautstärke 0,7 */
export function record(take: Take, room: Room3D, clip: (name: string, n: number) => Clip): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, take.seconds * RATE, RATE), mixer = createMixer(ctx), sounds = soundsOf(take, room), place = placing(take, room), { hall } = sounds.cues;
  mixer.setMaster(loudness({ muted: false, volume: 0.7 }), 0);
  mixer.setHearing(take.room, "open", 0);
  if (hall) mixer.setHall(take.room, clip(hall.def.sound, 0), hall.def.gain);
  listen(ctx, mixer, take, room);
  for (const c of sounds.cues.loops.filter(sounds.on)) mixer.play(take.room, clip(c.def.sound, 0), { gain: c.def.gain, loop: true, fadeIn: 0.8, ...place(c) });
  strikes(take, room, sounds).forEach(({ cue, at, spot }, n) => mixer.play(take.room, clip(cue.def.sound, n), { gain: cue.def.gain, delay: at, ...place(cue, spot) }));
  return ctx.startRendering();
}

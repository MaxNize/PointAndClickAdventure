// Mischpult: Klang → Ort im Raum → Raum (Dämpfung, Nachhall) → Summe mit weicher Begrenzung. Nimmt auch einen
// OfflineAudioContext, deshalb misst die Prüfung genau das, was im Spiel zu hören ist.
import type { Clip } from "./blocks/index.ts";

export type Spot = { x: number; y: number; z: number };
export type PlayOptions = { gain?: number; rate?: number; at?: Spot; loop?: boolean; /** Sekunden bis zum Beginn */ delay?: number; /** Sekunden bis zur vollen Lautstärke */ fadeIn?: number; music?: boolean };
export type Voice = { setGain(gain: number, seconds?: number): void; setRate(rate: number): void; stop(seconds?: number): void };
/** `open`: im Raum. `door`: nebenan bei offener Tür. `shut`: nebenan, dumpf durch die Tür. `off`: nicht zu hören. */
export type Hearing = "open" | "door" | "shut" | "off";
/** `wet`: was in den Nachhall geht. `tail`: was aus ihm noch herauskommt, sonst klänge ein Saal nach dem Schnitt weiter. */
const HEARING: Record<Hearing, { level: number; lowpass: number; wet: number; tail: number }> = {
  open: { level: 1, lowpass: 20000, wet: 1, tail: 1 }, door: { level: 0.6, lowpass: 5000, wet: 0.5, tail: 1 }, shut: { level: 0.3, lowpass: 320, wet: 0, tail: 1 }, off: { level: 0, lowpass: 320, wet: 0, tail: 0 },
};
/** Bis KNEE unverändert, darüber weich gebogen bis höchstens 0,97 */
export const KNEE = 0.7, CEILING = 0.97;
const RANGE = 4;
export function softLimit(x: number): number {
  const a = Math.abs(x);
  return a <= KNEE ? x : Math.sign(x) * (KNEE + (CEILING - KNEE) * Math.tanh((a - KNEE) / (CEILING - KNEE)));
}

export function createMixer(ctx: BaseAudioContext) {
  const gain = (value: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const limiter = ctx.createWaveShaper(), points = 8193;
  // Die Kurve gilt nur für −1 bis 1. Davor durch RANGE geteilt, fängt sie auch Spitzen bis 4 ab.
  limiter.curve = Float32Array.from({ length: points }, (_, i) => softLimit(((i / (points - 1)) * 2 - 1) * RANGE));
  limiter.connect(ctx.destination);
  const master = gain(1, gain(1 / RANGE, limiter)), musicBus = gain(1, master);
  const buffers = new WeakMap<Clip, AudioBuffer>();
  const bufferOf = (clip: Clip) => {
    let b = buffers.get(clip);
    if (!b) {
      b = ctx.createBuffer(clip.channels.length, clip.channels[0]!.length, clip.rate);
      clip.channels.forEach((c, i) => b!.copyToChannel(c, i));
      buffers.set(clip, b);
    }
    return b;
  };
  const glide = (p: AudioParam, value: number, seconds: number) => {
    if (seconds <= 0) { p.cancelScheduledValues(0); p.value = value; } else p.setTargetAtTime(value, ctx.currentTime, seconds / 3);
  };

  type Strip = { dry: GainNode; filter: BiquadFilterNode; level: GainNode; wet: GainNode; tail: GainNode; hall?: ConvolverNode; send: number; hearing: Hearing };
  const strips = new Map<string, Strip>();
  const strip = (room: string): Strip => {
    let s = strips.get(room);
    if (!s) {
      const level = gain(0, master), filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = HEARING.off.lowpass;
      filter.connect(level);
      const wet = ctx.createGain();
      wet.gain.value = 0;
      level.connect(wet);
      strips.set(room, (s = { dry: gain(1, filter), filter, level, wet, tail: gain(HEARING.off.tail, master), send: 0, hearing: "off" }));
    }
    return s;
  };

  return {
    ctx,
    setMaster: (value: number, seconds = 0.08) => glide(master.gain, value, seconds),
    setMusic: (value: number, seconds = 0.8) => glide(musicBus.gain, value, seconds),
    setHall(room: string, clip: Clip, send: number) {
      const s = strip(room), hall = ctx.createConvolver();
      hall.buffer = bufferOf(clip);
      s.hall?.disconnect();
      s.hall = hall;
      s.wet.connect(hall).connect(s.tail);
      s.send = send;
      glide(s.wet.gain, send * HEARING[s.hearing].wet, 0);
    },
    /** Der Raum geht: Sein Zug verstummt sofort, samt allem, was dort noch ausklingt. */
    dropRoom(room: string) {
      const s = strips.get(room);
      if (!s) return;
      strips.delete(room);
      for (const node of [s.dry, s.filter, s.level, s.wet, s.tail, s.hall]) node?.disconnect();
    },
    setHearing(room: string, hearing: Hearing, seconds = 0.5) {
      const s = strip(room), h = HEARING[hearing];
      if (s.hearing === hearing) return;
      s.hearing = hearing;
      glide(s.level.gain, h.level, seconds); glide(s.filter.frequency, h.lowpass, seconds); glide(s.wet.gain, s.send * h.wet, seconds); glide(s.tail.gain, h.tail, seconds);
    },
    setListener(p: Spot, forward: Spot) {
      const l = ctx.listener;
      // Firefox kennt am Hörer nur die alten Aufrufe. Ohne sie bräche hier jedes Bild ab, und das Spiel stünde.
      if (!("positionX" in l)) { const old = l as AudioListener; old.setPosition(p.x, p.y, p.z); old.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0); return; }
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = forward.x; l.forwardY.value = forward.y; l.forwardZ.value = forward.z;
    },
    play(room: string, clip: Clip, o: PlayOptions = {}): Voice {
      const src = ctx.createBufferSource(), start = ctx.currentTime + (o.delay ?? 0), level = ctx.createGain(), nodes: AudioNode[] = [src, level];
      src.buffer = bufferOf(clip);
      src.loop = o.loop ?? false;
      src.playbackRate.value = o.rate ?? 1;
      src.connect(level);
      if (o.fadeIn) { level.gain.value = 0; level.gain.setTargetAtTime(o.gain ?? 1, start, o.fadeIn / 3); } else level.gain.value = o.gain ?? 1;
      const out = o.music ? musicBus : strip(room).dry;
      if (o.at) {
        const pan = new PannerNode(ctx, { panningModel: "equalpower", distanceModel: "inverse", refDistance: 4, rolloffFactor: 0.7, positionX: o.at.x, positionY: o.at.y, positionZ: o.at.z });
        level.connect(pan).connect(out);
        nodes.push(pan);
      } else level.connect(out);
      src.onended = () => { for (const n of nodes) n.disconnect(); };
      // Schleifen setzen dort ein, wo sie ohne Pause stünden. So beginnt die Musik nicht bei jedem Raumwechsel von vorn.
      src.start(start, o.loop ? start % src.buffer.duration : 0);
      return {
        setGain: (value, seconds = 0.3) => glide(level.gain, value, seconds),
        setRate: (rate) => glide(src.playbackRate, rate, 0.1),
        stop(seconds = 0.3) { glide(level.gain, 0, seconds); src.stop(ctx.currentTime + seconds * 2.5); },
      };
    },
  };
}
export type Mixer = ReturnType<typeof createMixer>;

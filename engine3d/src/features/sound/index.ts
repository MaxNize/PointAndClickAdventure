// Klang. Was ein Raum hören lässt, steht in world3d/<raum>/sounds.json (README, „Klang“). Zeitgeber sind die
// Phasen der Räume, `footstep`, `interactionStarted`, `transit` und die Ereignisse des Kerns. Vor dem ersten Klick
// klingt nichts, Mischpult und Klänge entstehen aber schon beim Laden.
import { createTimingCalls } from "../timing/calls.ts"; import { timingSource } from "../timing/source.ts";
import { Vector3, type Object3D } from "three/webgpu";
import { isSplitter } from "@engine/core/interaction/items/held.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { browserStorage } from "../../app/graphicsStore.ts";
import { covers } from "../../app/behindTitle.ts";
import { readGameOptions } from "../../app/options.ts";
import { deviceLoss } from "../../render/deviceLoss.ts";
import type { Feature } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import { createBank } from "./bank.ts";
import { beatOf, createBeatMemory } from "./beat.ts";
import { createCaptions, hasCaptions } from "./captions/index.ts";
import { listenFrom } from "./ear.ts";
import { soundBoard, type Note } from "./board.ts";
import { cueFor, doorNames, interactionNames, pickUpNames, planRoom, type Cue, type RoomCues } from "./cues.ts";
import { nextHall } from "./halls.ts";
import { createHearing } from "./hearing.ts";
import { createMixer, type Hearing, type Mixer, type Voice } from "./mixer.ts";
import { createArrivals, createOneShots } from "./oneShots.ts";
import { centerOf, createFloorFinder, objectOf } from "./place.ts";
import { isMuteKey, keepSettings, loudness, wakes } from "./store.ts";
import { createSwitches } from "./switched.ts";
import { titleGate } from "../../ui/title/gate.ts";

type RoomState = { room: StageRoom; cues: RoomCues; voices: Map<string, Voice>; /** Eingestellte Lautstärke je Dauerklang */ gains: Map<string, number>; /** Ort je Dauerklang, solange er klingt */ spots: Map<string, Vector3>; struck: ReturnType<typeof createBeatMemory>; switched: ReturnType<typeof createSwitches>; hall: boolean };
/** Andere Figuren treten leiser auf als Lio */
const OTHERS = 0.6;

type How = Pick<Note, "gain" | "rate" | "delay">;
const tuned = ({ def }: { def: Pick<Cue["def"], "gain"> }, n: number, { gain = 1, rate = 1, delay = 0 }: How = {}) => ({ gain: def.gain * gain, delay, rate: rate * (1 + (((n * 5) % 7) - 3) * 0.008) });

const sound: Feature = (ctx) => {
  const { stage, settings, events, host } = ctx, { runtime } = host;
  const bank = createBank(), floorAt = createFloorFinder(), shots = createOneShots(runtime, events), captions = createCaptions(ctx);
  const rooms = new Map<string, RoomState>(), waiting: RoomState[] = [];
  let mixer: Mixer | undefined, fresh = true, count = 0;
  /** In diesem Bild wurde ein Gegenstand abgelehnt, weil die Höchstmenge erreicht ist. */
  let full = false;
  // Reihenfolge: erst der Startraum mit seiner Musik, dann die übrigen Räume, deren Musik zuletzt, sie rechnet am längsten.
  const sounds = (r: RoomState) => [...r.cues.floors, ...r.cues.loops, ...r.cues.timed, ...r.cues.switched, ...r.cues.named.values(), ...(r.cues.hall ? [r.cues.hall] : [])];
  /** Alle, die zugleich kamen. Berechnete Klänge bleiben in der Bank, auch wenn der Raum geht. */
  const request = () => {
    const [first, ...rest] = waiting.splice(0).sort((a, b) => Number(b.room === stage.active) - Number(a.room === stage.active));
    if (first) for (const c of [...sounds(first), ...(first.cues.music ? [first.cues.music] : []), ...rest.flatMap(sounds), ...rest.flatMap((r) => r.cues.music ?? [])]) void bank.want(c.def.sound);
  };

  const hearing = createHearing(stage), titled = readGameOptions(location.search).title;
  /** Hinter dem Titel sind die Räume still, nur die Oberfläche klingt. Mit der Blende ins Spiel blenden auch ihre Dauerklänge auf. */
  const covered = () => covers(titled, titleGate.view.phase), heardIn = (r: RoomState): Hearing => (covered() ? "off" : hearing.of(r.room.id));
  /** Einmal abspielen. `at` geht vor dem Ort aus sounds.json. */
  const strike = (r: RoomState, cue: Cue | undefined, at?: Vector3, how?: How, who?: string) => {
    const heard = heardIn(r);
    if (!cue || heard === "off") return;
    const o = at ? undefined : objectOf(r.room, cue), spot = at ?? (o && centerOf(o));
    // Wie bei Schleifen: Durch die geschlossene Tür dringt nur, was einen Ort hat. Die Standuhr bleibt in ihrem Saal.
    if (heard === "shut" && !spot) return;
    // Der Text steht auch, wenn der Ton aus ist oder noch rechnet.
    captions.hit(r.room.id, cue, spot, who);
    const clips = mixer && bank.get(cue.def.sound);
    if (!clips) return;
    const n = count++;
    // Fassung und Tonhöhe wechseln der Reihe nach statt zufällig, damit ein Durchlauf wiederholbar klingt.
    return mixer!.play(r.room.id, clips[n % clips.length]!, { ...tuned(cue, n, how), at: spot });
  };
  const active = () => rooms.get(stage.active.id)!;
  /** Klang der Oberfläche: ohne Ort, im Hall des Raums, in dem man steht */
  const direct = (key: string, how: How) => { const clips = bank.get(key), n = count++; return clips && mixer?.play(active().room.id, clips[n % clips.length]!, tuned({ def: { gain: 1 } }, n, how)); };
  const called = ({ key, block, at, ...how }: Note) => (block ? direct(key, how) : strike(active(), active().cues.named.get(key), at && new Vector3(at.x, at.y, at.z), how));
  const headOf = (key: string) => { const a = ctx.actor(key); return a && a.root.position.clone().setY(a.root.position.y + 1); };

  /** Das Mischpult steht stumm bereit, sobald beim Laden Zeit ist: Es holt den Tonausgang des Rechners, das dauert bis zu einer halben Sekunde und fiele sonst in den Klick auf „Eintreten“. */
  let ready: Mixer | undefined;
  const prepare = () => (ready ??= createMixer(new AudioContext({ latencyHint: "interactive" })));
  const early = setTimeout(prepare, 0);
  /** Klingen darf es erst ab dem ersten Klick. Bis dahin bleibt `mixer` leer, sonst käme alles bis dahin auf einmal. */
  function start() {
    if (mixer || deviceLoss.lost) return;
    mixer = prepare();
    const audio = mixer.ctx as AudioContext;
    mixer.setMaster(loudness(settings.values), 0);
    mixer.setMusic(settings.values.music ? 1 : 0, 0);
    void audio.resume();
  }
  const onKey = (e: KeyboardEvent) => { if (wakes(e)) start(); if (isMuteKey(e)) settings.set({ muted: !settings.values.muted }); };
  /** Still im Hintergrund, und für immer, wenn die Grafikkarte weg ist */
  const onVisible = () => { const audio = mixer?.ctx as AudioContext | undefined; if (audio) void (document.hidden || deviceLoss.lost ? audio.suspend() : audio.resume()); };
  window.addEventListener("pointerdown", start, true);
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("visibilitychange", onVisible);

  const timings = createTimingCalls(timingSource(runtime), (name) => { const r = active(); strike(r, cueFor(r.cues, name)); }, () => ctx.host.clock);
  const offs = [
    deviceLoss.subscribe(onVisible),
    // Nach „Neues Spiel“ geht der Titel ohne Klick auf, wenn der Browser den Ton erlaubt (app/saving/soundAllowed.ts).
    titleGate.subscribe(() => { if (titleGate.view.phase === "opening") start(); }),
    keepSettings(settings, browserStorage()),
    settings.subscribe(() => { mixer?.setMaster(loudness(settings.values)); mixer?.setMusic(settings.values.music ? 1 : 0); }),
    events.on("footstep", ({ actor, world }) => { const r = active(); strike(r, floorAt(r.room, r.cues.floors.filter((f) => r.room.drives.isOn("sounds", f.key)), world), world, { gain: actor === PLAYER ? 1 : OTHERS }, actor); }),
    events.on("interactionStarted", ({ target, verb, item }) => { const r = active(); strike(r, cueFor(r.cues, ...interactionNames(target, item ?? verb, full))); }),
    runtime.events.on("error", ({ code }) => { if (code === "inventory.quest-limit") full = true; }),
    events.on("transit", (e) => hearing.through(e, (name, here, beyond) => { const r = rooms.get(here)!; strike(r, cueFor(r.cues, ...doorNames(name, beyond))); })),
    runtime.events.on("inventoryChanged", ({ item, count: now }) => {
      const before = bag.get(item) ?? 0, r = active();
      bag.set(item, now);
      if (now > before) strike(r, cueFor(r.cues, ...pickUpNames(item, isSplitter(runtime.content, item))), headOf(PLAYER));
    }),
    createArrivals(runtime, events, () => stage.active.id, (name, late) => { const r = active(), voice = strike(r, cueFor(r.cues, name)); if (late) shots.add(voice); }),
    timings.dispose,
    runtime.events.on("actorActivityChanged", ({ actor, activity }) => { const r = active(); strike(r, cueFor(r.cues, activity), headOf(actor)); }),
    // Ein neuer Raum steht sofort, wie er ist, ebenso alles nach dem Überspringen. Was dabei angeht, hat nicht gerade geschaltet.
    runtime.events.on("roomEntered", () => { fresh = true; }), events.on("caughtUp", () => { fresh = true; }), shots.dispose,
  ];
  const bag = new Map(runtime.state.inventory);

  /** Laufenden Dauerklang nachstellen. Was sich nicht ändert, bleibt in Ruhe, sonst wäre jede langsame Einblendung nach einem Bild vorbei. */
  function follow(r: RoomState, { key, def }: Cue, voice: Voice, gain: number, level: number) {
    if (def.phase !== undefined || Math.abs(gain - r.gains.get(key)!) > 1e-4) { voice.setGain(gain, 0.1); r.gains.set(key, gain); }
    if (def.phase !== undefined) voice.setRate(0.55 + 0.45 * level);
  }
  /** Wie laut ein Dauerklang gerade sein soll. Durch die Tür dringt nur, was einen Ort hat. Raumton und Musik bleiben, wo sie sind. */
  function wanted({ room: { drives } }: RoomState, { key, def }: Cue, heard: Hearing, placed: boolean) {
    const through = heard === "open" || (heard !== "off" && placed), level = def.phase === undefined ? 1 : drives.phase(def.phase).level;
    return { level, gain: through && drives.isOn("sounds", key) ? def.gain * level * soundBoard.level(key) : 0 };
  }
  /** Wo ein Dauerklang steht. Ton oder Text fragt zuerst, dann gilt der Ort für beide, bis der Klang verstummt. */
  const spotOf = ({ spots }: RoomState, key: string, o: Object3D) => spots.get(key) ?? spots.set(key, centerOf(o)).get(key)!;
  const silence = ({ voices, spots }: RoomState, key: string, seconds: number) => { voices.get(key)?.stop(seconds); voices.delete(key); spots.delete(key); };
  function loops(r: RoomState, heard: Hearing) {
    const { music } = r.cues;
    for (const cue of music ? [...r.cues.loops, music] : r.cues.loops) {
      const { key, def } = cue, isMusic = cue === music, o = isMusic ? undefined : objectOf(r.room, cue), { level, gain } = wanted(r, cue, heard, o !== undefined);
      if (gain < 1e-3) { silence(r, key, hearing.fade(isMusic ? 2.5 : 0.6)); continue; }
      if (o) captions.loop(r.room.id, cue, () => spotOf(r, key, o));
      const voice = r.voices.get(key), clip = mixer && bank.get(def.sound)?.[0];
      if (voice) follow(r, cue, voice, gain, level);
      if (voice || !clip) continue;
      r.gains.set(key, gain);
      r.voices.set(key, mixer!.play(r.room.id, clip, { gain, loop: true, fadeIn: isMusic ? 4 : 0.8, music: isMusic, ...(o ? { at: spotOf(r, key, o) } : {}), ...(def.phase === undefined ? {} : { rate: 0.55 + 0.45 * level }) }));
    }
  }

  /** Was an festen Stellen einer Phase oder eines Clips erklingt */
  function beats(r: RoomState) {
    for (const cue of r.cues.timed) {
      const beat = beatOf(r.room, cue.def.phase!, ctx.actor);
      if (r.struck(cue.key, beat, cue.def.at!, fresh) && r.room.drives.isOn("sounds", cue.key)) strike(r, cue, beat?.at);
    }
  }
  /** Was ein Drive gerade angeschaltet hat */
  function switches(r: RoomState, near: boolean) {
    const { drives } = r.room;
    for (const cue of r.cues.switched) if (r.switched(cue.key, drives.isOn("sounds", cue.key), drives.time, { after: cue.block.after, fresh }) && near) shots.add(strike(r, cue));
  }
  const near = () => (soundBoard.atCamera ? undefined : ctx.actor(PLAYER)?.root.position); // Zu wem das Ohr rückt
  return {
    room(room) {
      const state: RoomState = { room, cues: planRoom(room.world), voices: new Map(), gains: new Map(), spots: new Map(), struck: createBeatMemory(), switched: createSwitches(), hall: false };
      rooms.set(room.id, state);
      if (waiting.push(state) === 1) queueMicrotask(request);
      return {
        dispose() {
          for (const voice of state.voices.values()) voice.stop(0);
          ready?.dropRoom(room.id);
          rooms.delete(room.id);
        },
      };
    },
    update({ dt }) {
      if (mixer) listenFrom(mixer, ctx.camera, near(), hasCaptions(stage.active.world));
      for (const name of soundBoard.ordered()) void bank.want(name);
      if (ready) nextHall(rooms.values(), ready, bank);
      for (const r of rooms.values()) {
        const heard = hearing.of(r.room.id);
        beats(r);
        switches(r, heard === "open" || heard === "door");
        mixer?.setHearing(r.room.id, heard, hearing.seconds);
        if (!covered()) loops(r, heard);
      }
      timings.update(); soundBoard.flush(mixer?.ctx.currentTime, called);
      captions.update(dt);
      fresh = full = false;
      hearing.done();
    },
    dispose() {
      offs.forEach((off) => off());
      captions.dispose();
      window.removeEventListener("pointerdown", start, true);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("visibilitychange", onVisible);
      bank.dispose();
      clearTimeout(early);
      void (ready?.ctx as AudioContext | undefined)?.close();
    },
  };
};
export default sound;

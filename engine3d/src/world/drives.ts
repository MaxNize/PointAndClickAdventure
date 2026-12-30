// Verbindet den Spielstand mit den Bewegungen eines Raums: Teile und Signale schalten `drives`, die Zeit macht daraus
// Lage, Sichtbarkeit und Leuchten je Knoten. Ohne three, damit alles in Node prüfbar ist. Die Bühne überträgt `nodes`
// auf die Szene. Noch nicht zugeordnete Teile tun hier nichts, die Prüfung meldet sie.
import type { Room } from "@engine/core/schema/index.ts";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { createClipClock, type ClipClock } from "./clips.ts";
import { glowLevel, pour, smooth, swing, type GlowDrive, type LiquidLevel } from "./driveLevels.ts";
import { createFlywheel, type Flywheel } from "./flywheel.ts";
import { followGauges, type ReadGauge } from "./gauge.ts";
import { hitMarks } from "./hitMarks.ts"; import { moodRamp } from "./moodRamp.ts";
import type { PhaseLead } from "./leads.ts";
import { createMotions, flickerAt, seedOf, type MotionSystem, type NodeOffset, type PhaseState } from "./motions.ts";
import { allDrives, visibleParts } from "./roomChecks.ts";
import type { ClipDrive, ClipMode, Drive, Room3D } from "./schema.ts";
import type { LedKeys } from "./timingSchema.ts"; import { walksOf, type WalkState } from "./walkerSchema.ts";

export type Channel = "emitters" | "lights" | "sounds";
/** `key` mit Abschnitt, z. B. `emitters.funken`, weil Effekt und Klang gleich heißen dürfen. */
export type PhaseHit = { phase: string; key: string };

export type RoomDrives = {
  /**
   * Gleicht alle Teile und Signale mit dem Spielstand ab. Nach `roomEntered` mit `snap`, dann steht alles sofort am
   * richtigen Platz. Nach `flagChanged` und `inventoryChanged` ohne, dann läuft es an. Mehrfach aufrufen schadet nicht.
   * `arrive` (Szene übersprungen): wie `snap`, nur laufen Clips mit `loop` weiter, wo sie gerade sind.
   */
  sync(state: WorldState, options?: { snap?: boolean; arrive?: boolean }): void;
  /** Lässt `dtSec` Sekunden vergehen und rechnet `nodes` neu. */
  update(dtSec: number): void;
  readonly time: number;
  /** Abweichung von der Ruhelage je bewegtem Knoten */
  readonly offsets: ReadonlyMap<string, Readonly<NodeOffset>>;
  /** Sichtbarkeit 0 bis 1 je Knoten mit `show`. Fehlt ein Knoten, ist er sichtbar. */
  readonly shown: ReadonlyMap<string, number>;
  /** Leuchtstärke je Knoten mit `glow` */
  readonly glow: ReadonlyMap<string, number>;
  /** Anteil je Bildstimmung, die ein Drive nennt, in der Reihenfolge der Einträge */
  readonly moods: ReadonlyMap<string, number>;
  /** Stand je Verwandlung mit Drive: 0 alt, 1 ganz verwandelt, gleichmäßig in der Zeit */
  readonly changed: ReadonlyMap<string, number>;
  /** Stand jeder Flüssigkeit aus `liquids` */
  readonly liquids: ReadonlyMap<string, Readonly<LiquidLevel>>;
  /** Stand jedes Clips mit `clip`-Drive in Sekunden. Clips ohne bekannte Länge (Asset fehlt) stehen nicht darin. */
  readonly clips: readonly { readonly asset: string; readonly clip: string; readonly mode: ClipMode; readonly time: number }[];
  /** Welche `walkers` loslaufen sollen, je Eintrag mit `walk`-Drive */
  readonly walks: ReadonlyMap<string, WalkState>;
  /** Ist Licht, Effekt oder Klang gerade an? Was kein Drive nennt, ist immer an. */
  isOn(channel: Channel, key: string): boolean;
  /**
   * Stärke einer Lampe, 1 = voll. Rampe, Puls und Flackern hat sie vom Leuchten desselben Teils, dann gehen Lampe und
   * Glühfaden zusammen an. Leuchtet dort nichts, blendet sie in 0,3 s. Was kein Drive nennt, steht auf 1. `steady`: ohne Puls
   * und Flackern, für alles, was nur wissen will, ob jemand geschaltet hat (features/light/mirrors.ts).
   */
  lightLevel(name: string, steady?: boolean): number;
  /** Blendet gerade eine Lampe oder ein Leuchten auf oder ab? Flackern und Puls zählen nicht. Danach richtet sich, wie lange die Kantenglättung am alten Bild festhält. */
  readonly fading: boolean;
  /** Stand einer Phase, z. B. für Dampf und Klang, die mit der Drehzahl wachsen */
  phase(name: string): PhaseState;
  /** Eine Szene führt eine Phase, `lead` wird je Bild einmal gefragt. Ohne `lead` läuft sie von ihrem Stand aus frei weiter. `keys`: Kurven, die nur dann gelten */
  steer(phase: string, lead?: () => PhaseLead, keys?: LedKeys): void; /** Emitter, die eine Szene gerade dünner oder stärker zeigt, 1 ist wie im Raum */ readonly thin: Map<string, number>;
  turns: (motion: string) => number;
};

/** Länge eines Clips in Sekunden, die Bühne kennt sie aus der GLB */
export type ClipSeconds = (asset: string, clip: string) => number | undefined;

type Entry = { drive: Drive; key: string; on: boolean; /** Mit `forMs`: dann geht es von selbst zurück */ until?: number | undefined };
const CHANNEL = { emit: "emitters", light: "lights", sound: "sounds" } as const;
/** Blende einer Lampe, in deren Teil nichts leuchtet */
const LAMP_MS = 300;
const pulseMs = (d: Drive) => (d.do === "mood" || d.do === "liquid" ? d.forMs : undefined);

export function createRoomDrives(room: Room3D, def: Room, onHit: (hit: PhaseHit) => void = () => {}, clipSeconds: ClipSeconds = () => undefined, calm?: () => boolean, read?: ReadGauge): RoomDrives {
  const motions = createMotions(room, calm);
  const entries: Entry[] = allDrives(room).map(({ drive, key }) => ({ drive, key, on: false }));
  /** Leuchten desselben Teils oder Signals, davon hat eine Lampe Rampe und Flackern */
  const glowOf = ({ key }: Entry) => entries.find((e): e is Entry & { drive: GlowDrive } => e.key === key && e.drive.do === "glow")?.drive;
  /** Rampe je Eintrag für alles, was kommt und geht: ein Schwungrad, von dem nur der Pegel zählt */
  const ramps = new Map<Entry, Flywheel>();
  for (const e of entries) {
    if (e.drive.do === "show") ramps.set(e, createFlywheel(0, (e.drive.fadeMs ?? 0) / 1000, (e.drive.fadeMs ?? 0) / 1000));
    if (e.drive.do === "glow") ramps.set(e, createFlywheel(0, e.drive.ms / 1000, (e.drive.offMs ?? e.drive.ms) / 1000));
    if (e.drive.do === "mood" || e.drive.do === "liquid") ramps.set(e, moodRamp(e.drive, e.drive.do === "mood" ? calm : undefined));
    const change = e.drive.do === "change" ? room.changes[e.drive.change] : undefined;
    if (change) ramps.set(e, createFlywheel(0, change.sec, change.backSec ?? change.sec));
    if (e.drive.do === "light") { const { ms, offMs = ms } = e.drive.ms === undefined ? glowOf(e) ?? { ms: LAMP_MS } : { ms: e.drive.ms, offMs: e.drive.offMs }; ramps.set(e, createFlywheel(0, ms / 1000, offMs / 1000)); }
  }
  const blends = [...ramps].filter(([{ drive }]) => drive.do === "light" || drive.do === "glow").map(([, ramp]) => ramp);
  const clips = clipClocks(entries, clipSeconds);
  const switchMotions = motionSwitches(room, entries, motions), follow = followGauges(room.motions, read, motions.setGauge);
  const channels = new Map<string, Entry[]>();
  for (const e of entries) {
    const { drive } = e;
    const key = drive.do === "emit" ? drive.emitter : drive.do === "light" ? drive.light : drive.do === "sound" ? drive.sound : undefined;
    if (key === undefined) continue;
    const full = `${CHANNEL[drive.do as keyof typeof CHANNEL]}.${key}`;
    channels.set(full, [...(channels.get(full) ?? []), e]);
  }
  const isOn: RoomDrives["isOn"] = (channel, key) => channels.get(`${channel}.${key}`)?.some((e) => e.on) ?? true;
  const lightLevel: RoomDrives["lightLevel"] = (name, steady = false) => {
    const own = steady ? undefined : room.lights[name]?.flicker, unsteady = (e: Entry) => { if (steady) return 1; const glow = glowOf(e); return glow ? swing(glow, time, seedOf(e.key)) : own ? flickerAt(own, time, seedOf(name)) : 1; };
    const list = channels.get(`lights.${name}`);
    return list ? Math.max(...list.map((e) => smooth(ramps.get(e)!.level(time)) * unsteady(e))) : own ? flickerAt(own, time, seedOf(name)) : 1;
  };
  const marks = hitMarks(room);

  let time = 0;
  const offsets = new Map<string, NodeOffset>();
  const shown = new Map<string, number>();
  const glow = new Map<string, number>(), moods = new Map<string, number>(), changed = new Map<string, number>(), liquids = new Map<string, LiquidLevel>();
  const raise = (map: Map<string, number>, node: string, v: number) => map.set(node, Math.max(map.get(node) ?? 0, v));

  function evaluate() {
    motions.apply(time, offsets);
    shown.clear();
    glow.clear();
    moods.clear();
    changed.clear();
    for (const [name, { fill = 1 }] of Object.entries(room.liquids)) liquids.set(name, { fill, mix: 0, stir: 0 });
    for (const [{ drive, key }, ramp] of ramps) {
      const level = smooth(ramp.level(time));
      if (drive.do === "show") raise(shown, drive.node, level);
      else if (drive.do === "glow") raise(glow, drive.node, glowLevel(drive, level, time, seedOf(key)));
      else if (drive.do === "mood") raise(moods, drive.mood, level * (drive.share ?? 1));
      else if (drive.do === "change") raise(changed, drive.change, ramp.level(time));
      else if (drive.do === "liquid") pour(liquids.get(drive.liquid), drive, level);
    }
  }

  return {
    offsets, shown, glow, moods, changed, liquids, isOn, lightLevel, clips,
    get time() { return time; }, get walks() { return walksOf(entries); }, get fading() { return blends.some((ramp) => { const level = ramp.level(time); return level > 0 && level < 1; }); },
    phase: (name) => motions.phase(name, time),
    turns: (motion) => motions.turns(motion, time), steer: (phase, lead, keys) => motions.steer(phase, time, lead, keys), thin: new Map(),
    sync(state, how = {}) {
      const parts = visibleParts(def, state), snap = Boolean(how.snap || how.arrive);
      const on = (key: string) => {
        const [section, name] = [key.slice(0, key.indexOf(".")), key.slice(key.indexOf(".") + 1)];
        return section === "parts" ? (parts.get(name) ?? false) : evalCondition(room.signals[name]!.when, state);
      };
      for (const e of entries) {
        const before = e.on, ramp = ramps.get(e), forMs = pulseMs(e.drive);
        e.on = on(e.key);
        if (forMs === undefined) { ramp?.set(e.on, time, snap); continue; }
        // `sync` kommt bei jedem Flag. Der Ablauf beginnt nur beim Wechsel von aus nach an, sonst liefe er immer wieder von vorn.
        if (snap || !e.on) { ramp!.set(false, time, snap); e.until = undefined; }
        else if (!before) { ramp!.set(true, time); e.until = time + forMs / 1000; }
      }
      for (const c of clips) c.sync(how);
      switchMotions(parts, time, snap); follow(time, state, snap);
      evaluate();
    },
    update(dtSec) {
      const before = new Map(marks.map((m) => [m.phase, motions.phase(m.phase, time)]));
      time += dtSec; motions.refresh();
      for (const [e, ramp] of ramps) if (e.until !== undefined && time >= e.until) { ramp.set(false, e.until); e.until = undefined; }
      for (const c of clips) c.clock.update(dtSec);
      follow(time);
      evaluate();
      for (const m of marks) {
        // Gezählt wird, ob seit dem letzten Bild eine ganze Zahl + at überschritten ist: nie doppelt, nie ausgelassen.
        const was = before.get(m.phase)!, now = motions.phase(m.phase, time);
        if (now.epoch === was.epoch && Math.floor(now.turns - m.at) > Math.floor(was.turns - m.at) && isOn(m.channel, m.name)) onHit({ phase: m.phase, key: `${m.channel}.${m.name}` });
      }
    },
  };
}

/** Ein Abspielkopf je Clip, an, solange einer seiner Drives an ist */
function clipClocks(entries: Entry[], seconds: ClipSeconds) {
  const groups = Map.groupBy(entries.filter((e): e is Entry & { drive: ClipDrive } => e.drive.do === "clip"), ({ drive }) => `${drive.asset}/${drive.clip}`);
  return [...groups.values()].flatMap((list) => {
    const { asset, clip, mode } = list[0]!.drive, duration = seconds(asset, clip);
    if (!duration) return [];
    const clock: ClipClock = createClipClock(mode, duration);
    const sync = ({ snap = false, arrive = false }) => clock.set(list.some((e) => e.on), snap || (arrive && mode !== "loop"));
    return [{ asset, clip, mode, clock, sync, get time() { return clock.time; } }];
  });
}

/** Welche Drives welches Schwungrad und welche Feder schalten (README, „phase“ und „Ohne Drive immer an“). */
function motionSwitches(room: Room3D, entries: Entry[], motions: MotionSystem) {
  const byRoot = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.drive.do !== "motion" && e.drive.do !== "pose") continue;
    const root = motions.root(e.drive.motion);
    byRoot.set(root, [...(byRoot.get(root) ?? []), e]);
  }
  const byPhase = new Map<string, Entry[]>();
  for (const [name, m] of Object.entries(room.motions)) {
    if ((m.type === "spin" || m.type === "cycle") && m.phase !== undefined) byPhase.set(m.phase, [...(byPhase.get(m.phase) ?? []), ...(byRoot.get(name) ?? [])]);
  }
  const anyOn = (list: Entry[] | undefined, fallback: boolean) => (list?.length ? list.some((e) => e.on) : fallback);
  return (parts: ReadonlyMap<string, boolean>, t: number, snap: boolean) => {
    for (const [name, p] of Object.entries(room.phases)) motions.setPhase(name, p.part === undefined ? anyOn(byPhase.get(name), true) : (parts.get(p.part) ?? false), t, snap);
    // Eine Haltung ohne Drive bleibt bei A, alles andere läuft ohne Drive dauernd.
    for (const [name, m] of Object.entries(room.motions)) motions.setMotion(name, anyOn(byRoot.get(name), m.type !== "pose"), t, snap);
  };
}

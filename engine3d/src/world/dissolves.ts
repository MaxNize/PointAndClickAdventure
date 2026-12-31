// Löst Modelle und Figuren eines Raums auf ein Flag hin auf (`dissolves` in world3d/<raum>/effekte.json, FA-E-91): wertet die Signale aus, rechnet je
// Eintrag einen Stand weiter und hält das Modell im Bild, bis nichts mehr davon da ist. Ein Lauf je Eintrag, nicht je Antrieb: So geht es
// in Stufen (`share`) ohne Halt und Sprung weiter. Was die Netze brauchen, richten dissolveModel.ts und dissolveActor.ts ein. Verhalten: docs/vertrag/aufloesung.md.
import { MathUtils, type Object3D } from "three";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import type { DissolveRun } from "../materials/dissolveState.ts";
import { wearDissolve, type DissolvePlace, type Worn } from "./dissolveModel.ts";
import type { DissolvePart } from "./dissolveParts.ts";
import type { DissolveDef, DissolveStuff } from "./dissolveSchema.ts";
import { allDrives } from "./roomChecks.ts";
import type { Room3D } from "./schema.ts";

/** „Bewegung verringern“: So lange blendet das Ganze aus (s) */
export const CALM_SEC = 1;

/** Stand, wie ihn eine Figur zeigt */
export type Shown = Pick<DissolveRun, "level" | "settled" | "fade">;
/** Eintrag einer Figur. `wear`: bekommt nach jedem Bild den Stand, das Ergebnis meldet sie wieder ab. */
export type ActorDissolve = { readonly def: DissolveDef; /** Fehlt, wenn es den Stoff nicht gibt */ readonly look: DissolveStuff | undefined; wear(show: (now: Shown) => void, body?: DustBody): () => void };
/** Ein Körper, der zu Staub wird. `root` sagt, ob er zu sehen ist, `run` den Weg der Front. Die Spielfigur hat mehrere, einer davon ist zu sehen. */
export type DustBody = { readonly root: Object3D; readonly run: DissolveRun; readonly parts: readonly DissolvePart[]; /** Ecken, die mit dem Beginn weg sind (dissolveHand.ts). Sie geben keinen Staub. */ readonly lost?: ((mesh: DissolvePart["mesh"], vertex: number) => boolean) | undefined };
/** `leaps` zählt weiter, wenn der Stand springt (Laden, Überspringen, zurück auf heil, „Bewegung verringern“): Dann ist kein Staub in der Luft. */
export type DustSource = { readonly name: string; readonly def: DissolveDef; readonly look: DissolveStuff; readonly now: { readonly level: number; readonly leaps: number }; readonly bodies: ReadonlySet<DustBody> };

export type Dissolves = {
  /** Wertet `when` der Signale aus. `snap` bleibt gemerkt: Am nächsten `apply` steht alles am Ziel, auch wenn der Raum bis dahin unsichtbar war. */
  sync(state: WorldState, how?: { snap?: boolean }): void;
  /** Nach den Bewegungen: Stand weiterrechnen, Modelle halten oder ausblenden */
  apply(dtSec: number): void;
  /** Stand eines Eintrags: 0 heil, 1 weg */
  levelOf(name: string): number;
  /** Hält einen Stand fest, `undefined` gibt ihn wieder frei. Für Bilder und Tests. */
  force(name: string, level: number | undefined): void;
  /** Figuren mit Eintrag, `player` ist die Spielfigur. Ihre Netze richtet actors.ts ein, sie stehen nicht im Raum. */
  readonly figures: ReadonlyMap<string, ActorDissolve>;
  /** Zeigt das Bild diese Figur noch, obwohl der Kern sie mit diesem Spielstand schon weggenommen hat? Wertet `when` selbst aus, denn `sync` läuft später. */
  holds(actor: string, state: WorldState): boolean;
  /** Eine Figur ist ganz weg */
  onGone(listener: (actor: string) => void): () => void;
  /** Woraus Staub wird, für features/effects/roomDust.ts. Leer ohne Einträge. */
  readonly dust: readonly DustSource[];
  /** Läuft gerade einer? */
  readonly running: boolean;
  dispose(): void;
};

/** Stand ohne Netze. `goal`: größter `share` aller geltenden Signale */
type Pace = Shown & { goal: number; leaps: number };
const START = { goal: 0, leaps: 0 }, NEW = { ...START, level: 0, fade: 1, settled: 0 };
const heal = (p: Pace): void => { p.level = 0; p.fade = 1; p.settled = 0; p.leaps++; };

/** Sofort am Ziel. Wer dort ganz weg ist, hat keinen Staub mehr. */
function land(p: Pace): void {
  if (p.level < 1) p.settled = p.goal < 1 ? 0 : Infinity;
  p.level = p.goal; p.fade = 1;
}
/** Ohne Front: Das Ganze blendet aus. */
function vanish(p: Pace, dtSec: number): void {
  p.fade = Math.max(0, p.fade - dtSec / CALM_SEC);
  if (!p.fade) { p.level = 1; p.fade = 1; }
}
type Motion = { /** Dauer des ganzen Wegs (s) */ sec: number; snap: boolean; calm: boolean };
/** Ein Bild weiter in Richtung Ziel */
function step(p: Pace, dtSec: number, { sec, calm }: Motion): void {
  // Wer schon ausblendet, blendet zu Ende, auch wenn jemand die Einstellung zurücknimmt.
  if (p.goal >= 1 && (calm || p.fade < 1)) vanish(p, dtSec);
  else p.level = calm ? p.goal : Math.min(p.goal, p.level + dtSec / sec);
}
/** Rechnet einen Stand weiter. Zurück geht es nur im Sprung. */
function pace(p: Pace, dtSec: number, how: Motion): void {
  if (how.snap || how.calm) p.leaps++;
  if (p.goal < p.level || (p.fade < 1 && p.goal < 1)) { heal(p); p.level = p.goal; }
  else if (how.snap) land(p);
  else if (p.level >= 1) p.settled += dtSec;
  else step(p, dtSec, how);
}

type Entry = { def: DissolveDef; pace: Pace; target: Object3D | undefined; worn: Worn | undefined; held: number | undefined; /** Schaltet ein `show` das Ziel selbst? */ shown: boolean; /** Knoten mit `show` am Ziel, darüber und darunter, und ob sie im Bild davor zu sehen waren */ seen: Map<Object3D, boolean>; hid: boolean };
type Rest = DissolvePlace & { /** „Bewegung verringern“ */ calm?: () => boolean; asset(id: string): Object3D | undefined };

const related = (a: Object3D, b: Object3D): boolean => { for (let o: Object3D | null = a; o; o = o.parent) if (o === b) return true; return false; };

/** Zwischen diesen Ständen wächst aus dem Boden, was von einer Figur zurückbleibt */
const GROWS = [0.3, 0.9] as const;
type Heap = { root: Object3D; tall: number; /** Schaltet ein `show` es selbst? */ shown: boolean };
type Figure = ActorDissolve & { actor: string; pace: Pace; held: number | undefined; heap: Heap | undefined; shows: Set<(now: Shown) => void>; bodies: Set<DustBody>; /** Stand im Bild davor */ last: number };

function figuresOf(room: Room3D, looks: ReadonlyMap<string, DissolveStuff>, place: Rest): Map<string, Figure> {
  const switched = new Set(allDrives(room).flatMap(({ drive }) => (drive.do === "show" ? place.node(drive.node) ?? [] : [])));
  return new Map(Object.entries(room.dissolves).flatMap(([name, def]): [string, Figure][] => {
    if (def.actor === undefined) return [];
    const root = def.leaves === undefined ? undefined : place.asset(def.leaves), shows: Figure["shows"] = new Set(), bodies = new Set<DustBody>();
    const heap = root && { root, tall: root.scale.y, shown: switched.has(root) };
    return [[name, { actor: def.actor, def, look: looks.get(def.to), pace: { ...NEW }, held: undefined, heap, shows, bodies, last: 0, wear(show, body) { shows.add(show); if (body) bodies.add(body); return () => { shows.delete(show); if (body) bodies.delete(body); }; } }]];
  }));
}
/** Solange nichts davon da ist, fehlt es ganz, auch ohne `show`. Ohne Front wächst es, während die Figur ausblendet. */
function grow({ root, tall, shown }: Heap, { level, fade }: Shown): void {
  const share = level >= 1 ? 1 : Math.max(1 - fade, MathUtils.smoothstep(level, ...GROWS));
  if (share <= 0) root.visible = false; else if (!shown) root.visible = true;
  root.scale.y = tall * Math.max(share, 1e-3);
}
function showFigure({ heap, pace, shows }: Figure): void { if (heap) grow(heap, pace); for (const show of shows) show(pace); }
/** Ist sie seit dem Bild davor ganz weg? */
function ends(f: Figure): boolean { const done = f.pace.level >= 1 && f.last < 1; f.last = f.pace.level; return done; }

/** Einträge für Modelle und Teile davon */
function entriesOf(room: Room3D, looks: ReadonlyMap<string, DissolveStuff>, place: Rest): Map<string, Entry> {
  const shows = allDrives(room).flatMap(({ drive }) => (drive.do === "show" ? place.node(drive.node) ?? [] : []));
  return new Map(Object.entries(room.dissolves).flatMap(([name, def]): [string, Entry][] => {
    if (def.actor !== undefined) return [];
    const target = def.asset !== undefined ? place.asset(def.asset) : place.node(def.node!), look = looks.get(def.to);
    // Fehlt Stoff oder Ausgangspunkt, meldet es `npm run check`. Das Ziel verschwindet dann am Ende ohne Effekt, die Geschichte bleibt nie stehen.
    const worn = target && look && wearDissolve(target, def, look, place), pace: Pace = worn ? Object.assign(worn.run, START) : { ...NEW };
    if (!worn) console.warn(`dissolve.${!target ? "target-missing" : !look ? "look-unknown" : "origin-missing"}: „${name}“ in „${room.id}“ verschwindet ohne Effekt`);
    const near = target ? shows.filter((o) => related(o, target) || related(target, o)) : [];
    return [[name, { def, pace, target, worn, held: undefined, shown: near.includes(target!), seen: new Map(near.map((o) => [o, false])), hid: false }]];
  }));
}

/** Dasselbe Flag darf das Modell über `show` abschalten: Es bleibt, bis die Front durch ist. Wer vorher nicht zu sehen war, taucht nicht auf. */
function view(e: Entry, level: number): void {
  const { target, seen } = e, gone = level >= 1;
  if (!target) return;
  const holds = !gone && (e.held !== undefined || e.pace.goal >= 1);
  for (const [o, was] of seen) { if (holds && was) o.visible = true; seen.set(o, o.visible); }
  if (gone) target.visible = false;
  else if (e.hid && !e.shown) target.visible = true;
  e.hid = gone;
}

function dustOf(models: ReadonlyMap<string, Entry>, actors: ReadonlyMap<string, Figure>, looks: ReadonlyMap<string, DissolveStuff>): DustSource[] {
  const still = [...models].map(([name, { def, pace, target, worn }]) => ({ name, def, now: pace, bodies: new Set(target && worn ? [{ root: target, run: worn.run, parts: worn.parts }] : []) }));
  return [...still, ...[...actors].map(([name, { def, pace, bodies }]) => ({ name, def, now: pace, bodies }))].flatMap((s) => { const look = looks.get(s.def.to); return look ? [{ ...s, look }] : []; });
}

export function createDissolves(room: Room3D, looks: ReadonlyMap<string, DissolveStuff>, place: Rest): Dissolves {
  const models = entriesOf(room, looks, place), actors = figuresOf(room, looks, place), entries = new Map<string, Entry | Figure>([...models, ...actors]);
  const figures = new Map([...actors.values()].map((f) => [f.actor, f])), gone = new Set<(actor: string) => void>();
  const signals = Object.values(room.signals).flatMap(({ when, drives }) => drives.flatMap((d) => (d.do === "dissolve" ? [{ when, name: d.dissolve, share: d.share ?? 1 }] : [])));
  let snap = false;
  const advance = (e: Entry | Figure, dtSec: number, calm: boolean) => {
    if (e.held === undefined) pace(e.pace, dtSec, { sec: e.def.sec, snap, calm });
    else { heal(e.pace); e.pace.level = e.held; }
  };
  return {
    figures, dust: dustOf(models, actors, looks),
    holds(actor, state) {
      const f = figures.get(actor);
      return f !== undefined && !snap && f.pace.level < 1 && signals.some(({ when, name, share }) => share === 1 && actors.get(name) === f && evalCondition(when, state));
    },
    onGone(listener) { gone.add(listener); return () => void gone.delete(listener); },
    sync(state, how = {}) {
      snap ||= how.snap ?? false;
      for (const { pace } of entries.values()) pace.goal = 0;
      for (const { when, name, share } of signals) { const e = entries.get(name); if (e && share > e.pace.goal && evalCondition(when, state)) e.pace.goal = share; }
    },
    apply(dtSec) {
      const calm = place.calm?.() ?? false;
      for (const e of models.values()) { advance(e, dtSec, calm); e.worn?.show(); view(e, e.pace.level); }
      for (const f of actors.values()) { advance(f, dtSec, calm); showFigure(f); }
      snap = false;
      for (const f of actors.values()) if (ends(f)) for (const listener of gone) listener(f.actor);
    },
    levelOf: (name) => entries.get(name)?.pace.level ?? 0,
    force(name, level) {
      const e = entries.get(name);
      if (!e) throw new Error(`Keine Auflösung „${name}“ in diesem Raum. Es gibt: ${[...entries.keys()].join(", ") || "keine"}`);
      e.held = level;
    },
    get running() { return [...entries.values()].some(({ pace: p, held }) => held === undefined && p.level !== p.goal); },
    dispose() { for (const { worn } of models.values()) worn?.undo(); },
  };
}

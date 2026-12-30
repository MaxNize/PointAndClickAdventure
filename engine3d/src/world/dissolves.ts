// Löst Modelle eines Raums auf ein Flag hin auf (`dissolves` in world3d/<raum>/effekte.json, FA-E-91): wertet die Signale aus, rechnet je
// Eintrag einen Stand weiter und hält das Modell im Bild, bis nichts mehr davon da ist. Ein Lauf je Eintrag, nicht je Antrieb: So geht es
// in Stufen (`share`) ohne Halt und Sprung weiter. Was die Netze brauchen, richtet dissolveModel.ts ein. Verhalten: docs/vertrag/aufloesung.md.
import type { Object3D } from "three";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import type { DissolveRun } from "../materials/dissolveState.ts";
import { wearDissolve, type DissolvePlace, type Worn } from "./dissolveModel.ts";
import type { DissolveDef, DissolveStuff } from "./dissolveSchema.ts";
import { allDrives } from "./roomChecks.ts";
import type { Room3D } from "./schema.ts";

/** „Bewegung verringern“: So lange blendet das Ganze aus (s) */
export const CALM_SEC = 1;

export type Dissolves = {
  /** Wertet `when` der Signale aus. `snap` bleibt gemerkt: Am nächsten `apply` steht alles am Ziel, auch wenn der Raum bis dahin unsichtbar war. */
  sync(state: WorldState, how?: { snap?: boolean }): void;
  /** Nach den Bewegungen: Stand weiterrechnen, Modelle halten oder ausblenden */
  apply(dtSec: number): void;
  /** Stand eines Eintrags: 0 heil, 1 weg */
  levelOf(name: string): number;
  /** Hält einen Stand fest, `undefined` gibt ihn wieder frei. Für Bilder und Tests. */
  force(name: string, level: number | undefined): void;
  /** Läuft gerade einer? */
  readonly running: boolean;
  dispose(): void;
};

/** Stand ohne Netze. `goal`: größter `share` aller geltenden Signale */
type Pace = Pick<DissolveRun, "level" | "settled" | "fade"> & { goal: number };
const heal = (p: Pace): void => { p.level = 0; p.fade = 1; p.settled = 0; };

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
  if (p.goal < p.level || (p.fade < 1 && p.goal < 1)) { heal(p); p.level = p.goal; }
  else if (how.snap) land(p);
  else if (p.level >= 1) p.settled += dtSec;
  else step(p, dtSec, how);
}

type Entry = { def: DissolveDef; pace: Pace; target: Object3D | undefined; worn: Worn | undefined; held: number | undefined; /** Schaltet ein `show` das Ziel selbst? */ shown: boolean; /** Knoten mit `show` am Ziel, darüber und darunter, und ob sie im Bild davor zu sehen waren */ seen: Map<Object3D, boolean>; hid: boolean };
type Rest = DissolvePlace & { /** „Bewegung verringern“ */ calm?: () => boolean; asset(id: string): Object3D | undefined };

const related = (a: Object3D, b: Object3D): boolean => { for (let o: Object3D | null = a; o; o = o.parent) if (o === b) return true; return false; };

/** Einträge für Figuren übergeht das hier, sie gehören nicht zum Raum. */
function entriesOf(room: Room3D, looks: ReadonlyMap<string, DissolveStuff>, place: Rest): Map<string, Entry> {
  const shows = allDrives(room).flatMap(({ drive }) => (drive.do === "show" ? place.node(drive.node) ?? [] : []));
  return new Map(Object.entries(room.dissolves).flatMap(([name, def]): [string, Entry][] => {
    if (def.actor !== undefined) return [];
    const target = def.asset !== undefined ? place.asset(def.asset) : place.node(def.node!), look = looks.get(def.to);
    // Fehlt Stoff oder Ausgangspunkt, meldet es `npm run check`. Das Ziel verschwindet dann am Ende ohne Effekt, die Geschichte bleibt nie stehen.
    const worn = target && look && wearDissolve(target, def, look, place), pace: Pace = worn ? Object.assign(worn.run, { goal: 0 }) : { goal: 0, level: 0, fade: 1, settled: 0 };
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

export function createDissolves(room: Room3D, looks: ReadonlyMap<string, DissolveStuff>, place: Rest): Dissolves {
  const entries = entriesOf(room, looks, place);
  const signals = Object.values(room.signals).flatMap(({ when, drives }) => drives.flatMap((d) => (d.do === "dissolve" ? [{ when, name: d.dissolve, share: d.share ?? 1 }] : [])));
  let snap = false;
  return {
    sync(state, how = {}) {
      snap ||= how.snap ?? false;
      for (const { pace } of entries.values()) pace.goal = 0;
      for (const { when, name, share } of signals) { const e = entries.get(name); if (e && share > e.pace.goal && evalCondition(when, state)) e.pace.goal = share; }
    },
    apply(dtSec) {
      const calm = place.calm?.() ?? false;
      for (const e of entries.values()) {
        if (e.held === undefined) pace(e.pace, dtSec, { sec: e.def.sec, snap, calm });
        else { heal(e.pace); e.pace.level = e.held; }
        e.worn?.show();
        view(e, e.pace.level);
      }
      snap = false;
    },
    levelOf: (name) => entries.get(name)?.pace.level ?? 0,
    force(name, level) {
      const e = entries.get(name);
      if (!e) throw new Error(`Keine Auflösung „${name}“ in diesem Raum. Es gibt: ${[...entries.keys()].join(", ") || "keine"}`);
      e.held = level;
    },
    get running() { return [...entries.values()].some(({ pace: p, held }) => held === undefined && p.level !== p.goal); },
    dispose() { for (const { worn } of entries.values()) worn?.undo(); },
  };
}

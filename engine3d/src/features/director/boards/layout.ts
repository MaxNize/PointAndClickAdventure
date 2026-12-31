// Was auf der Unterlage liegt (FA-E-62): die Lage aus dem Kern und dazu, wo lose Stücke liegen. Ohne Browser und ohne Szene. Meter um die
// Mitte der Unterlage, x nach rechts, z zum Betrachter. Alles rastet gleich ein, auch das Falsche: Das Brett verrät nichts.
import { pieceAt, type Laid } from "@engine/core/board/rules.ts";
import type { Board } from "@engine/core/schema/index.ts";
import { turnsIn } from "@engine/core/state/boards.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import { areaOf, beside as besideStrip, freeSpot, halfOf } from "./strips.ts";

export type Spot = readonly [x: number, z: number];
export type Slot = { id: string; /** Mitte */ z: number; long: number };
/** Der Stand im Kern: lesen und die zwei Befehle, die ihn ändern. In `laid` stehen nur Stücke, die zur Wahl stehen (`shownBoard`). */
export type Core = { /** Dasselbe Objekt heißt: nichts hat sich geändert */ laid(): Laid; place(piece: string, place: string | null): void; turn(piece: string, by: 1 | -1): void };

/** So nah an der Mitte gilt ein Stück als auf einen Platz gelegt. Lose liegt es mindestens `CLEAR` daneben. */
const REACH = 0.05, CLEAR = 0.09, /** Abstand loser Stücke */ APART = 0.056, /** So weit zur Seite führen die Pfeile */ ASIDE = 0.14;
/** Greifen darf man auch knapp daneben (m), rund 60 Bildpunkte in der Spielvorgabe. An Streifen weniger, sie liegen dicht. */
const NEAR = 0.016, EDGE = 0.006;
/** So weit bleiben lose Stücke vom Rand der Unterlage weg */
const RIM: Spot = [0.04, 0.035];
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));

export function createLayout(def: Board, look: Pick<BoardLook, "pieces" | "column" | "mat">, core: Core) {
  const { places } = def, turns = turnsIn(def), all = Object.keys(def.pieces), { foot: bottom, empty } = look.column, [wide, deep] = look.mat.size, half: Spot = [wide / 2 - RIM[0], deep / 2 - RIM[1]];
  /** Hat ein Stück eine Breite, zählen am ganzen Brett Rechtecke statt Kreise (strips.ts). */
  const strips = all.some((id) => look.pieces[id]!.wide !== undefined), sizeOf = (id: string) => halfOf(look.pieces[id]!, turns), reach = strips ? look.column.wide / 2 : REACH;
  const free = new Map<string, Spot>(all.map((id) => [id, look.pieces[id]!.at]));
  const placeOf = (id: string) => core.laid()[id]?.place, others = (id: string) => Object.keys(core.laid()).filter((o) => o !== id && placeOf(o) === undefined);
  /** Plätze von oben nach unten. Sie stapeln sich von unten, ein längeres Stück braucht mehr. */
  let stacked: { laid: Laid; slots: readonly Slot[] } | undefined;
  const slots = (): readonly Slot[] => {
    const laid = core.laid();
    if (stacked?.laid === laid) return stacked.slots;
    let foot = bottom;
    const now = places.toReversed().map(({ id }) => { const on = pieceAt(laid, id), long = on === undefined ? empty : look.pieces[on]!.long, z = foot - long / 2; foot -= long; return { id, z, long }; }).toReversed();
    stacked = { laid, slots: now };
    return now;
  };
  /** Platz unter einem Punkt, sonst liegt das Stück lose */
  const slotAt = ([x, z]: Spot): string | undefined => {
    if (Math.abs(x) > reach) return undefined;
    const near = slots().map((s) => ({ id: s.id, off: Math.abs(z - s.z) - s.long / 2 })).sort((a, b) => a.off - b.off)[0]!;
    return near.off < empty ? near.id : undefined;
  };
  /** Lose Stücke liegen nebeneinander, nie auf den Plätzen und nie übereinander. */
  const settle = (id: string, [x, z]: Spot): Spot => {
    const beside = (v: number, side: number) => clamp(Math.abs(v) < CLEAR ? 0.1 * (Math.sign(side) || 1) : v, half[0]);
    let at: Spot = [beside(x, x), clamp(z, half[1])];
    for (let i = 0; i < 12; i++) {
      const hit = others(id).map((o) => free.get(o)!).find((o) => Math.hypot(o[0] - at[0], o[1] - at[1]) < APART);
      if (!hit) break;
      const [dx, dz] = [at[0] - hit[0] || 0.001, at[1] - hit[1] || 0.001], k = 0.06 / Math.hypot(dx, dz);
      at = [beside(hit[0] + dx * k, hit[0]), clamp(hit[1] + dz * k + 0.004 * i, half[1])];
    }
    return at;
  };
  /** Streifen, von denen feststeht, dass sie lose liegen. Nur sie sind im Weg. */
  const loose = new Set<string>();
  const layDown = (id: string, at: Spot) => { free.set(id, strips ? freeSpot(at, sizeOf(id), others(id).filter((o) => loose.has(o)).map((o) => ({ at: free.get(o)!, half: sizeOf(o) })), look) : settle(id, at)); loose.add(id); };
  /** Nimmt der Kern Streifen von den Plätzen (`resetBoard`), kann an ihrem alten Ort inzwischen ein anderer liegen. */
  let tidied: Laid | undefined;
  const tidy = () => {
    const laid = core.laid();
    if (!strips || laid === tidied) return;
    tidied = laid;
    // Wer gerade nicht zur Wahl steht, hält seinen Ort nicht frei. Kommt er wieder, sucht er sich einen.
    for (const id of loose) if (!(id in laid)) loose.delete(id);
    for (const id of Object.keys(laid)) if (laid[id]!.place !== undefined) loose.delete(id); else if (!loose.has(id)) layDown(id, free.get(id)!);
  };
  const angleOf = (id: string) => (((core.laid()[id]?.turn ?? 0) + (look.pieces[id]!.turned ?? 0)) * 2 * Math.PI) / turns;
  const restOf = (id: string): Spot => { tidy(); const at = placeOf(id); return at === undefined ? free.get(id)! : [0, slots().find((s) => s.id === at)!.z]; };
  return {
    /** Stücke zur Wahl, in der Reihenfolge für `Tab` */ get ids() { return Object.keys(core.laid()); },
    /** Auch die, deren Bedingung gerade nicht gilt */ all, slots, slotAt, reach,
    /** So weit darf die Mitte eines losen Stücks von der Mitte der Unterlage weg */
    roomOf(id: string): Spot { if (!strips) return half; const { x, z } = areaOf(look, sizeOf(id)); return [x, z]; },
    /** So weit neben den Plätzen halten die Pfeile */
    asideOf: (id: string) => (strips ? areaOf(look, sizeOf(id)).from : ASIDE),
    /** Unter 0: Der Punkt trifft das Stück. Je kleiner, desto besser. */
    missOf(id: string, [x, z]: Spot): number {
      const [a, b] = restOf(id), { long, wide } = look.pieces[id]!;
      return wide === undefined ? Math.hypot(x - a, z - b) - long / 2 - NEAR : besideStrip([x, z], [a, b], angleOf(id), wide, long) - EDGE;
    },
    /** Dünn wie Papier: Gehalten muss es immer etwas über den anderen liegen. */
    thin: (id: string) => look.pieces[id]!.wide !== undefined,
    /** Wo ein Stück liegt, wenn niemand es hält */
    restOf,
    /** Drehung im Bild (Bogenmaß, im Uhrzeigersinn) */
    angleOf,
    /** Legt ab, wo `at` hinzeigt. Was dort lag, geht an den Ort, von dem das Stück kam. Nimmt der Platz es nicht (FA-E-74), kehrt es zurück. */
    drop(id: string, at: Spot) {
      tidy();
      const to = slotAt(at), other = to === undefined ? undefined : pieceAt(core.laid(), to), from = free.get(id)!;
      core.place(id, to ?? null);
      if (to === undefined) layDown(id, at);
      else if (other !== undefined && other !== id && placeOf(other) === undefined) layDown(other, from);
    },
    turn: (id: string, by: 1 | -1) => core.turn(id, by),
    /** Welches Stück auf dem `i`-ten Platz liegt */
    on: (i: number) => pieceAt(core.laid(), places[i]!.id),
    /** Nummer des Platzes, auf dem das Stück liegt, ab 1. 0: Es liegt lose. */
    numberOf: (id: string) => places.findIndex((p) => p.id === placeOf(id)) + 1,
  };
}
export type Layout = ReturnType<typeof createLayout>;

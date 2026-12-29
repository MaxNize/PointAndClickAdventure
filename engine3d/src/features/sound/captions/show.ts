// Ruhe im Bild: Ein Text blendet ein und aus, folgt seinem Ort an kurzer Leine und zittert nicht mit der Kamera. Liegt der neue Platz
// weit weg, etwa nach einem Schnitt, wandert er nicht quer durchs Bild, sondern geht aus und kommt dort wieder. Reine Rechnung.
import type { Block } from "../../../ui/project.ts";
import { boxOf, freeSpot, overlap, type Point, type Size } from "./layout.ts";

/** Ein Text, der in diesem Bild klingt. `at`: Mitte, an der er stehen will. */
export type Wanted = { id: string; at: Point; size: Size; opacity: number };
export type Shown = { id: string; at: Point; /** 0 bis zur Deckkraft seiner Lautstärke */ opacity: number };

/** Sekunden zum Ein- und Ausblenden und wie weich er folgt */
const IN = 0.35, OUT = 0.5, FOLLOW = 0.12;
/** So weit (Anteil der Bildhöhe) darf der Ort sich rühren, ohne dass der Text mitgeht: mehr als das Schwanken der Kamera */
const LEASH = 0.008;
/** Ab diesem Anteil der Bildbreite ist es ein Sprung */
const LEAP = 0.2;
/** Abstand zwischen zwei Texten, in Anteilen der Bildhöhe. Seitlich mehr: So weicht einer schon aus, bevor sie sich berühren. */
const WIDE = 0.05, HIGH = 0.008;

export function createShow() {
  type Entry = Wanted & { now: Point; share: number; away: boolean };
  const all = new Map<string, Entry>();
  const follow = (e: Entry, goal: Point, dt: number, height: number) => {
    const dx = goal.x - e.now.x, dy = goal.y - e.now.y, far = Math.hypot(dx, dy), slack = LEASH * height;
    if (far <= slack) return;
    const go = (1 - slack / far) * (1 - Math.exp(-dt / FOLLOW));
    e.now = { x: e.now.x + dx * go, y: e.now.y + dy * go };
  };
  /** Zuerst steht der ältere, der jüngere weicht aus. `soft` hält Abstand, `hard` verbietet jedes Überlappen, auch unterwegs. */
  const place = (e: Entry, soft: readonly Block[], hard: readonly Block[], edge: Block, dt: number) => {
    const height = edge.bottom - edge.top, goal = freeSpot(e.at, e.size, soft, edge, e.share > 0 ? e.now : undefined);
    if (e.share === 0) { e.now = goal; e.away = false; return; }
    if (Math.hypot(goal.x - e.now.x, goal.y - e.now.y) > LEAP * (edge.right - edge.left)) e.away = true;
    if (!e.away) follow(e, goal, dt, height);
    if (hard.some((b) => overlap(boxOf(e.now, e.size), b))) e.now = freeSpot(e.now, e.size, hard, edge);
  };
  return {
    /** Einmal je Bild. `blocks`: Knöpfe und Sprechblase, `edge`: Fläche für Texte */
    step(dt: number, wanted: readonly Wanted[], blocks: readonly Block[], edge: Block): Shown[] {
      const live = new Map(wanted.map((w) => [w.id, w])), height = edge.bottom - edge.top, soft = [...blocks], hard: Block[] = [];
      for (const w of wanted) all.set(w.id, { now: w.at, share: 0, away: false, ...all.get(w.id), ...w });
      for (const e of all.values()) {
        place(e, soft, hard, edge, dt);
        soft.push(boxOf(e.now, e.size, WIDE * height, HIGH * height));
        hard.push(boxOf(e.now, e.size));
        e.share = live.has(e.id) && !e.away ? Math.min(1, e.share + dt / IN) : Math.max(0, e.share - dt / OUT);
        if (e.share === 0 && !live.has(e.id)) all.delete(e.id);
      }
      // Weich an beiden Enden, sonst sähe man, wann die Blende beginnt.
      return [...all.values()].map(({ id, now, share, opacity }) => ({ id, at: now, opacity: opacity * share * share * (3 - 2 * share) }));
    },
  };
}

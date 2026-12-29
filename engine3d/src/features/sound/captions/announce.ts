// Dieselben Geräusche für den Screenreader: einmal, wenn eines neu ist, mit der Seite, von der es kommt. Schritte und Tropfen
// wiederholen sich, sie werden erst nach langer Stille wieder vorgelesen, oder wenn sie dauerhaft von woanders kommen.
import type { Placed } from "./project.ts";

/** Wie lange (s) ein Geräusch schweigen muss, bis es als neu gilt */
const REST = 20;
/** So lange (s) sammelt eine Ansage, damit zwei Geräusche zugleich ein Satz werden, und so lange steht sie da. */
const GATHER = 0.4, STAND = 5;
/** So lange (s) muss ein Geräusch von der neuen Seite kommen, und so lange ist nach seiner letzten Ansage Ruhe. Sonst plapperte sie bei jedem Hin und Her. */
const STAY = 1, PAUSE = 4;
const THIRD = 1 / 3;

/** „links“, „hinter dir rechts“ */
export function whereOf({ x, behind }: Placed): string {
  const side = x < THIRD ? "links" : x > 1 - THIRD ? "rechts" : "";
  return behind ? `hinter dir ${side}`.trim() : side || "vor dir";
}

/** `said`: Seite der letzten Ansage, `at` ihr Zeitpunkt. `side`: Seite jetzt, seit `from`. `seen`: zuletzt gehört */
type Source = { said: string; at: number; side: string; from: number; seen: number };

export function createAnnouncer() {
  const sources = new Map<string, Source>();
  let time = 0, news: string[] = [], since = 0, said = "";
  /** Ist dieses Geräusch neu, oder kommt es dauerhaft von einer anderen Seite? */
  function isNews(id: string, side: string): boolean {
    const s = sources.get(id);
    if (!s || time - s.seen > REST) { sources.set(id, { said: side, at: time, side, from: time, seen: time }); return true; }
    if (s.side !== side) { s.side = side; s.from = time; }
    s.seen = time;
    if (side === s.said || time - s.from < STAY || time - s.at < PAUSE) return false;
    s.said = side; s.at = time;
    return true;
  }
  return {
    /** Einmal je Bild. Gibt den Text zurück, der gerade in der Ansage steht. */
    step(dt: number, heard: readonly { id: string; text: string; where: Placed }[]): string {
      time += dt;
      for (const { id, text, where } of heard) {
        const side = whereOf(where);
        if (!isNews(id, side)) continue;
        if (!news.length) since = time;
        news.push(`${text}, ${side}`);
      }
      if (news.length && time - since >= GATHER) { said = `${news.join(". ")}.`; news = []; since = time; }
      else if (!news.length && time - since > STAND) said = "";
      return said;
    },
  };
}

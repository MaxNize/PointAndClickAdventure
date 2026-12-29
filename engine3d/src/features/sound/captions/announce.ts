// Dieselben Geräusche für den Screenreader: einmal, wenn eines neu ist, mit der Seite, von der es kommt. Schritte und Tropfen
// wiederholen sich, sie werden erst nach langer Stille wieder vorgelesen.
import type { Placed } from "./project.ts";

/** Wie lange (s) ein Geräusch schweigen muss, bis es als neu gilt */
const REST = 20;
/** So lange (s) sammelt eine Ansage, damit zwei Geräusche zugleich ein Satz werden, und so lange steht sie da. */
const GATHER = 0.4, STAND = 5;
const THIRD = 1 / 3;

/** „links“, „hinter dir rechts“ */
export function whereOf({ x, behind }: Placed): string {
  const side = x < THIRD ? "links" : x > 1 - THIRD ? "rechts" : "";
  return behind ? `hinter dir ${side}`.trim() : side || "vor dir";
}

export function createAnnouncer() {
  const last = new Map<string, number>();
  let time = 0, news: string[] = [], since = 0, said = "";
  return {
    /** Einmal je Bild. Gibt den Text zurück, der gerade in der Ansage steht. */
    step(dt: number, heard: readonly { id: string; text: string; where: Placed }[]): string {
      time += dt;
      for (const { id, text, where } of heard) {
        if (time - (last.get(id) ?? -Infinity) > REST) { if (!news.length) since = time; news.push(`${text}, ${whereOf(where)}`); }
        last.set(id, time);
      }
      if (news.length && time - since >= GATHER) { said = `${news.join(". ")}.`; news = []; since = time; }
      else if (!news.length && time - since > STAND) said = "";
      return said;
    },
  };
}

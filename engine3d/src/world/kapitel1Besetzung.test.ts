// Wer in Semester 1 wo steht, Woche für Woche. Eine Bedingung wie „nicht in Woche 6“ gilt in Woche 19 wieder: Dann steht jemand da, der
// längst weg ist. Hier fiele das auf. Gespielt werden beide ganzen Wege, verglichen wird jeder Zeitpunkt in allen Räumen.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel1!), WAYS = readWays(path.join(ROOT, "kapitel1/wege")).filter(({ name }) => name.startsWith("semester"));
/** Hier führt in Kapitel 1 kein Weg hin. */
const CLOSED = ["vorplatz"];

type Cast = Readonly<Record<string, string>>;
/** Vornamen je Raum. Räume, die ein Zeitpunkt nicht nennt, sind besetzt wie hier. */
const USUAL: Cast = {
  bibliothek: "fabula", festsaal: "iuvare patiens salus", korridor: "domus", lehrgang: "", lehrsaal: "", magazin: "",
  platz: "audacia cognitio fides honor regina", professorenzimmer: "", pruefungssaal: "", tore: "domus", zimmer: "regina",
};
const LESSON = "audacia fides", GROUP = "audacia fides honor";
const holds = (when: string, flags: readonly string[]) => when.split(" ").every((f) => (f.startsWith("!") ? !flags.includes(f.slice(1)) : flags.includes(f)));
/** Zeitpunkte in ihrer Folge. Verglichen wird der erste Stand, auf den die Flags passen. */
const MOMENTS: ReadonlyArray<[name: string, when: string, cast: Cast]> = [
  ["Woche 1, vor der Vorlesung", "zeit.s1w1 !vorlesung.vorbei", { lehrsaal: LESSON, platz: "audacia cognitio fides honor kind regina zweites" }],
  ["Woche 1, nach der Vorlesung", "zeit.s1w1 vorlesung.vorbei", { lehrgang: "cognitio", lehrsaal: "audacia fides iuvare", platz: "audacia cognitio fides honor kind regina zweites" }],
  ["Techniken, Creta fehlt", "zeit.s1w1-techniken !k1.r01.geloest", { lehrgang: GROUP }],
  ["Techniken, Creta ist da", "zeit.s1w1-techniken k1.r01.geloest", { lehrsaal: "audacia creare fides" }],
  ["Woche 2, abends bei Honor", "zeit.s1w2 !k1.r02.vorbei", { lehrsaal: "honor" }],
  ["Woche 2, am nächsten Tag", "zeit.s1w2 k1.r02.vorbei !k1.r03.begonnen k1.w2.freunde", { lehrgang: GROUP, lehrsaal: "audacia dominae fides honor novitas" }],
  ["Woche 2, abends nach dem Projekt", "zeit.s1w2 ordo.gesehen", { lehrsaal: "audacia dominae fides honor novitas" }],
  ["Woche 4", "zeit.s1w4 !k1.r09.begonnen", { lehrsaal: "audacia fides memoria" }],
  ["Woche 4, im Streit", "zeit.s1w4 k1.r09.begonnen !k1.r09.geloest", { lehrgang: "placere plus venia", lehrsaal: "audacia fides memoria" }],
  ["Woche 4, nach dem Streit", "zeit.s1w4 k1.r09.geloest", { lehrgang: "venia", lehrsaal: "audacia fides memoria" }],
  ["Woche 6", "zeit.s1w6", { lehrsaal: LESSON }],
  ["Woche 19", "zeit.s1w19 !k1.r05.leer", { pruefungssaal: "gloria honor ordo statist" }],
  ["Woche 19, nach Ordos Lob", "zeit.s1w19 k1.r05.lob", { pruefungssaal: "honor statist" }],
  ["Woche 20, die Noten", "zeit.s1w20 !k1.w20.abend", { lehrsaal: "dominae gloria honor iuvare plus venia", zimmer: "honor regina" }],
  ["Woche 20, der letzte Abend", "zeit.s1w20 k1.w20.abend", { lehrsaal: "dominae gloria honor iuvare plus venia", zimmer: "honor regina" }],
  ["der Morgen der Abreise", "zeit.s1w20-morgen !tore.cura", {}],
  ["Cura ist da", "zeit.s1w20-morgen tore.cura", { tore: "cura domus" }],
];
const MATES = "audacia fides";
/** Semester 2 hat auch eigene Wege, sie beginnen am ersten Tag im Zimmer. */
const LATER: typeof MOMENTS = [
  ["Semester 2", "zeit.s2w1 !k1.s2.w2", {}],
  ["Semester 2, Woche 2", "zeit.s2w1 k1.s2.w2", { lehrsaal: `${MATES} cognitio fortuna` }],
  ["Semester 2, Woche 3", "zeit.s2w3", { zimmer: "fortuna" }],
  ["Semester 2, Woche 5", "zeit.s2w5 !k1.s2.w6", { lehrsaal: `${MATES} sanare` }],
];
/** Ab Woche 14. `guests`: wer außer Audacia zum Fest kommt, das hängt am Weg. In der Nacht sind die Gänge leer. */
const LAST = (guests: string): typeof MOMENTS => {
  const night = { festsaal: `audacia ${guests}`, korridor: "" };
  return [
    ["Woche 14, Plakettenkunde", "zeit.s2w14 !k1.s2.w20", { lehrsaal: "audacia fides legere placere plus" }],
    ["Woche 20, das Fest", "zeit.s2w14 k1.s2.w20 !k1.s2.feier-vorbei", night],
    ["Woche 20, der Nachklang", "k1.s2.feier-vorbei !k1.s2.honor-weg", { ...night, zimmer: "honor regina" }],
    ["Woche 20, am Fenster", "zeit.s2w14 k1.s2.nacht", { ...night, platz: "domus" }],
  ];
};
/** Woche 6 hängt am Weg: ob Salus Vita das Kraut gegeben hat und ob Semper eine Aufgabe bekommt. */
const ACCIDENT = "cautus creare semper", W6 = "zeit.s2w5 k1.s2.w6";
const SAVED: typeof MOMENTS = [
  ["Woche 6, vor dem Unfall", `${W6} !k1.r06.unfall rettung.salus`, { lehrsaal: ACCIDENT }],
  ["Woche 6, der Heiltrank", `${W6} k1.r06.aufgabe !k1.r06.geheilt`, { lehrsaal: "cautus semper", professorenzimmer: "domus" }],
  ["Semester 2, Woche 10", "zeit.s2w10", { lehrsaal: "audacia placere plus" }],
  ...LAST("dominae fides fortuna gloria honor regina salus semper venia"),
];
const LOST: typeof MOMENTS = [
  ["Woche 6, das Päckchen", `${W6} !k1.r06.unfall !rettung.salus`, { lehrgang: "iuvare", lehrsaal: ACCIDENT }],
  ["Woche 6, Semper ist weg", `${W6} k1.r06.semper-weg !k1.r06.geheilt`, { lehrsaal: "cautus", professorenzimmer: "domus" }],
  ["Semester 2, Woche 10", "zeit.s2w10", { lehrsaal: "audacia placere plus" }],
  ...LAST("dominae fides fortuna honor placere plus regina semper"),
];
const ENDS: Readonly<Record<string, typeof MOMENTS>> = { "semester1-alles-richtig": SAVED, "semester1-alles-falsch": LOST };

/** Wer im Raum steht, Vornamen nach dem Alphabet */
function castOf(id: string, state: WorldState): string {
  const { characters = [] } = game.content.rooms.get(id)!.def;
  return characters.filter((c) => !c.visibleIf || evalCondition(c.visibleIf, state)).map((c) => c.character.split("-")[0]!).sort().join(" ");
}

/** In Woche 5 ist Fortuna nur da, wenn Vita ihm geholfen hat. */
const staysForLesson = (id: string, flags: readonly string[]) => id === "lehrsaal" && holds("zeit.s2w5 !k1.s2.w6 rettung.fortuna", flags);

/** Salus kommt nur, wenn Vita ihm den Brief gegeben hat, sonst ist er schon abgereist. */
function expected(cast: Cast, id: string, flags: readonly string[]): string {
  const names = (cast[id] ?? USUAL[id])?.split(" ").filter(Boolean) ?? [];
  if (id === "lehrsaal" && names.includes("iuvare") && flags.includes("zeit.s1w20") && flags.includes("rettung.salus")) names.push("salus");
  if (staysForLesson(id, flags)) names.push("fortuna");
  return names.filter((n) => !(id === "festsaal" && n === "salus" && flags.includes("k1.r07.abgereist"))).sort().join(" ");
}

test("FA-E-40: In jeder Woche steht in jedem Raum von Kapitel 1 genau, wer dort hingehört", () => {
  assert.equal(WAYS.length, 4);
  const out: string[] = [], rooms = [...game.content.rooms.keys()].filter((id) => !CLOSED.includes(id));
  for (const { name, way } of WAYS) {
    const moments = name.startsWith("semester2-") ? LATER : [...MOMENTS, ...LATER, ...(ENDS[name] ?? [])];
    const open = new Set(moments), times = new Set<string>();
    playWay(game, way, ({ flags, inventory }) => {
      for (const f of flags) if (f.startsWith("zeit.")) times.add(f);
      for (const moment of open) if (holds(moment[1], flags)) {
        open.delete(moment);
        const state = { flags: new Set(flags), inventory: new Map(Object.entries(inventory)) } as WorldState;
        for (const id of rooms) {
          const is = castOf(id, state), should = expected(moment[2], id, flags);
          if (is !== should) out.push(`${name}, ${moment[0]}, ${id}: „${is}“ statt „${should}“`);
        }
      }
    });
    out.push(...[...open].map(([moment]) => `${name}: ${moment} kommt nicht vor`));
    out.push(...[...times].filter((time) => !moments.some(([, when]) => when.split(" ")[0] === time)).map((time) => `${time} fehlt in MOMENTS`));
  }
  assert.deepEqual(out, []);
});

test("FA-E-40: Zwei Figuren stehen nie auf demselben Platz", () => {
  const out = new Set<string>();
  for (const { name, way } of WAYS) playWay(game, way, ({ flags, inventory }) => {
    const state = { flags: new Set(flags), inventory: new Map(Object.entries(inventory)) } as WorldState;
    for (const [id, { def }] of game.content.rooms) {
      const there = (def.characters ?? []).filter((c) => !c.visibleIf || evalCondition(c.visibleIf, state));
      for (const [i, a] of there.entries()) for (const b of there.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < 40) out.add(`${name}, ${id}: ${a.character} und ${b.character}`);
    }
  });
  assert.deepEqual([...out], []);
});

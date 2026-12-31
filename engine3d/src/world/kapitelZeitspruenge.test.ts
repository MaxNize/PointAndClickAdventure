// Zeitsprünge in Kapitel 2 und 3 (`zeit-*`): Das Bild ist schwarz, während eine Schrift die neue Woche ansagt, wie in Kapitel 1. Dahinter tauschen Licht und Figuren, dann geht es auf.
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct, run } from "../features/director/scenes/testScenes.ts";
import { loadGame } from "./loadGame.ts";
import { playWorld } from "./testPassages.ts";
import { timeWalk } from "./timeWalk.ts";

const BLACK = 0.01, DIM_SEC = 0.4;
/** Sekunden: So lange steht die Schrift ab ihrer ersten Zeile, und so lange wartet die Sequenz höchstens. Kürzester Zeitsprung in Kapitel 1: 5,2 s */
const READ_SEC = 3.8, WAIT_SEC = 5.2;
type Step = { type: string; cutscene?: string; room?: string; ms?: number };

/** Die Liste von Aktionen, in der ein Raum den Zeitsprung beginnt, ab dem ersten Zeitsprung darin. Beginnt ihn eine andere Sequenz, steht er allein. */
function listOf(content: Content, id: string, value: unknown = [...content.rooms.values()].map(({ def }) => def)): Step[] | undefined {
  if (value === null || typeof value !== "object") return undefined;
  if (Array.isArray(value) && value.some((s: Step | null) => s?.type === "startCutscene" && s.cutscene === id)) return value.slice(value.findIndex((s: Step) => s.cutscene?.startsWith("zeit-"))) as Step[];
  for (const inner of Object.values(value)) { const found = listOf(content, id, inner); if (found) return found; }
  return undefined;
}
type Content = ReturnType<typeof loadGame>["content"];
/** `cuts`: Diese Tür schneidet auch in einem früheren Kapitel, `passages` gibt es je Raumpaar nur einmal. Das Bild ist bei der Schrift schwarz, der neue Raum steht danach sofort da.
 *  `waitsLast`: Der Sprung setzt erst die Flags. Er beginnt im schwarzen Vorspann. */
const CHAPTERS = [
  { game: "kapitel2", title: "Kapitel 2", count: 22, cuts: ["zeit-s3w20"], waitsLast: [] as string[], flags: ["zeit.", "tag.", "k2.w13"] },
  { game: "kapitel3", title: "Kapitel 3", count: 9, cuts: [] as string[], waitsLast: ["zeit-s5ferien"], flags: ["zeit.", "tag.", "k3.w4.nacht"] },
] as const;

/** Ein Kapitel zählt nur die Sprünge aus seinem eigenen Ordner, die früheren bleiben in der Schicht darunter. */
function load(chapter: (typeof CHAPTERS)[number]) {
  const def = GAMES[chapter.game], { content, worlds } = loadGame(def), { starts } = timeWalk(content, new Set());
  const jumps = readdirSync(new URL(`../../${def.content}/cutscenes/`, import.meta.url)).filter((f) => f.startsWith("zeit-")).map((f) => f.replace(".json", ""));
  return { ...chapter, content, worlds, starts, jumps };
}
type Chapter = ReturnType<typeof load>;
/** Alle Räume, in die die Liste führt, auch aus einem `if` heraus */
function targets(value: unknown): string[] {
  if (value === null || typeof value !== "object") return [];
  const own = (value as Step).type === "changeRoom" ? [(value as Step).room!] : [];
  return [...own, ...Object.values(value).flatMap(targets)];
}
const calm = (on: boolean) => { if (on) Object.assign(globalThis, { matchMedia: () => ({ matches: true }) }); else delete (globalThis as { matchMedia?: unknown }).matchMedia; };

/** Spielt den Zeitsprung im echten Raum bis 4 s nach seinem Ende, `skip`: nach so vielen Sekunden übersprungen */
function play(t: Parameters<typeof playWorld>[0], { content, worlds, flags }: Chapter, id: string, room: string, skip?: number) {
  const list: Step[] = listOf(content, id) ?? [run(id)],
    own = new Map([room, ...targets(list)].map((r) => [r, worlds.get(r)!])), startSpawn = Object.keys(content.rooms.get(room)!.def.spawns)[0]!;
  const game = direct(t, playWorld(t, { content: { ...content, game: { ...content.game!, startRoom: room, startSpawn } }, worlds: own, assets: new Map(), players: [content.game!.player] })), { state } = game.runtime;
  const seen: { light: number; flags: string; jumping: boolean; speech: boolean; texts: ReturnType<typeof game.texts> }[] = [];
  game.begin(...list);
  for (let i = 0, left = 240; i < 3000 && left > 0; i++) {
    if (skip !== undefined && i === Math.round(skip * 60)) game.skip();
    game.step();
    const jumping = state.cutscenes.some((c) => JSON.stringify(c).includes("zeit-"));
    seen.push({ light: game.look.exposure, flags: [...state.flags].filter((f) => flags.some((prefix) => f.startsWith(prefix))).sort().join(), jumping, speech: state.speech !== undefined && state.speech !== null, texts: game.texts() });
    if (!jumping) left--;
  }
  return { seen, log: game.log, rest: { flags: [...state.flags].sort(), room: state.room } };
}

/** Die Räume, in denen der Sprung beginnt */
function roomsOf({ content, starts }: Chapter, id: string): string[] {
  return [...(starts.get(id) ?? [])].filter((r) => JSON.stringify(content.rooms.get(r)!.def).includes(id) || !listOf(content, id));
}

for (const chapter of CHAPTERS.map(load)) test(`FA-E-41: Jeder Zeitsprung in ${chapter.title} blendet in jedem Raum, in dem er beginnt, zuerst ab und zeigt dann seine Schrift`, () => {
  const { content, worlds, jumps, count, waitsLast } = chapter;
  assert.equal(jumps.length, count);
  const bright = jumps.flatMap((id) => {
    const rooms = roomsOf(chapter, id);
    if (rooms.length === 0) return [`${id}: beginnt nirgends`];
    return rooms.flatMap((r) => {
      const scene = worlds.get(r)?.scenes[id], curve = scene?.look?.exposure, keys = Array.isArray(curve) ? curve : [];
      return keys.at(-1)?.[1] === 0 && keys.at(-1)![0] <= DIM_SEC ? [] : [`${id} in ${r}`];
    });
  });
  assert.deepEqual(bright, []);
  assert.deepEqual(jumps.filter((id) => content.cutscenes.get(id)!.steps[0]!.type !== "wait"), waitsLast);
  assert.deepEqual(jumps.flatMap((id) => wordless(chapter, id)), []);
});

/** Sagt der Sprung seine Woche noch als Sprechblase an, fehlt die Schrift in einem Raum, oder steht sie dort anders oder zu kurz? */
function wordless(chapter: Chapter, id: string): string[] {
  const steps = chapter.content.cutscenes.get(id)!.steps as Step[], waited = steps.reduce((sum, { ms = 0 }) => sum + ms / 1000, 0);
  const texts = roomsOf(chapter, id).map((r) => (chapter.worlds.get(r)?.scenes[id]?.plays ?? []).filter((p) => p.do === "text"));
  const readable = texts.every(([text, ...more]) => text?.until !== undefined && more.length === 0 && text.until - text.at[0]! >= READ_SEC - 1e-6 && text.until <= waited);
  return [
    ...(steps.some(({ type }) => type === "say") ? [`${id}: Sprechblase`] : []),
    ...(waited > WAIT_SEC ? [`${id}: wartet ${waited} s`] : []),
    ...(readable ? [] : [`${id}: Schrift fehlt oder ist zu kurz`]),
    ...(new Set(texts.map((t) => JSON.stringify(t))).size > 1 ? [`${id}: je Raum andere Schrift`] : []),
    ...(texts.flat().some(({ lines: [first] }) => /Woche/.test(first!) && !/^Semester \d, Woche \d+$/.test(first!)) ? [`${id}: ohne Semester`] : []),
  ];
}

type Played = ReturnType<typeof play>;
/** Tauschen Licht und Figuren, während man das alte Bild noch sieht, oder ist es während des Sprungs hell? */
function early({ seen }: Played): string[] {
  const swap = seen.findIndex(({ flags }, i) => i > 0 && flags !== seen[i - 1]!.flags), out: string[] = [];
  if (swap > 0 && seen[swap - 1]!.light > BLACK) out.push(`Tausch bei ${seen[swap - 1]!.light.toFixed(2)}`);
  if (seen.slice(Math.ceil(DIM_SEC * 60) + 2).find(({ jumping }) => jumping)!.light > BLACK) out.push("Sprung im hellen Bild");
  return out;
}
const linesOf = (worlds: Chapter["worlds"], id: string, room: string) => (worlds.get(room)?.scenes[id]?.plays ?? []).flatMap((p) => (p.do === "text" ? p.lines : []));
/** Nur die Schrift des Sprungs: Im nächsten Raum kann eine Sequenz mit eigener beginnen. */
const textsOf = ({ texts }: Played["seen"][number], wanted: readonly string[]) => texts.filter(({ lines }) => lines.some(({ text }) => wanted.includes(text)));
/** Erscheint jede Zeile ganz, nur vor Schwarz, nie über einer Sprechblase und vor dem Tausch? `waitsLast` tauscht zuerst. */
function lettering({ content, worlds, waitsLast }: Chapter, id: string, { seen }: Played, room: string): string[] {
  const wanted = linesOf(worlds, id, room), own = seen.map((f) => ({ ...f, share: Math.max(0, ...textsOf(f, wanted).map(({ share }) => share)) })), shown = own.filter(({ share }) => share > 0);
  const missing = wanted.filter((w) => !shown.some(({ share, texts }) => share > 0.99 && texts.some(({ lines }) => lines.some((l) => l.text === w && l.share > 0.99))));
  const swaps = content.cutscenes.get(id)!.steps.some(({ type }) => type !== "wait") && !(waitsLast as readonly string[]).includes(id);
  return [
    ...missing.map((w) => `„${w}“ fehlt`),
    ...(shown.some(({ light }) => light > BLACK) ? ["Schrift über offenem Bild"] : []),
    ...(shown.some(({ speech }) => speech) ? ["Schrift über einer Sprechblase"] : []),
    ...(swaps && shown.some(({ flags }) => flags !== shown[0]!.flags) ? ["Tausch hinter der Schrift"] : []),
  ];
}
/** Springt der neue Raum aus dem Schwarz ins Helle? Eine Blende wächst selbst, ein Schnitt nur, wenn die Regie danach aufblendet. */
function sudden({ cuts }: Chapter, id: string, { seen, log }: Played): string[] {
  const after = seen.find(({ jumping }) => !jumping)!, cut = log.some((l) => l.endsWith("schnitt")) && after.light > 0.1;
  return cut && !(cuts as readonly string[]).includes(id) ? [`${log[0]} springt aus dem Schwarz ins Helle`] : [];
}
/** Bleibt der Raum derselbe, blendet `back` auf. */
function abrupt({ content }: Chapter, id: string, { seen }: Played): string[] {
  const step = Math.max(...seen.slice(1).map(({ light }, i) => light - seen[i]!.light));
  return !listOf(content, id) && step > 0.1 ? [`wird um ${step.toFixed(2)} auf einmal hell`] : [];
}
const dark = ({ content }: Chapter, id: string, { seen }: Played) => (seen.at(-1)!.light !== 1 && targets(listOf(content, id)).length === 0 ? ["bleibt dunkel"] : []);
type Check = (chapter: Chapter, id: string, played: Played, room: string) => string[];
/** Auch übersprungen bleibt keine Schrift stehen. */
const rests: Check = ({ worlds }, id, { seen }, room) => (textsOf(seen.at(-1)!, linesOf(worlds, id, room)).length > 0 ? ["Schrift bleibt stehen"] : []);

// Übersprungen liegt der Tausch im selben Bild wie der Wechsel. Mit „Bewegung verringern“ schneidet die Regie, statt mit `back` aufzublenden.
const RUNS: [name: string, still: boolean, skip: number | undefined, checks: Check[]][] = [
  ["", false, undefined, [(_, __, p) => early(p), lettering, sudden, abrupt, dark, rests]],
  [" übersprungen", false, 0.1, [dark, rests]],
  [" mitten in der Schrift übersprungen", false, 2.5, [dark, rests]],
  [" mit „Bewegung verringern“", true, undefined, [(_, __, p) => early(p), lettering, sudden, dark, rests]],
];
for (const chapter of CHAPTERS.map(load)) for (const [name, still, skip, checks] of RUNS) test(`FA-E-41: Zeitsprünge in ${chapter.title}${name}: Der Raum wechselt nie im hellen Bild, und am Ende ist es hell`, (t) => {
  t.after(() => calm(false));
  calm(still);
  const wrong = chapter.jumps.flatMap((id) => roomsOf(chapter, id).flatMap((room) => {
    const played = play(t, chapter, id, room, skip);
    return checks.flatMap((check) => check(chapter, id, played, room).map((w) => `${id} in ${room}: ${w}`));
  }));
  assert.deepEqual(wrong, []);
});

for (const chapter of CHAPTERS.map(load)) test(`FA-E-41: Übersprungen endet jeder Zeitsprung in ${chapter.title} mit demselben Spielstand`, (t) => {
  const end = (id: string, room: string, skip?: number) => { const { flags, room: at } = play(t, chapter, id, room, skip).rest; return { flags, at }; };
  for (const id of chapter.jumps) for (const room of roomsOf(chapter, id)) assert.deepEqual(end(id, room, 2.5), end(id, room), `${id} in ${room}`);
});

// Zeitsprünge in Kapitel 2 (`zeit-*`): Das Bild ist schwarz, während die neue Woche angesagt wird. Dahinter tauschen Licht und Figuren, dann geht es auf.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct, run } from "../features/director/scenes/testScenes.ts";
import { loadGame } from "./loadGame.ts";
import { playWorld } from "./testPassages.ts";
import { timeWalk } from "./timeWalk.ts";

const { content, worlds } = loadGame(GAMES.kapitel2), BLACK = 0.01, DIM_SEC = 0.4;
const jumps = [...content.cutscenes.keys()].filter((id) => id.startsWith("zeit-") && worldsOf(id).length > 0), { starts } = timeWalk(content, new Set());
type Step = { type: string; cutscene?: string; room?: string };

/** Zeitsprünge aus Kapitel 1 bleiben in der Schicht darunter, hier zählt, was Kapitel 2 beginnt. */
function worldsOf(id: string): string[] { return /^zeit-s[12]w/.test(id) ? [] : [id]; }
/** Die Liste von Aktionen, in der ein Raum den Zeitsprung beginnt, ab dem ersten Zeitsprung darin. Beginnt ihn eine andere Sequenz, steht er allein. */
function listOf(id: string, value: unknown = [...content.rooms.values()].map(({ def }) => def)): Step[] | undefined {
  if (value === null || typeof value !== "object") return undefined;
  if (Array.isArray(value) && value.some((s: Step | null) => s?.type === "startCutscene" && s.cutscene === id)) return value.slice(value.findIndex((s: Step) => s.cutscene?.startsWith("zeit-"))) as Step[];
  for (const inner of Object.values(value)) { const found = listOf(id, inner); if (found) return found; }
  return undefined;
}
/** Diese Tür schneidet auch in Kapitel 1, `passages` gibt es je Raumpaar nur einmal. Das Bild ist beim Satz schwarz, der neue Raum steht danach sofort da. */
const CUTS = ["zeit-s3w20"];
const calm = (on: boolean) => { if (on) Object.assign(globalThis, { matchMedia: () => ({ matches: true }) }); else delete (globalThis as { matchMedia?: unknown }).matchMedia; };

/** Spielt den Zeitsprung im echten Raum bis 4 s nach seinem Ende, `skip`: nach so vielen Sekunden übersprungen */
function play(t: Parameters<typeof playWorld>[0], id: string, room: string, skip?: number) {
  const list: Step[] = listOf(id) ?? [run(id)], to = list.findLast((s) => s.type === "changeRoom")?.room ?? room;
  const own = new Map([room, to].map((r) => [r, worlds.get(r)!])), startSpawn = Object.keys(content.rooms.get(room)!.def.spawns)[0]!;
  const game = direct(t, playWorld(t, { content: { ...content, game: { ...content.game!, startRoom: room, startSpawn } }, worlds: own, assets: new Map(), players: [content.game!.player] })), { state } = game.runtime;
  const seen: { light: number; flags: string; jumping: boolean }[] = [];
  game.begin(...list);
  for (let i = 0, left = 240; i < 3000 && left > 0; i++) {
    if (skip !== undefined && i === Math.round(skip * 60)) game.skip();
    game.step();
    const jumping = state.cutscenes.some((c) => JSON.stringify(c).includes("zeit-"));
    seen.push({ light: game.look.exposure, flags: [...state.flags].filter((f) => f.startsWith("zeit.") || f.startsWith("tag.") || f.startsWith("k2.w13")).sort().join(), jumping });
    if (!jumping) left--;
  }
  return { seen, log: game.log };
}

test("FA-E-41: Jeder Zeitsprung in Kapitel 2 blendet in jedem Raum, in dem er beginnt, zuerst ab und zeigt dann seinen Satz", () => {
  assert.equal(jumps.length, 22);
  const bright = jumps.flatMap((id) => {
    const rooms = [...(starts.get(id) ?? [])].filter((r) => JSON.stringify(content.rooms.get(r)!.def).includes(id) || !listOf(id));
    if (rooms.length === 0) return [`${id}: beginnt nirgends`];
    return rooms.flatMap((r) => {
      const scene = worlds.get(r)?.scenes[id], curve = scene?.look?.exposure, keys = Array.isArray(curve) ? curve : [];
      return keys.at(-1)?.[1] === 0 && keys.at(-1)![0] <= DIM_SEC ? [] : [`${id} in ${r}`];
    });
  });
  assert.deepEqual(bright, []);
  assert.deepEqual(jumps.filter((id) => content.cutscenes.get(id)!.steps[0]!.type !== "say"), []);
});

type Played = ReturnType<typeof play>;
/** Tauschen Licht und Figuren, während man das alte Bild noch sieht, oder steht der Satz im hellen Bild? */
function early({ seen }: Played): string[] {
  const swap = seen.findIndex(({ flags }, i) => i > 0 && flags !== seen[i - 1]!.flags), out: string[] = [];
  if (swap > 0 && seen[swap - 1]!.light > BLACK) out.push(`Tausch bei ${seen[swap - 1]!.light.toFixed(2)}`);
  if (seen.slice(Math.ceil(DIM_SEC * 60) + 2).find(({ jumping }) => jumping)!.light > BLACK) out.push("Satz im hellen Bild");
  return out;
}
/** Springt der neue Raum aus dem Schwarz ins Helle? Eine Blende wächst selbst, ein Schnitt nur, wenn die Regie danach aufblendet. */
function sudden(id: string, { seen, log }: Played): string[] {
  const after = seen.find(({ jumping }) => !jumping)!, cut = log.some((l) => l.endsWith("schnitt")) && after.light > 0.1;
  return cut && !CUTS.includes(id) ? [`${log[0]} springt aus dem Schwarz ins Helle`] : [];
}
/** Bleibt der Raum derselbe, blendet `back` auf. */
function abrupt(id: string, { seen }: Played): string[] {
  const step = Math.max(...seen.slice(1).map(({ light }, i) => light - seen[i]!.light));
  return !listOf(id) && step > 0.1 ? [`wird um ${step.toFixed(2)} auf einmal hell`] : [];
}
const dark = (id: string, { seen }: Played) => (seen.at(-1)!.light !== 1 && !listOf(id)?.some((s) => s.type === "changeRoom") ? ["bleibt dunkel"] : []);
const roomOf = (id: string) => [...starts.get(id)!].find((r) => worlds.get(r)?.scenes[id])!;
type Check = (id: string, played: Played) => string[];

// Übersprungen liegt der Tausch im selben Bild wie der Wechsel. Mit „Bewegung verringern“ schneidet die Regie, statt mit `back` aufzublenden.
const RUNS: [name: string, still: boolean, skip: number | undefined, checks: Check[]][] = [
  ["", false, undefined, [(_, p) => early(p), sudden, abrupt, dark]],
  [" übersprungen", false, 0.1, [dark]],
  [" mit „Bewegung verringern“", true, undefined, [(_, p) => early(p), sudden, dark]],
];
for (const [name, still, skip, checks] of RUNS) test(`FA-E-41: Zeitsprünge in Kapitel 2${name}: Der Raum wechselt nie im hellen Bild, und am Ende ist es hell`, (t) => {
  t.after(() => calm(false));
  calm(still);
  const wrong = jumps.flatMap((id) => { const played = play(t, id, roomOf(id), skip); return checks.flatMap((check) => check(id, played).map((w) => `${id}: ${w}`)); });
  assert.deepEqual(wrong, []);
});

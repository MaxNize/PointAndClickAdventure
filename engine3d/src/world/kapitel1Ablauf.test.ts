// Ablauf von Semester 1: Schrift und Stimme kommen nacheinander, abends ist es dunkel, jede Figurenfarbe ist zu lesen.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { Effect } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { bubbleContrast, LEAST } from "../ui/testContrast.ts";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { greyName } from "./greyNames.ts";
import { content, issues, layer, own, roomOf, worlds } from "./kapitel1Stage.ts";

const game = { content, worlds, issues, own, layer } as unknown as Parameters<typeof playWay>[0];
const WAY = readWays(path.join(ROOT, "kapitel1/wege")).find(({ name }) => name === "semester1-alles-richtig")!.way;
const stepsOf = (id: string) => content.cutscenes.get(id)!.steps as readonly Effect[];

/** Sätze, die frühestens beginnen, solange die Schrift noch steht. Wie lange ein Satz dauert, zählt nicht mit: So ist die Rechnung streng. */
function overlaps(steps: readonly Effect[], flag: string | undefined, until: number): string[] {
  const start = flag === undefined ? 0 : steps.findIndex((s) => s.type === "setFlag" && s.flag === flag), out: string[] = [];
  assert.ok(start >= 0, `${flag} setzt niemand`);
  let time = 0;
  for (const step of steps.slice(start)) {
    if (step.type === "wait") time += step.ms / 1000;
    if (step.type === "say" && time < until) out.push(step.text);
  }
  return out;
}

test("FA-E-41: Solange eine Wochentafel steht, spricht niemand", () => {
  const cards = [...own].flatMap((id) => Object.entries(worlds.get(id)!.scenes)).flatMap(([name, scene]) => (scene.plays ?? []).flatMap((play) => (play.do === "text" && content.cutscenes.has(name) ? [{ name, scene, play }] : [])));
  const flagOf = ({ scene, play }: (typeof cards)[number]) => {
    const mark = play.mark === undefined ? undefined : scene.marks?.[play.mark];
    return typeof mark === "object" && "when" in mark && "flag" in mark.when ? mark.when.flag : undefined;
  };
  const out = cards.flatMap((card) => overlaps(stepsOf(card.name), flagOf(card), card.play.until ?? Infinity).map((text) => `${card.name}: „${text}“ über „${card.play.lines[0]}“`));
  assert.ok(cards.length >= 8, `${cards.length} Tafeln`);
  assert.deepEqual(out, []);
});

test("FA-E-41: Honors Abend in Woche 2 ist dunkel, im Gang und im Lehrsaal, der nächste Tag wieder hell", () => {
  const seen = new Map<string, unknown>();
  playWay(game, WAY, ({ flags, inventory }) => {
    if (!flags.includes("zeit.s1w2")) return;
    const state = { flags: new Set(flags), inventory: new Map(Object.entries(inventory)) }, when = flags.includes("ordo.gesehen") ? "nach dem Projekt" : flags.includes("k1.r02.vorbei") ? "am Tag" : "bei Honor";
    if (seen.has(when)) return;
    const shown = (room: string, part: string) => evalCondition(roomOf(room).parts![part]!.visibleIf!, state);
    const moods = (room: string) => { const drives = createRoomDrives(worlds.get(room)!, roomOf(room)); drives.sync(state, { snap: true }); return [...drives.moods].filter(([, share]) => share > 0).map(([name]) => name).join(); };
    seen.set(when, [shown("lehrgang", "fenster-abend"), shown("lehrgang", "herbst-tag"), moods("lehrgang"), shown("lehrsaal", "laeden-zu-1"), shown("lehrsaal", "leuchtstein-an"), moods("lehrsaal")]);
  });
  const dark = [true, false, "gang-abend", true, true, "dunkel"];
  assert.deepEqual(Object.fromEntries(seen), { "bei Honor": dark, "am Tag": [false, true, "", false, false, ""], "nach dem Projekt": dark });
});

test("FA-E-40: Der Hausmeister geht, während Creta schon spricht", () => {
  assert.doesNotMatch(JSON.stringify(stepsOf("r01-hausmeister")), /clearFlag/);
  const steps = stepsOf("r01-frei"), gone = steps.findIndex((s) => s.type === "clearFlag" && s.flag === "k1.r01.hausmeister");
  const plays = worlds.get("professorenzimmer")!.scenes["r01-frei"]!.plays!.flatMap((p) => (p.do === "figure" && p.who === "domus-lignum-hausmeister" ? [p] : [])), until = Math.max(...plays.flatMap((p) => p.go!.map(([, end]) => end)));
  assert.equal(plays.length, 1);
  // Erst wenn er durch die Tür ist, gibt es ihn nicht mehr. Drei Sätze von Creta dauern zusammen länger als sein Weg.
  assert.equal(steps.slice(0, gone).filter((s) => s.type === "say" || s.type === "if").length >= 3, true);
  assert.ok(until <= 6);
});

test("FA-E-19: Der zweite Anlauf im Streit beginnt mit der ersten Frage", () => {
  const talk = roomOf("lehrgang").characters!.find((c) => c.character === "plus-argentum-schulbully")!.verbs.talk!;
  assert.deepEqual(talk[0], { type: "startDialog", dialog: "r09-streit" });
});

test("FA-E-48: Jede Figurenfarbe hat auf der Sprechblase mindestens 4,5:1 Kontrast", () => {
  assert.ok(content.characters.size >= 18);
  assert.deepEqual([...content.characters].flatMap(([id, { def: { textColor } }]) => (bubbleContrast(textColor) < LEAST ? [`${id} ${textColor}: ${bubbleContrast(textColor).toFixed(2)}`] : [])), []);
});

test("FA-E-76: Jede Farbe aus `souls` hat auf der Sprechblase mindestens 4,5:1 Kontrast, in jedem Spiel", () => {
  const weak = (who: string, souls: readonly { soul: string }[] = []) => souls.flatMap(({ soul }) => (bubbleContrast(soul) < LEAST ? [`${who} ${soul}: ${bubbleContrast(soul).toFixed(2)}`] : []));
  const files = ["world3d/figuren", "kapitel1/world3d/figuren"].flatMap((dir) => fs.readdirSync(path.join(ROOT, dir)).map((file) => path.join(ROOT, dir, file)));
  assert.deepEqual(files.flatMap((file) => weak(path.basename(file), (JSON.parse(fs.readFileSync(file, "utf8")) as { acquaintance?: { souls?: { soul: string }[] } }).acquaintance?.souls)), []);
  assert.deepEqual(weak("probe", [{ soul: "#7fb4ff" }, { soul: "#5a2030" }]).map((w) => w.slice(0, 13)), ["probe #5a2030"]);
});

test("FA-E-40: Graukästen ohne Hotspot tragen einen deutschen Namen, keine Kennung", () => {
  const names = [...own].flatMap((id) => worlds.get(id)!.assets.filter(({ grey = [] }) => grey.length && !grey.some((g) => g.hotspot)).map((a) => greyName(a.id)));
  assert.ok(names.includes("Mitschüler") && names.includes("Sessel"));
  assert.deepEqual(names.filter((n) => !/^\p{Lu}[\p{L} ]+$/u.test(n) || /professor|bibliothek|ue|ae|oe/i.test(n)), []);
});

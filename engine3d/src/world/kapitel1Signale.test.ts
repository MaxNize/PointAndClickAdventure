// Was in Kapitel 1 klingt und welche Stimmung gilt, je Raum. Die Räume des Prologs hören weiter auf dessen Flags (`tag.abend`,
// `prolog.ende`, `pruefung.bestanden`). Schaltet das Kapitel eines davon falsch, ist hier eine Zeile anders.
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D } from "three/webgpu";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { beatOf } from "../features/sound/beat.ts";
import { planRoom } from "../features/sound/cues.ts";
import type { WorldContext } from "./context.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import type { StageRoom } from "./stage.ts";

const { content, worlds, own } = loadGame(GAMES.kapitel1);
/** Räume des Prologs, in die in Kapitel 1 kein Weg führt */
const CLOSED = ["vorplatz"];

/** Spielstand nach dem Beginn des Kapitels, `more` kommt dazu */
function begun(...more: string[]): WorldState {
  const { startRoom: room, startSpawn: spawn } = content.game!, runtime = createRuntime(content, { room, spawn });
  runtime.start();
  assert.ok(settle(runtime, DEFAULTS));
  return { flags: new Set([...runtime.state.flags, ...more]), inventory: runtime.state.inventory };
}

/** Wie `begun`, aber zu einer anderen Zeit */
function timeOnly(time: string, ...more: string[]): WorldState {
  const { flags, inventory } = begun(time, ...more);
  return { flags: new Set([...flags].filter((f) => f === time || !f.startsWith("zeit."))), inventory };
}

/** Dauerklänge und Klänge im Takt, die laufen, dazu Bildstimmungen über 0, gleich nach dem Betreten */
function running(id: string, state: WorldState): { klang: string[]; stimmung: string[] } {
  const world = worlds.get(id)!, { def } = content.rooms.get(id)!, drives = createRoomDrives(world, def), room = { id, def, world, drives } as unknown as StageRoom;
  drives.sync(state, { snap: true });
  const holds = (when: Condition | undefined) => when === undefined || evalCondition(when, state);
  // Steht eine Figur im Raum, zeigt sie die Bewegung, die im Stehen dran ist. Der Takt des Mopps hängt an ihr.
  const standing = (def.characters ?? []).filter((c) => holds(c.visibleIf)).map((c) => c.character);
  const actor = ((key: string) => {
    const who = standing.find((c) => key === `figur-${c}`), clips = (who && world.actors[who]?.clips) || [], idle = clips.find((c) => c.for === "idle" && holds(c.when))?.clip;
    return who && { root: new Object3D(), clipAt: (name: string) => (clips.some((c) => c.clip === name) ? { on: name === idle, time: 0 } : undefined) };
  }) as unknown as WorldContext["actor"];
  const { loops, timed } = planRoom(world), on = loops.concat(timed.filter((c) => beatOf(room, c.def.phase!, actor))).filter((c) => drives.isOn("sounds", c.key));
  return { klang: on.map((c) => c.key).sort(), stimmung: [...drives.moods].filter(([, share]) => share > 0).map(([name]) => name) };
}

type Running = Readonly<Record<string, ReturnType<typeof running>>>;
/** Gleich nach dem Beginn, am Tag */
const DAY: Running = {
  // Räume des Prologs
  korridor: { klang: ["akademie", "fenster-hoch-2-incendium", "mopp-hin", "mopp-ruht", "mopp-zurueck", "raumton", "wischeimer-tropft"], stimmung: [] },
  // `pruefung.bestanden` hält den Saal in der Dämmerung nach der Prüfung.
  pruefungssaal: { klang: ["fenster-saal-wind", "laborregal-links-ruhig", "pendel-her", "pendel-hin", "raumton"], stimmung: ["glimmen"] },
  zimmer: { klang: ["fenster-rund-wind", "haus", "raumton"], stimmung: [] },
  // Räume des Kapitels
  lehrgang: { klang: ["akademie", "fenster-wind", "gutta-pfeift", "raumton", "saal-wartet", "zettel"], stimmung: [] },
  // Das Planetenwerk ist so laut, wie es sich dreht. Vor dem Unterricht steht es still.
  lehrsaal: { klang: ["kessel", "kessel-blubb", "ofen", "planetenwerk"], stimmung: [] },
  professorenzimmer: { klang: ["professor-leuchter-zischen", "raumton"], stimmung: [] },
  bibliothek: { klang: ["fabula-blaettert", "holz-arbeitet", "raumton", "seite-fliegt"], stimmung: [] },
  // Ohne Leuchtstein in der Hand ist es dunkel.
  magazin: { klang: ["raumton-dunkel", "regale-arbeiten"], stimmung: ["stein-aus"] },
};
/** Setzt das Kapitel später `tag.abend`, die Lampe brennt */
const EVENING: Running = {
  korridor: { klang: ["fenster-hoch-2-incendium", "nacht", "raumton", "wandleuchter-knistern"], stimmung: ["mondlicht"] },
  zimmer: { klang: ["balken", "fenster-rund-nacht", "raumton", "tischlampe-brennt"], stimmung: ["zimmer-abend"] },
};

for (const [when, rooms, flags] of [["am Tag nach dem Beginn", DAY, []], ["am Abend", EVENING, ["tag.abend"]]] as const) for (const [id, expected] of Object.entries(rooms))
  test(`FA-E-52: ${id} in Kapitel 1, ${when}: genau diese Klänge und Stimmungen laufen`, () => assert.deepEqual(running(id, begun(...flags)), expected));

/** Woche 19 und 20 erreicht man nicht mit Flags allein: Der Anfang der Prüfung nimmt welche weg. */
function later(id: string, spawn: string, ...flags: string[]): WorldState {
  const { startRoom: room, startSpawn } = content.game!, runtime = createRuntime(content, { room, spawn: startSpawn });
  runtime.start();
  assert.ok(settle(runtime, DEFAULTS));
  runtime.runEffects([{ type: "clearFlag", flag: "zeit.s1w1" }, ...["vorlesung.vorbei", "k1.r01.geloest", "vorlesung.techniken-vorbei", "k1.w2.freunde", "k1.r03.vorbei", ...flags].map((flag) => ({ type: "setFlag" as const, flag })), { type: "changeRoom", room: id, spawn }]);
  assert.ok(settle(runtime, DEFAULTS));
  assert.equal(runtime.state.room, id);
  return { flags: new Set(runtime.state.flags), inventory: runtime.state.inventory };
}

test("FA-E-52: Der Professor klopft weiter, bis der Hausmeister kommt, danach nie wieder", () => {
  const knocks = (...flags: string[]) => running("professorenzimmer", begun(...flags)).klang.includes("klopfen-wieder"), heard = "k1.r01.gehoert", open = "k1.r01.tuer-auf", solved = "k1.r01.geloest";
  assert.deepEqual([knocks(), knocks(heard), knocks(heard, open), knocks(heard, open, solved), knocks(heard, solved)], [false, true, false, false, false]);
  // Beide Szenen Schritt für Schritt: vor dem Hausmeister klopft er, ab seinem Auftritt in keinem Zwischenstand mehr.
  const flags = new Set([heard]), heardAt: [string, boolean][] = [];
  for (const id of ["r01-hausmeister", "r01-frei"]) for (const step of content.cutscenes.get(id)!.steps) {
    if (step.type !== "setFlag" && step.type !== "clearFlag") continue;
    if (step.type === "setFlag") flags.add(step.flag); else flags.delete(step.flag);
    heardAt.push([`${id}: ${step.type} ${step.flag}`, knocks(...flags)]);
  }
  assert.ok(knocks(heard) && heardAt[0]![0] === "r01-hausmeister: setFlag k1.r01.hausmeister" && heardAt.length > 4);
  assert.deepEqual(heardAt.filter(([, loud]) => loud), []);
  // Der erste Schlag kommt mit dem Drive, die Phase beginnt mit ihm. So fällt nie ein zweites Klopfen in das erste.
  const { phases, sounds } = worlds.get("professorenzimmer")!, turn = 60 / phases["klang-klopfen"]!.rpm, at = sounds["klopfen-wieder"]!.at!, beats = [0, ...at.filter((a) => a > 0), 1];
  assert.equal(at[0], 0);
  for (const [i, b] of beats.slice(1).entries()) { const pause = (b - beats[i]!) * turn; assert.ok(pause >= 25 && pause <= 30, `${pause.toFixed(1)} s Pause`); }
});

test("FA-E-52: In Woche 19 scheint im Prüfungssaal wieder die Sonne, statt der Dämmerung vom Herbst", () => {
  assert.deepEqual(running("pruefungssaal", later("pruefungssaal", "von-korridor", "zeit.s1w19")), {
    klang: ["laborregal-links-perlen", "laborregal-rechts-knistern", "pendel-her", "pendel-hin", "raumton"], stimmung: ["sonne-letzte"],
  });
});

test("FA-E-52: Bei den Noten in Woche 20 klingt der Lehrsaal wie an jedem Tag", () => {
  assert.deepEqual(running("lehrsaal", later("lehrsaal", "zur-notenvergabe", "zeit.s1w19", "k1.r05.geloest")), DAY.lehrsaal);
});

test("FA-E-52: In Woche 20 klingt der Lehrgang nach Wintertag, Winterabend und Wintermorgen, nicht nach Herbst", () => {
  assert.deepEqual(running("lehrgang", timeOnly("zeit.s1w20")), { klang: ["fenster-schnee", "raumton-leise", "schnee-rutscht"], stimmung: ["gang-winter"] });
  assert.deepEqual(running("lehrgang", timeOnly("zeit.s1w20", "k1.w20.abend")), { klang: ["fenster-abendwind", "haus-knackt", "raumton", "tuerstock-knackt"], stimmung: ["gang-abend"] });
  // Das Fenster zeigt dieselbe Tageszeit.
  const window = content.rooms.get("lehrgang")!.def.parts!["fenster-abend"]!.visibleIf!;
  assert.deepEqual([timeOnly("zeit.s1w20"), timeOnly("zeit.s1w20", "k1.w20.abend")].map((s) => evalCondition(window, s)), [false, true]);
  assert.deepEqual(running("lehrgang", timeOnly("zeit.s1w20-morgen")), running("lehrgang", timeOnly("zeit.s1w19")));
});

test("FA-E-52: Jeder Raum des Prologs steht in der Liste, außer denen ohne Weg", () => {
  assert.deepEqual([...worlds.keys()].filter((id) => !own.has(id) && !CLOSED.includes(id) && !(id in DAY)), []);
});

test("FA-E-54: Bliebe `prolog.ende` stehen, fehlte dem Zimmer der Raumton, tags und abends", () => {
  for (const flags of [[], ["tag.abend"]]) {
    const missing = (more: string[]) => !running("zimmer", begun(...flags, ...more)).klang.includes("raumton");
    assert.deepEqual([missing([]), missing(["prolog.ende"])], [false, true]);
  }
});

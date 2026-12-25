// Klang von Korridor, Prüfungssaal und Zimmer: Tag und Abend, Mopp im Takt des Clips, Köpfe im Takt ihrer Feder.
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three/webgpu";
import { CALM_SECONDS, WIPE } from "../../../assets-src/domus-lignum-hausmeister/wischen.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { beatOf } from "../../features/sound/beat.ts";
import { BLOCKS, renderBlock } from "../../features/sound/blocks/index.ts";
import { STROKES } from "../../features/sound/blocks/gang.ts";
import { HOLDS_AT, LOOSE_AT, SEAT_AT } from "../../features/sound/blocks/pruefung.ts";
import { checkCues, cueFor, DOOR_OPEN, doorNames, passed, planRoom } from "../../features/sound/cues.ts";
import { rmsOf } from "../../features/sound/dsp.ts";
import { footfalls, strikes } from "../../features/sound/page/record.ts";
import { TAKES } from "../../features/sound/page/takes.ts";
import { createFloorFinder } from "../../features/sound/place.ts";
import type { WorldContext } from "../../world/context.ts";
import { createRoomDrives } from "../../world/drives.ts";
import { createSpring } from "../../world/flywheel.ts";
import { loadGame } from "../../world/loadGame.ts";
import type { StageRoom } from "../../world/stage.ts";

const { worlds, content } = loadGame(GAMES.hauptspiel!);
const roomOf = (id: string) => worlds.get(id)!, defOf = (id: string) => content.rooms.get(id)!.def;
const drivesOf = (id: string, ...flags: string[]) => { const d = createRoomDrives(roomOf(id), defOf(id)); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return d; };
/** Was mit diesen Flags gerade klingen darf */
const sounding = (id: string, ...flags: string[]) => { const d = drivesOf(id, ...flags); return new Set(Object.keys(roomOf(id).sounds).filter((k) => d.isOn("sounds", k))); };
const check = (id: string, on: string[], off: string[], ...flags: string[]) => {
  const now = sounding(id, ...flags);
  assert.deepEqual([on.filter((k) => !now.has(k)), off.filter((k) => now.has(k))], [[], []], `${id}: ${flags.join(", ")}`);
};
/** Sekunden ab `from`, bis der Klang auf ein Zehntel seines Höchstwerts gefallen ist */
function ring(name: string, from: number): number {
  const { rate, channels: [x] } = renderBlock(name), n = rate / 200, level = Array.from({ length: Math.floor(x!.length / n) - from * 200 }, (_, i) => rmsOf([x!.subarray((i + from * 200) * n, (i + 1 + from * 200) * n)]));
  const top = Math.max(...level);
  return (level.findLastIndex((v) => v > top / 10) - level.indexOf(top)) / 200;
}

test("FA-E-36: Korridor, Saal und Zimmer klingen am Abend anders als am Tag", () => {
  check("korridor", ["raumton", "akademie", "boden-nass", "mopp-hin", "wischeimer-tropft"], ["nacht", "wandleuchter-knistern"]);
  check("korridor", ["raumton", "nacht", "wandleuchter-knistern"], ["akademie", "boden-nass", "mopp-hin", "mopp-zurueck", "mopp-ruht", "mopp-schwung", "wischeimer-tropft"], "tag.abend");
  check("pruefungssaal", ["raumton", "pendel-hin", "laborregal-links-perlen", "laborregal-rechts-knistern"], ["laborregal-links-ruhig", "fenster-saal-wind"], "pruefung.begonnen");
  check("pruefungssaal", ["raumton", "pendel-hin", "laborregal-links-ruhig", "fenster-saal-wind"], ["laborregal-links-perlen", "laborregal-rechts-knistern"], "pruefung.begonnen", "pruefung.bestanden");
  check("zimmer", ["haus", "fenster-rund-wind"], ["fenster-rund-nacht", "tischlampe-brennt", "balken"], "zimmer.betreten", "zimmer.gutta-draussen");
  check("zimmer", ["fenster-rund-nacht", "tischlampe-brennt", "balken"], ["haus", "fenster-rund-wind"], "zimmer.gutta-draussen", "tag.abend");
});
test("FA-E-36: Nach dem ersten Schnitt bleibt das Zimmer still, bis der Professor draußen ist", () => check("zimmer", ["raumton"], ["haus", "fenster-rund-wind"], "zimmer.betreten"));

test("FA-E-36: Der Mopp zieht, wenn der Clip zieht, und ruht mit ihm", () => {
  const { phases, sounds } = roomOf("korridor");
  assert.deepEqual([60 / phases["wischen-ruhig"]!.rpm, 60 / phases.wischen!.rpm], [CALM_SECONDS, WIPE.seconds]);
  // Wendepunkte aus wischen.ts, SWEEP: 0, 0,9, 2,1 und 3,1 s, danach Ruhe
  const starts = ["mopp-hin", "mopp-zurueck", "mopp-ruht"].map((k) => ({ at: sounds[k]!.at![0]! * CALM_SECONDS, lasts: STROKES[sounds[k]!.sound as keyof typeof STROKES] }));
  starts.forEach(({ at, lasts }, i) => { assert.ok(Math.abs(at - [0, 0.9, 2.1][i]!) < 0.02); assert.ok(Math.abs(at + lasts - [0.9, 2.1, 3.1][i]!) < 0.02); });
  assert.equal(sounds["mopp-schwung"]!.at!.length * STROKES["mopp-zug-lang"], WIPE.seconds);
});
test("FA-E-36: Ein Takt, der einer Figur gehört, klingt nur, solange sie den Clip zeigt, und dort, wo sie steht", () => {
  const root = new Object3D(), room = { id: "korridor", def: defOf("korridor"), world: roomOf("korridor"), drives: drivesOf("korridor") } as unknown as StageRoom;
  root.position.set(1, 0, 2);
  const clip = { on: true, time: 1.5 }, actor = ((key: string) => (key === "figur-domus-lignum-hausmeister" ? { root, clipAt: (name: string) => (name === "wischen-ruhig" ? clip : undefined) } : undefined)) as unknown as WorldContext["actor"];
  assert.deepEqual(beatOf(room, "wischen-ruhig", actor), { turns: 0.25, from: 0.25, at: new Vector3(1, 0, 2) });
  clip.time = 1 / 30;
  const begun = beatOf(room, "wischen-ruhig", actor)!;
  assert.ok(passed(begun.from, begun.turns, room.world.sounds["mopp-hin"]!.at![0]!), "Der erste Zug klingt, auch wenn der Clip beim ersten Blick schon ein Bild weit ist");
  clip.on = false;
  assert.equal(beatOf(room, "wischen-ruhig", actor), undefined, "er geht oder spricht");
  clip.on = true; root.visible = false;
  assert.equal(beatOf(room, "wischen-ruhig", actor), undefined, "er ist nicht zu sehen");
  assert.deepEqual(beatOf(room, "klang-tropfen", actor), { turns: 0, from: 0 }, "freie Phasen laufen weiter");
  assert.equal(beatOf(room, "wischen-ruhig", () => undefined), undefined, "Ein Graukasten wischt nicht");
});

test("FA-E-36: Ein nasser Boden gilt überall, solange er nass ist, eine Zone geht vor", () => {
  const world = roomOf("korridor"), find = createFloorFinder(), foot = new Vector3(), zone = new Object3D();
  const at = (sounds: typeof world.sounds, ...flags: string[]) => {
    const d = drivesOf("korridor", ...flags), here = { ...world, sounds }, room = { world: here, node: () => zone, asset: () => undefined } as unknown as StageRoom;
    return find(room, planRoom(here).floors.filter((f) => d.isOn("sounds", f.key)), foot)?.key;
  };
  assert.deepEqual([at(world.sounds), at(world.sounds, "tag.abend")], ["boden-nass", "boden"]);
  assert.deepEqual(planRoom({ ...world, sounds: { ...world.sounds, matte: { sound: "boden-teppich", gain: 1 } } }).floors.map((f) => f.key), ["boden", "matte", "boden-nass"]);
  const known = { cutscenes: [], animations: [], items: [] }, loose = { ...world, signals: {} };
  assert.match(checkCues(loose, defOf("korridor"), known).join("\n"), /boden-nass: gilt immer und verdeckt „boden“/);
});
test("FA-E-36: Die Tür zum Prüfungssaal klingt schwerer als die zum Zimmer", () => {
  const cues = planRoom(roomOf("korridor")), to = (room: string) => cueFor(cues, ...doorNames(DOOR_OPEN, room))?.def.sound;
  assert.deepEqual([to("pruefungssaal"), to("zimmer")], ["tuer-auf", "zimmertuer-auf"]);
});

test("FA-E-36: Ein Kopf klingt, wenn er aufsitzt, Kupfer lang und Zinn kurz", () => {
  for (const [id, m] of Object.entries(roomOf("pruefungssaal").motions)) if (id.endsWith("kopf-setzt")) {
    assert.ok(m.type === "pose");
    const spring = createSpring(m.hz, m.damping, 0);
    spring.set(1, 0);
    let t = 0;
    while (spring.value(t) < 1) t += 0.001;
    assert.ok(Math.abs(t - SEAT_AT) < 0.03, `${id}: sitzt nach ${t.toFixed(3)} s`);
  }
  assert.ok(ring("kupfer-nehmen", LOOSE_AT) > 3 * ring("zinn-nehmen", LOOSE_AT), `${ring("kupfer-nehmen", LOOSE_AT)} gegen ${ring("zinn-nehmen", LOOSE_AT)}`);
  assert.ok(ring("kupferstueck-haelt", HOLDS_AT) > 0.5);
});
test("FA-E-36: Trennen, Setzen und Kleben hat je Figur und Metall einen Klang an ihrem Platz", () => {
  const { switched } = planRoom(roomOf("pruefungssaal")), keys = switched.map((c) => c.key);
  for (const figure of ["kupferfigur", "zinnfigur"]) for (const end of ["getrennt", "kopf-kupfer", "kopf-zinn", "geklebt"]) {
    const key = `${figure}-${end}`, flag = `pruefung.${figure.replace("figur", "")}.${end}`;
    assert.ok(keys.includes(key) && !sounding("pruefungssaal").has(key) && sounding("pruefungssaal", flag).has(key), key);
  }
});
test("FA-E-36: Splitter und Incendium klingen wie Dinge: kein Anschwellen, kein Puls, kaum hörbar", () => {
  const [left] = renderBlock("splitter-klingt").channels as [Float32Array], parts = Array.from({ length: 13 }, (_, i) => rmsOf([left.subarray(4800 + i * 12000, 16800 + i * 12000)]));
  parts.slice(1).forEach((v, i) => assert.ok(v < parts[i]!, `der Splitter wird nach ${(i + 1) / 4} s lauter`));
  const humming = [...worlds].flatMap(([id, w]) => Object.entries(w.sounds).filter(([, s]) => s.sound === "glut-summt").map(([key, s]) => ({ id, key, gain: s.gain })));
  assert.deepEqual(humming.map((h) => h.id).sort(), ["korridor", "vorplatz"]);
  for (const h of humming) assert.ok(20 * Math.log10(h.gain * BLOCKS["glut-summt"]!.level) < -46, h.id);
});
test("FA-E-36: Die Aufnahmen rufen nur, was es gibt, und setzen Schritte auf den Weg", () => {
  for (const take of TAKES) assert.ok(strikes(take, roomOf(take.room)).length > 10, take.title);
  assert.equal(footfalls({ path: [[0, 0, 0], [4, 530, 0]], seconds: 6 }).length, 10);
  assert.ok(strikes(TAKES.find((t) => t.file === "korridor-abend")!, roomOf("korridor")).every((s) => !s.cue.key.startsWith("mopp")));
});

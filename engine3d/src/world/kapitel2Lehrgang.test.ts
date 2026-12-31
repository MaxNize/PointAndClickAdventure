// Der Lehrgang in Kapitel 2: Am Tag scheint immer die gelbe Herbstsonne, denn nur sie folgt der Farbwelt (docs/licht-lehrgang.md). Licht, Aussicht und Klang folgen den Wochen dieses Kapitels, nicht den alten Flags aus Kapitel 1.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { planRoom } from "../features/sound/cues.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const chapter1 = loadGame(GAMES.kapitel1!), chapter2 = loadGame(GAMES.kapitel2!), { start, since } = chapter2.layer!;
/** Jede Woche, in der man den Gang betritt */
const AUTUMN = ["zeit.s3w1"], SPRING = ["zeit.s4w1", "zeit.s4w10", "zeit.s4w13", "zeit.s4w15", "zeit.s4w17"], EVENING = ["zeit.s4w6"];
/** Die Treppe setzt diese Wochen, bevor der Raum wechselt. Das Licht darf dabei nicht umspringen. */
const LEAVING = ["zeit.s4w11", "zeit.s4w16", "zeit.s4w19"];
const LANTERNS = ["abend-links", "abend-mitte", "abend-treppe", "lehrsaalglas"];

function drivesOf({ worlds, content }: typeof chapter2, flags: string[]) {
  const drives = createRoomDrives(worlds.get("lehrgang")!, content.rooms.get("lehrgang")!.def);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  drives.update(0);
  return drives;
}
const world = chapter2.worlds.get("lehrgang")!, { loops, timed } = planRoom(world);
/** Alles, was man in diesem Stand sieht und hört */
function look(game: typeof chapter2, flags: string[]) {
  const d = drivesOf(game, flags), seen = (name: string) => (d.shown.get(`part:${name}`) ?? 1) > 0;
  return {
    sun: ["sonne", "sonne-winter", "sonne-fruehling", "mond", "mond-sommer", "wolken"].filter((l) => d.isOn("lights", l)),
    // Gezeichnet wird die erste Kulisse, die steht.
    view: world.covers["aussicht"]!.filter((n) => seen(n.slice("part:".length))).slice(0, 1),
    tree: ["laub-hell", "laub-dunkel", "restlaub", "schnee-baum", "bluete", "laub-nacht"].filter(seen),
    mood: [...d.moods].filter(([, share]) => share > 0).map(([name]) => name),
    window: [...loops, ...timed].map((c) => c.key).filter((k) => k.startsWith("fenster-") && d.isOn("sounds", k)),
  };
}
const inChapter2 = (...flags: string[]) => [...start.flags, since, ...flags];
const LOOKS = {
  autumn: { sun: ["sonne"], view: ["part:aussicht-herbst"], tree: ["laub-hell", "laub-dunkel"], mood: [], window: ["fenster-wind"] },
  spring: { sun: ["sonne"], view: ["part:aussicht-fruehling"], tree: ["bluete"], mood: [], window: ["fenster-traufe"] },
  evening: { sun: ["mond"], view: ["part:aussicht-abend"], tree: ["laub-dunkel"], mood: ["gang-abend"], window: ["fenster-nacht"] },
};

for (const [name, weeks] of [["autumn", AUTUMN], ["spring", [...SPRING, ...LEAVING]], ["evening", EVENING]] as const) for (const week of weeks) {
  test(`FA-E-87: Lehrgang in Kapitel 2, ${week}: ein Sonnenstand, eine Aussicht und ein Klang am Fenster passen zusammen`, () => {
    assert.deepEqual(look(chapter2, inChapter2(week)), LOOKS[name]);
    assert.deepEqual(look(chapter2, inChapter2(week, "tag.abend")), LOOKS[name], "mit tag.abend");
  });
}

test("FA-E-87: In Woche 6 brennen im Lehrgang die Laternen, und es ist still im Haus. Am Tag ist es umgekehrt", () => {
  for (const week of [...AUTUMN, ...SPRING, ...EVENING]) {
    const d = drivesOf(chapter2, inChapter2(week)), evening = EVENING.includes(week);
    for (const lamp of LANTERNS) assert.equal(d.isOn("lights", lamp), evening, `${week}: ${lamp}`);
    assert.equal(d.isOn("lights", "saum-silber"), !evening, week);
    for (const sound of ["akademie", "zettel"]) assert.equal(d.isOn("sounds", sound), !evening, `${week}: ${sound}`);
  }
});

test("FA-E-87: Gutta pfeift in Kapitel 2 nur, wenn er in seinem Zimmer ist, und nur dann ist Licht unter seiner Tür", () => {
  // In s4w1 steht er bei der Enthüllung in der Halle.
  const home = ["zeit.s4w10", "zeit.s4w13", "zeit.s4w15"];
  for (const week of [...AUTUMN, ...SPRING, ...EVENING, ...LEAVING.slice(2)]) {
    const d = drivesOf(chapter2, inChapter2(week));
    assert.deepEqual([d.isOn("sounds", "gutta-pfeift"), d.isOn("lights", "spaltlicht")], [home.includes(week), home.includes(week)], week);
  }
});

test("FA-E-87: Vor Kapitel 2 sieht und klingt der Lehrgang in jeder Woche wie in Kapitel 1 allein", () => {
  for (const week of [[], ["zeit.s1w1"], ["zeit.s1w2"], ["zeit.s1w2", "tag.abend"], ["zeit.s1w4"], ["zeit.s1w6"], ["zeit.s1w19"], ["zeit.s1w20", "k1.w20.abend"], ["zeit.s1w20-morgen"], ["zeit.s2w1"], ["zeit.s2w5"], ["zeit.s2w10"], ["zeit.s2w14"]]) {
    const flags = ["kapitel1.begonnen", ...week], [before, after] = [drivesOf(chapter1, flags), drivesOf(chapter2, flags)];
    assert.deepEqual(look(chapter2, flags), look(chapter1, flags), week.join());
    for (const l of Object.keys(world.lights)) assert.equal(after.isOn("lights", l), before.isOn("lights", l), `${week.join()}: ${l}`);
    for (const s of Object.keys(world.sounds)) assert.equal(after.isOn("sounds", s), before.isOn("sounds", s), `${week.join()}: ${s}`);
  }
});

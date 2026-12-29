// Klang der Räume von Kapitel 1: Bibliothek, Magazin mit dem Leuchtstein, Honors Blei und der Takt des Kessels (K1-R02 bis K1-R04).
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { BLOCKS, renderBlock } from "../features/sound/blocks/index.ts";
import { STONE, STONE_OUT } from "../features/sound/blocks/magazin.ts";
import { BUBBLE_TOP, FALLS_AT, GRAINS_AT } from "../features/sound/blocks/woche2.ts";
import { checkCues, passed, planRoom } from "../features/sound/cues.ts";
import { filter, rmsOf } from "../features/sound/dsp.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel1!);
const roomOf = (id: string) => worlds.get(id)!, defOf = (id: string) => content.rooms.get(id)!.def;
const drivesOf = (id: string, flags: string[]) => { const d = createRoomDrives(roomOf(id), defOf(id)); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return d; };
/** Schlüssel, die mit diesen Flags klingen dürfen, `only` nennt den Anfang */
const sounding = (id: string, only: string, ...flags: string[]) => { const d = drivesOf(id, flags); return Object.keys(roomOf(id).sounds).filter((k) => k.startsWith(only) && d.isOn("sounds", k)).sort(); };
const level = (name: string, from: number, to: number) => { const { rate, channels } = renderBlock(name); return rmsOf(channels.map((c) => c.subarray(Math.round(from * rate), Math.round(to * rate)))); };
/** Anteil der Leistung unter `hz` */
const deep = (name: string, hz: number) => { const { rate, channels: [x] } = renderBlock(name), all = rmsOf([x!]); return (rmsOf([filter(filter(x!.slice(), rate, "low", hz), rate, "low", hz)]) / all) ** 2; };

test("FA-E-36: Kapitel 1 nennt nur Klänge, die es gibt und die erklingen können", () => {
  const known = { cutscenes: [...content.cutscenes.keys()], animations: [...content.characters.values()].flatMap((c) => Object.keys((c as { animations?: object }).animations ?? {})), items: [...content.items.keys()] };
  for (const [id, room] of worlds) assert.deepEqual(checkCues(room, defOf(id), known), [], id);
  for (const id of ["bibliothek", "magazin", "lehrsaal"]) { const cues = planRoom(roomOf(id)); assert.ok(cues.hall && cues.floors.length && cues.loops.length, id); }
});

const LICHT = "k1.r04.licht";
test("FA-E-36: Jedes falsche Regal nimmt dem Leuchtstein seinen obersten Ton, mit dem Licht verstummt er", () => {
  const stone = (...flags: string[]) => sounding("magazin", "stein-", ...flags);
  assert.deepEqual(stone(LICHT), ["stein-grund", "stein-hell", "stein-mitte"]);
  // Jedes der elf falschen Regale zählt.
  const wrong = Object.keys(defOf("magazin").hotspots!).filter((h) => /^hotspot-regal-/.test(h) && h !== "hotspot-regal-g3").map((h) => `k1.r04.${h.slice(8)}`);
  assert.equal(wrong.length, 11);
  for (const shelf of wrong) assert.deepEqual(stone(LICHT, shelf), ["stein-grund", "stein-mitte"], shelf);
  for (const [i, shelf] of wrong.entries()) assert.deepEqual(stone(LICHT, shelf, wrong[(i + 1) % 11]!), ["stein-grund"], shelf);
  assert.deepEqual(stone(...wrong.slice(0, 3)), ["stein-erlischt"]);
  assert.deepEqual([sounding("magazin", "raumton", LICHT), sounding("magazin", "raumton")], [["raumton"], ["raumton-dunkel"]]);
});

test("FA-E-52: Bücherstapel knarren in jedem Gang gleich oft und gleich laut, aber nur bei Licht", () => {
  const { sounds, phases } = roomOf("magazin"), piles = ["a", "g", "h"].map((aisle) => `stapel-gang-${aisle}`), { rpm } = phases["klang-regale"]!;
  assert.deepEqual([sounding("magazin", "stapel-", LICHT), sounding("magazin", "stapel-")], [piles, []]);
  assert.equal(new Set(piles.map((key) => { const { sound, gain, phase, at } = sounds[key]!; return JSON.stringify([sound, gain, phase, at!.length]); })).size, 1, "Ein Gang fällt auf");
  // Sonst fielen zwei Geräusche der Regale zusammen und klängen wie eines.
  const times = Object.values(sounds).filter((s) => s.phase === "klang-regale").flatMap((s) => s.at!).sort((x, y) => x - y);
  for (const [i, t] of times.entries()) assert.ok((((times[i + 1] ?? times[0]! + 1) - t) * 60) / rpm > 10, `zu dicht nach ${t}`);
});

test("FA-E-36: Der Leuchtstein ist ein Ding: Sein Ton steht still und sinkt beim Verlöschen nicht ab", () => {
  for (const part of ["grund", "mitte", "hell"] as const) {
    // Ein Puls, ein Atem oder eine Schwebung hübe oder senkte eines der Achtel.
    const parts = Array.from({ length: 80 }, (_, i) => level(`leuchtstein-${part}`, i / 10, (i + 1) / 10));
    assert.ok(Math.max(...parts) / Math.min(...parts) < 1.02, `${part}: ${Math.min(...parts)} bis ${Math.max(...parts)}`);
  }
  let before = level("leuchtstein-erlischt", 0.1, 0.2);
  for (let s = 0.2; s < STONE_OUT - 0.11; s += 0.1) { const now = level("leuchtstein-erlischt", s, s + 0.1); assert.ok(now < before, `bei ${s.toFixed(1)} s wird er lauter`); before = now; }
  // Schwingungen zählen: Kurz vor dem Ende steht der tiefste Ton noch auf seiner Höhe.
  const { rate, channels: [x] } = renderBlock("leuchtstein-erlischt"), late = x!.subarray(Math.round(1.32 * rate), Math.round(1.44 * rate));
  const turns = late.reduce((n, v, i) => n + Number(i > 0 && v >= 0 && late[i - 1]! < 0), 0) / 0.12;
  assert.ok(Math.abs(turns - STONE.grund[0]) < 12, `${turns} Hz statt ${STONE.grund[0]}`);
});

test("FA-E-36: Der Schlag der Dunkelheit fällt mit dem Ende des Lichts zusammen und verklingt vor Vitas Satz", () => {
  const light = roomOf("magazin").signals["stein-leuchtet"]!.drives.find((d) => d.do === "light");
  assert.ok(light?.do === "light");
  assert.equal(light.offMs, STONE_OUT * 1000);
  assert.ok(level("leuchtstein-erlischt", STONE_OUT, STONE_OUT + 0.05) > 5 * level("leuchtstein-erlischt", STONE_OUT - 0.1, STONE_OUT - 0.01));
  const steps = content.cutscenes.get("r04-dunkel")!.steps, off = steps.findIndex((s) => s.type === "clearFlag"), pause = steps[off + 1]!;
  assert.ok(pause.type === "wait" && level("leuchtstein-erlischt", pause.ms / 1000, 2.3) < 0.01 * level("leuchtstein-erlischt", STONE_OUT, STONE_OUT + 0.1));
});

const R03 = ["zeit.s1w2", "k1.w2.freunde", "k1.r03.begonnen"], STIRS = [...R03, "k1.r03.dominae-haelt"];
/** Der Takt eines Schlüssels als Text wie im Gespräch: je Sekunde „Blubb“ oder „Pause“. Am Ende jeder Runde holt der Kessel eine Sekunde Luft. */
function rhythm(key: string): string {
  const { sounds, phases } = roomOf("lehrsaal"), { at, phase } = sounds[key]!, seconds = 60 / phases[phase!]!.rpm;
  const beats = Array.from({ length: seconds }, (_, i) => at!.some((x) => passed((i + 0.5) / seconds, (i + 1.5) / seconds, x)));
  assert.equal(beats.filter(Boolean).length, at!.length);
  assert.equal(beats.pop(), false, `${key}: ohne Luft am Ende laufen die Runden ineinander`);
  return beats.map((b) => (b ? "blubb" : "pause")).join(", ");
}
test("FA-E-36: Der Kessel schlägt in jeder Runde den Takt, den Vita mitzählt", () => {
  const { nodes } = content.dialogs.get("raetsel-r03-ruehren")!, flags = new Set(STIRS), wanted = ["blubb, blubb, pause", "blubb, pause, pause", "blubb, pause, blubb, blubb"];
  for (const [i, id] of ["start", "runde-2", "runde-3"].entries()) {
    const now = sounding("lehrsaal", "kessel-", ...flags).filter((k) => k.startsWith("kessel-takt") || k.startsWith("kessel-blubb"));
    assert.deepEqual(now, [`kessel-takt-${i + 1}`]);
    assert.equal(rhythm(now[0]!), wanted[i]);
    assert.ok(nodes[id]!.lines!.some((l) => l.text.toLowerCase().includes(wanted[i]!)), `${id}: Vita zählt einen anderen Takt`);
    // Jeder Weg in die nächste Runde stellt den Kessel um.
    const next = ["runde-2", "runde-3", undefined][i], ways = Object.values(nodes).flatMap((n) => n.options ?? []).filter((o) => o.next === next);
    assert.equal(ways.length, 3);
    if (i < 2) for (const o of ways) assert.ok(o.effects!.some((e) => e.type === "setFlag" && e.flag === `k1.r03.takt-${i + 2}`), `nach ${next} ohne neuen Takt`);
    flags.add(`k1.r03.takt-${i + 2}`);
  }
  assert.deepEqual(sounding("lehrsaal", "kessel-", ...STIRS, "k1.r03.gekocht"), []);
  assert.deepEqual(sounding("lehrsaal", "kessel-", ...R03), ["kessel-blubb"]);
});
test("FA-E-36: Unter dem Rühren liegt nichts, was den Takt verdeckt", () => {
  for (const name of ["kessel-blubb", "kessel-schlag"]) assert.ok(deep(name, BUBBLE_TOP) > 0.9, `${name}: ${deep(name, BUBBLE_TOP).toFixed(2)}`);
  for (const name of ["schaum-knistert", "schaum-steigt", "kessel-siedet"]) assert.ok(deep(name, BUBBLE_TOP) < 0.15, `${name}: ${deep(name, BUBBLE_TOP).toFixed(2)} unter ${BUBBLE_TOP} Hz`);
  const drives = drivesOf("lehrsaal", STIRS), { loops } = planRoom(roomOf("lehrsaal")), beat = roomOf("lehrsaal").sounds["kessel-takt-1"]!.gain * level("kessel-schlag", 0, 0.1);
  const rest = Math.hypot(...loops.filter((c) => drives.isOn("sounds", c.key)).map((c) => c.def.gain * c.block.level * Math.sqrt(deep(c.def.sound, BUBBLE_TOP))));
  assert.ok(beat > 4 * rest, `Blase ${beat.toFixed(4)}, der Rest darunter ${rest.toFixed(4)}`);
});
test("FA-E-36: Während Dominaes Hand leer bleibt, klingt im Lehrsaal nur der fertige Stein", () => {
  const drives = drivesOf("lehrsaal", [...STIRS, "k1.r03.gekocht", "k1.r03.stein", "k1.r03.still"]), { loops, timed } = planRoom(roomOf("lehrsaal"));
  assert.deepEqual([...loops, ...timed].filter((c) => drives.isOn("sounds", c.key)).map((c) => c.key), ["stein-steht"]);
});

test("FA-E-36: Blei fällt tot, Zinn im selben Takt blank, und im trüben Wasser rieselt Eisen", () => {
  for (const name of ["blei-klumpt", "zinn-blank"]) assert.ok(level(name, FALLS_AT, FALLS_AT + 0.03) > 3 * level(name, FALLS_AT - 0.05, FALLS_AT - 0.01), name);
  const rings = (name: string) => level(name, FALLS_AT + 0.25, FALLS_AT + 0.33) / level(name, FALLS_AT, FALLS_AT + 0.05);
  assert.ok(rings("blei-klumpt") < 0.01 && rings("zinn-blank") > 0.2, `${rings("blei-klumpt")}, ${rings("zinn-blank")}`);
  assert.ok(level("klaerwasser-truebt", GRAINS_AT, GRAINS_AT + 0.3) > 1.2 * level("klaerwasser-truebt", GRAINS_AT - 0.2, GRAINS_AT));
  // Abends am Vorführtisch tritt der Kessel zurück, sonst fiele das Blei in seine Blasen.
  assert.deepEqual(sounding("lehrsaal", "kessel-", "zeit.s1w2"), ["kessel-blubb-fern"]);
  assert.ok(roomOf("lehrsaal").sounds["kessel-blubb-fern"]!.gain * BLOCKS["kessel-blubb"]!.level < 0.3 * roomOf("lehrsaal").sounds["blei-klumpen"]!.gain * BLOCKS["blei-klumpt"]!.level);
  // Jeder der drei Fehlversuche klingt, auch wenn der vorige noch gemerkt ist.
  assert.deepEqual(sounding("lehrsaal", "blei-fehler", "k1.r02.fehler-1", "k1.r02.fehler-2"), ["blei-fehler-1", "blei-fehler-2"]);
});

test("FA-E-36: Im Magazin ist ein Schritt lauter als der Raum und der Stein zusammen, in der Bibliothek dämpft der Boden", () => {
  const loops = (id: string, ...flags: string[]) => { const d = drivesOf(id, flags); return Math.hypot(...planRoom(roomOf(id)).loops.filter((c) => d.isOn("sounds", c.key)).map((c) => c.def.gain * c.block.level)); };
  const step = (id: string) => { const { def } = planRoom(roomOf(id)).floors[0]!; return def.gain * BLOCKS[def.sound]!.level; };
  assert.ok(step("magazin") > 15 * loops("magazin", LICHT) && step("bibliothek") < step("magazin"));
  assert.ok(loops("magazin", LICHT) < loops("bibliothek") && loops("magazin") < 0.3 * loops("magazin", LICHT));
});

/** Zeitpunkte (s), zu denen in zwei Runden des Kessels eine große Blase klingt, und solche, zu denen eine sichtbare platzt. Gespielt wie im Spiel. */
function kettle(flags: string[]): { heard: number[]; seen: number[] } {
  const heard: number[] = [], seen: number[] = [], room = roomOf("lehrsaal"), d = createRoomDrives(room, defOf("lehrsaal"), ({ key }) => { if (key.startsWith("sounds.kessel-")) heard.push(d.time); });
  d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  const bubbles = [1, 2, 3].flatMap((round) => Object.values(room.motions).flatMap(({ node }) => (node.startsWith(`pivot:kesselblase-${round}-`) ? [{ node, part: `part:kesseltakt-${round}` }] : [])));
  assert.equal(bubbles.length, 6);
  // Das Platzen ist der Augenblick, von dem an die Kuppel wegsackt
  const height = () => new Map(bubbles.map(({ node }) => [node, d.offsets.get(node)?.y ?? 0])), up = new Set<string>();
  d.update(0);
  for (let before = height(); d.time < 10.5;) {
    d.update(0.01);
    for (const [node, y] of height()) { if (y > -0.011) up.add(node); if (up.has(node) && y < -0.0121 && y < before.get(node)!) { up.delete(node); if (d.shown.get(bubbles.find((b) => b.node === node)!.part)! > 0) seen.push(d.time); } }
    before = height();
  }
  return { heard, seen: seen.sort((a, b) => a - b) };
}
test("FA-E-36: Im Kessel platzt genau dann eine Blase, wenn man sie hört, in jeder Runde und auch davor und danach", () => {
  const T2 = "k1.r03.takt-2", T3 = "k1.r03.takt-3", rounds = { eins: STIRS, zwei: [...STIRS, T2], drei: [...STIRS, T2, T3] };
  const states: Record<string, string[]> = { ...rounds, "erste Woche": [], "Honor am Blei": ["zeit.s1w2"], "vor dem Rühren": R03, gekocht: [...STIRS, T2, T3, "k1.r03.gekocht"], still: [...STIRS, T2, T3, "k1.r03.gekocht", "k1.r03.still"], vorbei: [...STIRS, T2, T3, "k1.r03.gekocht", "k1.r03.vorbei"], abends: ["k1.w2.freunde", "k1.r09.begonnen"] };
  for (const [name, flags] of Object.entries(states)) {
    const { heard, seen } = kettle(flags);
    assert.equal(seen.length, heard.length, `${name}: ${seen.length} Blasen zu sehen, ${heard.length} zu hören`);
    for (const [i, t] of heard.entries()) assert.ok(Math.abs(t - seen[i]!) < 0.05, `${name}: gehört bei ${t.toFixed(2)} s, geplatzt bei ${seen[i]!.toFixed(2)} s`);
  }
  assert.deepEqual(Object.values(rounds).map((f) => kettle(f).heard.map((t) => Math.round(t))), [[1, 2, 5, 6, 9, 10], [1, 5, 9], [1, 3, 4, 6, 8, 9]]);
});

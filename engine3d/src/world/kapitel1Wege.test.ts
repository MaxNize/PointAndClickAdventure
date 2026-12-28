// Alle Wege durch Kapitel 1 (kapitel1/wege/*.json), ohne Browser: Jeder endet wie beschrieben. Ein neuer Weg braucht nur eine Datei.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays, unknownNames } from "../../tools/lib/ways.mjs";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel1!), WAYS = readWays(path.join(ROOT, "kapitel1/wege"));
const START = { room: "lehrgang", player: { x: 860, y: 330, facing: "left" } }, STEP = { do: "interact", target: "hotspot-bank", verb: "look" };
const failureOf = (way: object) => playWay(game, { schemaVersion: 1, steps: [STEP], ...way }).failure;

test("FA-E-50: Jeder Weg durch Kapitel 1 endet wie beschrieben", async (t) => {
  assert.ok(WAYS.length >= 2);
  for (const { name, way } of WAYS) await t.test(name, () => {
    const { failure, errors } = playWay(game, way);
    assert.deepEqual([failure ?? null, errors], [null, []]);
  });
});

test("FA-E-50: Auf jedem Weg gilt nach jedem Schritt höchstens eine Zeit", () => {
  const out: string[] = [];
  for (const { name, way } of WAYS) playWay(game, way, ({ flags }, step) => {
    const times = flags.filter((f) => f.startsWith("zeit."));
    if (times.length > 1) out.push(`${name}, Schritt ${step + 1}: ${times.join(", ")}`);
  });
  assert.deepEqual(out, []);
});

test("FA-E-52: Ein Weg, der mitten im Kapitel beginnt, nennt das Flag der Schicht", () => {
  // Ohne es gälten in den Räumen des Prologs dessen Einträge.
  const without = ({ way }: (typeof WAYS)[number]) => way.from && !way.from.flags?.includes(game.layer!.since);
  assert.deepEqual(WAYS.filter(without).map(({ name }) => name), []);
  assert.ok(WAYS.some(({ way }) => way.from), "sonst prüft die Zeile darüber nichts");
});

type Hour = "Tag" | "Abend";
/**
 * Stunde je Zeit. Die Woche nennt `zeit.*`, die Stunde `tag.abend`, daran hängt das Licht in Zimmer und Korridor. Neue Zeit: hier
 * eintragen. `undefined`: Sie wechselt gerade, dann gilt beides.
 */
const HOURS: Record<string, (has: (flag: string) => boolean) => Hour | undefined> = {
  "zeit.s1w1": () => "Tag",
  "zeit.s1w1-techniken": () => "Tag",
  // Abends zeigt Honor sein Blei, am nächsten Tag kommt das Projekt. Es ist wieder Abend, wenn der Leuchtstein in der Vitrine steht.
  "zeit.s1w2": (has) => {
    if (has("k1.r03.vorbei")) return has("k1.w2.vitrine") ? "Abend" : undefined;
    return !has("k1.w2.begonnen") || has("k1.w2.freunde") ? "Tag" : has("k1.r02.vorbei") ? undefined : "Abend";
  },
  "zeit.s1w4": () => "Tag",
  "zeit.s1w6": () => "Tag",
  "zeit.s1w19": () => "Tag",
  // Mittags gibt es die Noten, über die Treppe wird es Abend.
  "zeit.s1w20": (has) => (has("k1.w20.abend") ? "Abend" : "Tag"),
  "zeit.s1w20-morgen": () => "Tag",
  "zeit.s2w1": () => "Tag",
  "zeit.s2w3": () => "Tag",
  "zeit.s2w5": () => "Tag",
  "zeit.s2w10": () => "Tag",
  // Tagsüber Plakettenkunde. Das Fest in Woche 20 läuft unter derselben Zeit mit `k1.s2.w20`.
  "zeit.s2w14": (has) => (has("k1.s2.w20") ? "Abend" : has("k1.s2.w14-vorbei") ? undefined : "Tag"),
};

test("FA-E-54: `tag.abend` passt nach jedem Zeitsprung, die Lampe im Zimmer ist nur abends gelöscht", () => {
  const out = new Set<string>(), seen = new Set<string>();
  for (const { name, way } of WAYS) playWay(game, way, ({ flags }) => {
    const time = flags.find((f) => f.startsWith("zeit.")), now: Hour = flags.includes("tag.abend") ? "Abend" : "Tag", hour = time && HOURS[time];
    if (time === undefined) return;
    if (!hour) { out.add(`${time} fehlt in HOURS`); return; }
    const right = hour((f) => flags.includes(f));
    seen.add(`${time} ${right ?? "wechselt"}`);
    if (right !== undefined && right !== now) out.add(`${name}, ${time}: ${now} statt ${right}`);
    if (now === "Tag" && flags.includes("zimmer.lampe-aus")) out.add(`${name}, ${time}: zimmer.lampe-aus am Tag`);
  });
  assert.deepEqual([...out], []);
  assert.deepEqual(Object.keys(HOURS).filter((time) => ![...seen].some((s) => s.startsWith(`${time} `))), [], "jede Zeit kommt auf einem Weg vor");
  assert.ok(seen.has("zeit.s1w2 Abend"), "ein Abend ist dabei, sonst prüft das nur den Tag");
});

test("FA-E-50: Ein Weg mit unbekanntem Flag in `expect` fällt auf", () => {
  assert.deepEqual(WAYS.flatMap(({ name, way }) => unknownNames(game, way).map((u) => `${name}: ${u}`)), []);
  assert.deepEqual(unknownNames(game, { from: { flags: ["a.b"] }, expect: { flags: ["vorlesung.vorbei", "c.d"], items: ["e"], without: ["lehrgang.betreten", "f"] } }), [
    "Flag „a.b“ setzt niemand", "Flag „c.d“ setzt niemand", "Gegenstand „e“ gibt es nicht", "„f“ ist weder Flag noch Gegenstand",
  ]);
});

test("FA-E-50: Ein Weg beginnt dort, wo `from` steht, und jede Abweichung hat einen Code", () => {
  const good = { from: { ...START, flags: ["vorlesung.vorbei"] }, expect: { flags: ["vorlesung.vorbei"], without: ["lehrgang.betreten"], ended: false } };
  assert.equal(failureOf(good), undefined);
  assert.equal(failureOf({ ...good, steps: [STEP, { do: "wait", ms: 60_000 }] }), undefined);
  const bad: Array<[object, string]> = [
    [{ expect: {} }, "way.invalid"],
    [{ expect: { ended: false }, form: 1 }, "way.invalid"],
    [{ from: { ...START, room: "keller" }, expect: { ended: false } }, "way.from-invalid"],
    [{ from: { ...START, player: { x: 5, y: 5, facing: "left" } }, expect: { ended: false } }, "way.from-invalid"],
    [{ steps: [{ do: "wait" }], expect: { ended: false } }, "way.step-invalid"],
    [{ steps: [{ do: "tanzen" }], expect: { ended: false } }, "way.step-invalid"],
    [{ steps: [{ do: "choose", option: "nie" }], expect: { ended: false } }, "way.step-invalid"],
    [{ expect: { ended: true } }, "way.unexpected"],
    [{ expect: { flags: ["vorlesung.vorbei"] } }, "way.unexpected"],
    [{ expect: { items: ["nichts"] } }, "way.unexpected"],
    [{ expect: { without: ["lehrgang.betreten"] } }, "way.unexpected"],
  ];
  assert.deepEqual(bad.map(([way]) => failureOf(way)?.code), bad.map(([, code]) => code));
});

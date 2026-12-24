// Vita im Inhalt: als Gast bei Lio und als Spielfigur. Gespielt wird mit dem Kern der Engine, ohne Browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { validateContent } from "@engine/core/content/validate.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { DEFAULTS, settle, toCommand } from "../../../tools/content/demoPlay.mjs";
import { readContent } from "../../../tools/content/readContent.mjs";
import { playerFiles, withVariant } from "../../src/demo/variants.ts";
import { ROOT } from "../lib/alias.mjs";
import { compareTrees, DeriveError, readTree } from "./derive.mjs";
import { deriveVariants, readVariantSteps } from "./variants.mjs";

const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const { files } = readContent(path.join(ROOT, "content3d"));
const vita = read("spielfigur3d/vita.json"), withoutGuest = read("spielfigur3d/lio-ohne-gast.json");
const VERSIONS = { "Lio mit Gast": files, "Lio ohne Gast": withVariant(files, withoutGuest), Vita: withVariant(files, vita) };
const PATHS = { Hauptweg: read("content3d/walkthrough.json").steps, Nebenweg: read("tools/content3d/nebenweg.json").steps };
const SEALS = ["item.galerie.siegel.taken", "siegel.werkstatt", "siegel.buehne", "siegel.maschinenraum"];
const GREETING = "Hallo! Wolle, Messing, ein Tropfen Öl. Du musst der Volontär sein.";

/** Neue Sätze aus spielfigur-vita.json, bewusst noch einmal abgeschrieben */
const FOR_VITA = [
  "Kassandra Kolben, Kuratorin. Sie sind die neue Volontärin.",
  "Vita. Und Sie sind Kupfer und Tinte. Was mache ich hier?",
  "Nur für Personal, junge Dame. Den Schlüssel hat Hubert. Die schlechte Laune auch.",
  "„Maschinenraum. Nur für Personal.“ Volontärinnen sind fast Personal. Fast.",
  "Meine Kanne! Na gut, Mädchen. Der Maschinenraum ist offen. Fass nichts an. Oder fass alles an, ist mir auch egal.",
  "Kupfer und Tinte, dazu ein Bleistift im Haar. Eindeutig Frau Kolben. Keine Zeit.",
  "Besenstroh und Bohnerwachs. Das ist Hubert, der Hausmeister. Er fegt, als hätte der Boden ihm etwas getan.",
  "Er dreht den Kopf nach jedem, der vorbeigeht. Innen hohl, nur eine Gussform.",
  "Ein Fass voll Funkenpulver. Kohle, Schwefel, Salpeter. Es knistert, als wüsste es mehr Alchemie als ich.",
  "Die Siegelpresse stampft im Takt und sprüht Funken. Ein Raumteil mit Animation, sagt Frau Kolben. Ich sage: glückliches Eisen.",
  "Ein Kessel, der vor sich hin glüht. Mein eigener Kolben ist handlicher, aber er pfeift nicht.",
  "Ich wasche mir die Hände. Erste Regel im Labor, zweite Regel beim Klicken.",
];

/** Alle Texte des Inhalts mit Fundstelle, ohne die Zeichnungen */
function texts(node, at = "", out = new Map()) {
  if (typeof node === "string") { if (at.endsWith(".text") || at.endsWith(".name")) out.set(at, node); }
  else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) texts(v, `${at}.${k}`, out);
  return out;
}

/** Laufzeit, die alles Gesagte und alle Fehler mitschreibt. `flags`: Beginn mitten im Spiel, ohne Vorspann. */
function start(content, flags) {
  const { content: index, errors } = validateContent(content);
  assert.deepEqual(errors, []);
  const rt = createRuntime(index, { room: "foyer", spawn: "start" }), log = [];
  rt.events.on("say", (e) => log.push(`${e.actor}: ${e.text}`));
  rt.events.on("flagChanged", (e) => log.push(`${e.flag} ${rt.state.flags.has(e.flag) ? "an" : "aus"}`));
  rt.events.on("error", (e) => log.push(`Fehler ${e.code}`));
  for (const f of flags ?? []) rt.setFlag(f);
  rt.start();
  const rest = () => assert.ok(settle(rt, DEFAULTS), "kommt nicht zur Ruhe");
  rest();
  return { rt, log, run(step) { const r = rt.dispatch(toCommand(step).command); if (r.ok) rest(); return r; } };
}
const said = (log, text) => log.filter((l) => l.endsWith(`: ${text}`)).length;

test("FA-E-31: Vita: spielfigur3d/ entspricht einem frischen Lauf, falsches „alt“ und „wo“ brechen ab", () => {
  const own = readTree(path.join(ROOT, "content3d")), steps = readVariantSteps(ROOT);
  assert.deepEqual(compareTrees(deriveVariants(own, steps), readTree(path.join(ROOT, "spielfigur3d"))), []);
  const broken = (change) => { const copy = structuredClone(steps); change(copy); return () => deriveVariants(own, copy); };
  const code = (c) => (e) => e instanceof DeriveError && e.code === c;
  assert.throws(broken((s) => (s["spielfigur-vita"].ersetzen[1].alt += "x")), code("variant.alt-mismatch"));
  assert.throws(broken((s) => (s["ohne-gast"].entfernen[0].wo.character = "kolben")), code("variant.alt-mismatch"));
  assert.throws(broken((s) => s["ohne-gast"].dateien.push("dialogs/keiner.json")), code("variant.file-missing"));
});

test("FA-E-31: Vita: genau die freigegebenen zwölf Texte unterscheiden ihre Fassung, und nur dort stehen sie", () => {
  const [lio, own] = [texts(VERSIONS["Lio ohne Gast"]), texts(VERSIONS.Vita)];
  assert.deepEqual([...own.keys()], [...lio.keys()]);
  assert.deepEqual([...own].filter(([at, t]) => lio.get(at) !== t).map(([, t]) => t).sort(), [...FOR_VITA].sort());
  const guest = new Set(texts(files).values());
  for (const t of FOR_VITA) assert.ok(!guest.has(t), `steht auch bei Lio: ${t}`);
});

test("FA-E-31: Vita: niemand nennt sie Lio oder Volontär, und sie trifft sich nicht selbst", () => {
  assert.equal(VERSIONS.Vita["content/game.json"].player, "vita");
  for (const [at, t] of texts(VERSIONS.Vita)) if (!at.includes("characters/lio/")) assert.doesNotMatch(t, /\bLio\b|Volontär(?!in)|junger Mann|Junge\b/, at);
  for (const [name, f] of Object.entries(VERSIONS)) {
    const guests = Object.entries(f).filter(([k]) => k.includes("/rooms/") && k.endsWith(".json")).flatMap(([, r]) => r.characters ?? []).filter((c) => c.character === "vita");
    assert.equal(guests.length, name === "Lio mit Gast" ? 1 : 0, name);
    if (!guests.length) assert.doesNotMatch(JSON.stringify(Object.entries(f).filter(([k]) => /rooms|dialogs|cutscenes/.test(k) && k.endsWith(".json"))), /"vita"|foyer\.vita/, name);
  }
});

test("FA-E-31: Vita: kein Satz über Gesichter oder ihre Gesichtsblindheit", () => {
  const news = [...texts(files), ...texts(VERSIONS.Vita)].filter(([at, t]) => at.includes("vita") || FOR_VITA.includes(t));
  assert.ok(news.length > FOR_VITA.length);
  for (const [at, t] of news) assert.doesNotMatch(t, /gesicht/i, at);
});

for (const [name, f] of Object.entries(VERSIONS)) for (const [way, steps] of Object.entries(PATHS))
  test(`FA-E-31: Vita: ${way} läuft in der Fassung „${name}“ bis zum Ende`, () => {
    const { rt, log, run } = start(f);
    for (const [i, step] of steps.entries()) { const r = run(step); assert.ok(r.ok, `Schritt ${i + 1}: ${r.error?.code}`); }
    assert.equal(rt.state.ended, true);
    assert.deepEqual(log.filter((l) => l.startsWith("Fehler")), way === "Hauptweg" ? ["Fehler inventory.quest-limit"] : []);
    const guest = name === "Lio mit Gast";
    assert.equal(said(log, GREETING), guest ? 1 : 0);
    assert.deepEqual(log.filter((l) => l.startsWith("foyer.vita-jubelt")), guest ? ["foyer.vita-jubelt an", "foyer.vita-jubelt aus"] : []);
    assert.equal(said(log, FOR_VITA[1]), name === "Vita" ? 1 : 0);
  });

test("FA-E-31: Vita als Gast: erst mit einem Siegel da, winkt und grüßt genau einmal", () => {
  assert.equal(start(files, ["foyer.intro-gesehen"]).run({ do: "interact", target: "vita", verb: "talk" }).ok, false);
  for (const seal of SEALS) assert.equal(said(start(files, ["foyer.intro-gesehen", seal]).log, GREETING), 1, seal);
  const { log, run } = start(files, ["foyer.intro-gesehen", SEALS[0]]);
  for (const target of ["hotspot-tuer-werkstatt", "hotspot-tuer-foyer"]) assert.ok(run({ do: "exit", target }).ok);
  assert.equal(said(log, GREETING), 1);
});

test("FA-E-31: Vita als Gast: das Gespräch erreicht jede Antwort, „alle vier Siegel“ erst mit vier", () => {
  const dialog = files["content/dialogs/vita-foyer.json"];
  for (const seals of [1, 3, 4]) {
    const { rt, log, run } = start(files, ["foyer.intro-gesehen", ...SEALS.slice(0, seals)]);
    assert.ok(run({ do: "interact", target: "vita", verb: "talk" }).ok);
    for (const option of ["wer", "wolle", "kolben", "alle-vier", "wer"]) assert.equal(run({ do: "choose", option }).ok, option !== "alle-vier" || seals === 4, `${option} mit ${seals} Siegeln`);
    assert.ok(run({ do: "choose", option: "tschuess" }).ok);
    assert.equal(rt.state.dialog, undefined);
    for (const [node, { lines }] of Object.entries(dialog.nodes)) for (const { text } of lines) assert.equal(said(log, text) > 0, node !== "alle-vier" || seals === 4, text);
    assert.equal(said(log, "Bis später, Wolle und Messing."), 1);
  }
});

test("FA-E-31: Vita als Gast: sie antwortet auf jeden Gegenstand selbst, ohne zu siezen", () => {
  const { give } = files["content/rooms/foyer/room.json"].characters.find((c) => c.character === "vita");
  const items = Object.keys(files).flatMap((k) => /^content\/items\/([^/]+)\/item\.json$/.exec(k)?.[1] ?? []);
  assert.deepEqual(Object.keys(give).sort(), items.sort());
  for (const [item, [effect]] of Object.entries(give)) assert.ok(effect.speaker === "vita" && !/\bSie\b|\bIhr/.test(effect.text), item);
});

test("FA-E-31: Vita: ohne ihr Modell lädt Lios Spiel ohne Gast, mit Modell mit ihr", () => {
  const room = (hasVita) => playerFiles(files, { vita, withoutGuest }, hasVita).lio["content/rooms/foyer/room.json"].characters.map((c) => c.character);
  assert.deepEqual([room(false), room(true)], [["kolben"], ["kolben", "vita"]]);
  assert.throws(() => withVariant(files, { "rooms/keller/room.json": {} }), /variant\.file-missing/);
});

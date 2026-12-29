// Tests zum Demo-Inhaltspaket (FA-DEV-16). Akzeptanzkriterium: Validator meldet für demo/ 0 Fehler; im Schema
// vorhandene, in demo/ fehlende Effekt-Typen, Bedingungstypen und Verben: 0; der Lösungsweg demo/walkthrough.json endet
// ohne Browser mit endGame, unerwartete Laufzeitfehler: 0. Dazu Start-Skript und Abspieler gegen e2e/fixtures/content.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { condition } from "../../src/engine/core/schema/condition.ts";
import { effect, EFFECT_TYPES } from "../../src/engine/core/schema/effect.ts";
import { ITEM_TYPES } from "../../src/engine/core/schema/item.ts";
import { VERBS } from "../../src/engine/core/interaction/targets.ts";
import { repoRoot } from "../check/docs/lib.mjs";
import { CONTENT_DIR, demoEnv, OUT_DIR, parseArgs, VITE_BIN, viteArgs } from "./demo.mjs";
import { playContentDir, playWalkthrough, WALKTHROUGH_FILE } from "./demoPlay.mjs";
import { readContent } from "./readContent.mjs";
import { validateDir } from "./validate.mjs";

const ROOT = repoRoot();
const DEMO = path.join(ROOT, "demo");
const FIXTURE = path.join(ROOT, "e2e", "fixtures", "content");

/**
 * Erwartete Laufzeitfehler beim Durchspielen der Demo, in dieser Reihenfolge. Jeder weitere ist unerwartet.
 * `inventory.quest-limit`: der absichtliche vierte Klick auf den Zahnrad-Spender (zahnrad, maxCount 3, FA-G-07).
 */
const EXPECTED_DEMO_ERRORS = ["inventory.quest-limit"];

// --- Abdeckung: alle Inhaltsdateien von demo/ als JSON durchlaufen, ohne den Lösungsweg ---

/** JSON-Inhalte von demo/ ohne walkthrough.json (dessen `verb`-Felder würden die Abdeckung verfälschen). */
function demoJson() {
  const { files } = readContent(DEMO);
  return Object.entries(files).filter(([file, v]) => file.endsWith(".json") && file !== WALKTHROUGH_FILE && typeof v === "object");
}

/** Jedes Objekt in `value`, auch verschachtelt in Listen und Objekten. */
function* objects(value) {
  if (Array.isArray(value)) for (const v of value) yield* objects(v);
  else if (value && typeof value === "object") {
    yield value;
    for (const v of Object.values(value)) yield* objects(v);
  }
}

const allObjects = () => demoJson().flatMap(([, v]) => [...objects(v)]);
const missing = (expected, found) => expected.filter((x) => !found.has(x));

/** Effekt-Typen in demo/: jedes Objekt, das als Effekt dem Schema genügt. */
const effectTypesInDemo = () => new Set(allObjects().filter((o) => effect.safeParse(o).success).map((o) => o.type));

/** Bedingungstypen aus dem Zod-Schema: je Variante der Union ihr einziger Schlüssel (flag, hasItem, not, all, any). */
function conditionTypesFromSchema() {
  const variants = condition.unwrap().options.map((o) => Object.keys(o.shape));
  for (const keys of variants) assert.equal(keys.length, 1, `Bedingungsvariante mit mehr als einem Schlüssel: ${keys}`);
  return variants.map(([key]) => key);
}

/** Bedingungstypen in demo/: jedes Objekt, das als Bedingung dem Schema genügt (verschachtelte zählen mit). */
const conditionTypesInDemo = () => new Set(allObjects().filter((o) => condition.safeParse(o).success).map((o) => Object.keys(o)[0]));

/** Verben in demo/: Schlüssel jedes `verbs`-Objekts (Hotspots, Figuren, Gegenstände). */
const verbsInDemo = () => new Set(allObjects().flatMap((o) => (o.verbs && typeof o.verbs === "object" ? Object.keys(o.verbs) : [])));

/** Gegenstandstypen in demo/: `type` aus items/<id>/item.json. */
const itemTypesInDemo = () => new Set(demoJson().filter(([f]) => /^content\/items\/[^/]+\/item\.json$/.test(f)).map(([, v]) => v.type));

test("FA-DEV-16: der Validator meldet für demo/ 0 Fehler bei mehr als 0 Dateien", () => {
  const { errors, count } = validateDir(DEMO);
  assert.deepEqual(errors.map((e) => `${e.code} ${e.file} ${e.message}`), []);
  assert.ok(count > 0, "demo/ enthält keine Inhaltsdateien");
});

test("FA-DEV-16: jeder Effekt-Typ des Schemas kommt in demo/ vor", () => {
  assert.ok(EFFECT_TYPES.length > 0, "keine Effekt-Typen aus dem Schema abgeleitet");
  assert.deepEqual(missing(EFFECT_TYPES, effectTypesInDemo()), []);
});

test("FA-DEV-16: jeder Bedingungstyp des Schemas kommt in demo/ vor", () => {
  const types = conditionTypesFromSchema();
  assert.ok(types.length > 0, "keine Bedingungstypen aus dem Schema abgeleitet");
  assert.deepEqual(missing(types, conditionTypesInDemo()), []);
});

test("FA-DEV-16: jedes Verb aus VERBS kommt in demo/ vor", () => {
  assert.ok(VERBS.length > 0, "keine Verben abgeleitet");
  assert.deepEqual(missing(VERBS, verbsInDemo()), []);
});

test("FA-DEV-16: jeder Gegenstandstyp kommt in demo/ vor", () => {
  assert.ok(ITEM_TYPES.length > 0, "keine Gegenstandstypen abgeleitet");
  assert.deepEqual(missing(ITEM_TYPES, itemTypesInDemo()), []);
});

test("FA-DEV-16: der Lösungsweg demo/walkthrough.json endet ohne Browser mit endGame, nur erwartete Laufzeitfehler", () => {
  const r = playContentDir(DEMO);
  assert.equal(r.failure, undefined, r.failure && `${r.failure.code} ${r.failure.message}`);
  assert.equal(r.ended, true);
  assert.deepEqual(r.errors.map((e) => e.code), EXPECTED_DEMO_ERRORS, JSON.stringify(r.errors, null, 2));
});

test("FA-E-65: die Sanduhr am Museumsschild läuft ab, wenn ein Weg darauf wartet, und lässt sich vorher anhalten", () => {
  const { files } = readContent(DEMO), turn = { do: "interact", target: "hotspot-schild-dinge", verb: "use" }, wait = { do: "wait", ms: 11_000 };
  const clock = (...more) => {
    const { state, errors, failure } = playWalkthrough(files, { schemaVersion: 1, steps: [{ do: "exit", target: "hotspot-tuer-werkstatt" }, turn, ...more] });
    assert.deepEqual([failure.code, errors], ["walkthrough.unsolvable", []]); // Es fehlt nur das Ende des Spiels.
    return ["on", "10"].filter((name) => state.flags.includes(`clock.schild.${name}`));
  };
  assert.deepEqual([clock(), clock(wait), clock(turn, wait)], [["on"], ["10"], []]);
});

// --- Start-Skript ---

test("FA-DEV-16: viteArgs bildet dev, build und preview ab und reicht weitere Argumente durch", () => {
  assert.deepEqual(viteArgs(), []);
  assert.deepEqual(viteArgs("dev", ["--port", "5174"]), ["--port", "5174"]);
  assert.deepEqual(viteArgs("build"), ["build", "--outDir", "dist/demo"]);
  assert.deepEqual(viteArgs("preview", ["--port", "4174"]), ["preview", "--outDir", "dist/demo", "--port", "4174"]);
  assert.equal(OUT_DIR, "dist/demo");
  assert.throws(() => viteArgs("buld"), (e) => e.code === "demo.mode-unknown" && /buld/.test(e.message));
});

test("FA-DEV-16: parseArgs nimmt dev als Vorgabe, auch mit einer Option vorne", () => {
  assert.deepEqual(parseArgs([]), { mode: "dev", rest: [] });
  assert.deepEqual(parseArgs(["--host"]), { mode: "dev", rest: ["--host"] });
  assert.deepEqual(parseArgs(["build", "--emptyOutDir"]), { mode: "build", rest: ["--emptyOutDir"] });
});

test("FA-DEV-16: das Start-Skript setzt CONTENT_DIR=demo und startet Vite über Node", () => {
  assert.equal(CONTENT_DIR, "demo");
  const env = demoEnv({ PATH: "x", CONTENT_DIR: "content" });
  assert.deepEqual(env, { PATH: "x", CONTENT_DIR: "demo" });
  assert.ok(fs.existsSync(VITE_BIN), `Vite fehlt unter ${VITE_BIN}`);
});

// --- Abspieler gegen die Fixtures, unabhängig vom Demo-Inhalt ---

const fixture = () => structuredClone(readContent(FIXTURE).files);
const TESTRAUM = "content/rooms/testraum/room.json";
const walkthrough = (steps) => ({ schemaVersion: 1, steps });

/** Fixtures, bei denen „Benutzen“ an der Kiste `effects` ausführt. */
function withKisteUse(effects) {
  const files = fixture();
  files[TESTRAUM].hotspots["hotspot-kiste"].verbs.use = effects;
  return files;
}

test("FA-DEV-16: Abspieler spielt Dialog, Nehmen, Ansehen, Anwenden, Laufen und Ausgänge bis endGame", () => {
  const files = withKisteUse([{ type: "say", text: "Das war’s." }, { type: "endGame" }]);
  const r = playWalkthrough(files, walkthrough([
    { do: "interact", target: "figur-b", verb: "talk" },
    { do: "choose", option: "frage" },
    { do: "choose", option: "danke" },
    { do: "interact", target: "kugel", verb: "take" },
    { do: "inspect", item: "kugel" },
    { do: "useItem", item: "kugel", target: "hotspot-kiste" },
    { do: "walkTo", x: 900, y: 900 },
    { do: "exit", target: "hotspot-ausgang" },
    { do: "exit", target: "hotspot-ausgang" },
    { do: "interact", target: "hotspot-kiste", verb: "use", checkpoint: "ende" },
  ]));
  assert.equal(r.failure, undefined, r.failure?.message);
  assert.equal(r.ended, true);
  assert.deepEqual(r.errors, []);
  assert.equal(r.state.room, "testraum");
  for (const f of ["mit-figur-b-geredet", "kugel-in-kiste", "nebenraum-betreten", "item.testraum.kugel.taken"])
    assert.ok(r.state.flags.includes(f), `Flag ${f} fehlt: ${r.state.flags}`);
});

test("FA-DEV-16: Abspieler kombiniert zwei Gegenstände", () => {
  const files = withKisteUse([{ type: "addItem", item: "trank" }]);
  files[TESTRAUM].hotspots["hotspot-kiste"].verbs.open = [{ type: "if", cond: { flag: "kugel-blau" }, then: [{ type: "endGame" }] }];
  const r = playWalkthrough(files, walkthrough([
    { do: "interact", target: "kugel", verb: "take" },
    { do: "interact", target: "hotspot-kiste", verb: "use" },
    { do: "combine", a: "trank", b: "kugel" },
    { do: "interact", target: "hotspot-kiste", verb: "open" },
  ]));
  assert.equal(r.failure, undefined, r.failure?.message);
  assert.equal(r.ended, true);
});

test("FA-DEV-16: Abspieler sammelt Laufzeitfehler aus Effekten und spielt weiter", () => {
  const files = withKisteUse([{ type: "addItem", item: "kugel" }, { type: "addItem", item: "kugel" }, { type: "endGame" }]);
  const r = playWalkthrough(files, walkthrough([{ do: "interact", target: "hotspot-kiste", verb: "use" }]));
  assert.equal(r.failure, undefined, r.failure?.message);
  assert.equal(r.ended, true);
  assert.deepEqual(r.errors.map((e) => e.code), ["inventory.quest-limit"]);
});

test("FA-DEV-16: skip direkt nach einem Schritt spult die laufende Zwischensequenz vor", () => {
  const files = withKisteUse([{ type: "startCutscene", cutscene: "nebenraum-sequenz" }, { type: "endGame" }]);
  const steps = [{ do: "interact", target: "hotspot-kiste", verb: "use" }];
  const ohne = playWalkthrough(files, walkthrough(steps), { maxStepMs: 4000 });
  assert.equal(ohne.failure?.code, "walkthrough.step-stuck", "ohne skip sollte die Sequenz länger als 4 s dauern");
  const r = playWalkthrough(files, walkthrough([...steps, { do: "skip" }]), { maxStepMs: 4000 });
  assert.equal(r.failure, undefined, r.failure?.message);
  assert.equal(r.ended, true);
  assert.ok(r.state.flags.includes("nebenraum-sequenz-gesehen"));
});

test("FA-DEV-16: hängt ein Schritt, meldet der Abspieler walkthrough.step-stuck mit Schritt und Grund", () => {
  const files = withKisteUse([{ type: "wait", ms: 600_000 }, { type: "endGame" }]);
  const r = playWalkthrough(files, walkthrough([
    { do: "interact", target: "hotspot-kiste", verb: "open" },
    { do: "interact", target: "hotspot-kiste", verb: "use" },
  ]), { maxStepMs: 10_000 });
  assert.equal(r.failure.code, "walkthrough.step-stuck");
  assert.equal(r.failure.step, 1);
  assert.match(r.failure.message, /^Schritt 2 \{"do":"interact","target":"hotspot-kiste","verb":"use"\} kommt nach 10000 ms/);
  assert.match(r.failure.message, /ein Effekt wartet/);
  assert.equal(r.ended, false);
});

test("FA-DEV-16: hängt schon das onEnter des Startraums, meldet der Abspieler den Start", () => {
  const files = fixture();
  files[TESTRAUM].onEnter.push({ type: "wait", ms: 600_000 });
  const r = playWalkthrough(files, walkthrough([]), { maxStepMs: 1000 });
  assert.equal(r.failure.code, "walkthrough.step-stuck");
  assert.equal(r.failure.step, -1);
  assert.match(r.failure.message, /^Start \(onEnter des Startraums\)/);
});

test("FA-DEV-16: abgelehnter Befehl und unbekannter Schritt melden walkthrough.step-invalid", () => {
  const r = playWalkthrough(fixture(), walkthrough([
    { do: "interact", target: "hotspot-kiste", verb: "look" },
    { do: "interact", target: "hotspot-gibtsnicht", verb: "look" },
  ]));
  assert.equal(r.failure.code, "walkthrough.step-invalid");
  assert.equal(r.failure.step, 1);
  assert.match(r.failure.message, /^Schritt 2 .* abgelehnt: [a-z]+\.[a-z-]+ /);
  assert.equal(r.errors.length, 1, "der abgelehnte Befehl steht auch in der Fehlerliste");
  const craft = playWalkthrough(fixture(), walkthrough([{ do: "craft", recipe: "x" }]));
  assert.equal(craft.failure.code, "walkthrough.step-invalid");
  assert.match(craft.failure.message, /recipe\.unknown/, "craft hat einen Befehl (FA-G-01), das Rezept fehlt");
  for (const step of [{ do: "fliegen" }, {}]) {
    const u = playWalkthrough(fixture(), walkthrough([step]));
    assert.equal(u.failure.code, "walkthrough.step-invalid", JSON.stringify(step));
    assert.match(u.failure.message, /Erlaubt: interact, exit/);
  }
});

test("FA-G-01: der Abspieler stellt mit craft her, sobald der Meilenstein gesetzt ist", () => {
  const files = fixture();
  files["content/recipes/trank.json"] = {
    schemaVersion: 1, id: "trank", name: "Trank", result: "trank", unlockedBy: "kiste-offen", ingredients: ["Wasser"], summary: "Löscht den Durst.", page: 1,
  };
  const craft = { do: "craft", recipe: "trank" }, open = { do: "interact", target: "hotspot-kiste", verb: "open" };
  const count = (r) => r.state.inventory.trank ?? 0;
  const early = playWalkthrough(files, walkthrough([craft]));
  assert.match(early.failure.message, /recipe\.locked/);
  assert.equal(count(playWalkthrough(files, walkthrough([open, craft]))) - count(playWalkthrough(files, walkthrough([open]))), 1);
});

test("FA-DEV-16: ohne endGame nach dem letzten Schritt meldet der Abspieler walkthrough.unsolvable", () => {
  const r = playWalkthrough(fixture(), walkthrough([{ do: "interact", target: "hotspot-kiste", verb: "open" }]));
  assert.equal(r.failure.code, "walkthrough.unsolvable");
  assert.equal(r.ended, false);
  assert.ok(r.state.flags.includes("kiste-offen"));
});

test("FA-DEV-16: fehlender, ungültiger Lösungsweg und fehlender Startraum haben eigene Fehlercodes", () => {
  assert.equal(playContentDir(FIXTURE).failure.code, "walkthrough.missing");
  assert.equal(playWalkthrough(fixture(), { steps: [] }).failure.code, "walkthrough.invalid");
  assert.equal(playWalkthrough(fixture(), { schemaVersion: 1 }).failure.code, "walkthrough.invalid");
  const files = fixture();
  delete files["content/game.json"];
  assert.equal(playWalkthrough(files, walkthrough([])).failure.code, "walkthrough.content-invalid");
});

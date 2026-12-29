// Ersatznamen (FA-E-48): Vita nennt Fremde nach ihrem Material, bis sie sich vorstellen. Das Leuchten der Figur folgt demselben Flag.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { displayName } from "@engine/core/interaction/displayName.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { Effect } from "@engine/core/schema/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { gameNamed, GAMES, stackOf } from "../../tools/lib/games.mjs";
import { bindSpeech3D } from "../ui/bindSpeech3D.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import { loadGame } from "./loadGame.ts";

const games = Object.entries(GAMES).map(([id, dirs]) => ({ id, folders: stackOf(gameNamed(id)).map((g) => g.world).reverse(), ...loadGame(dirs) })), { content } = games.find((g) => g.id === "kapitel1")!;
/** Angaben einer Figur: die des Spiels gehen vor, dann die der Spiele darunter, sonst der gemeinsame Vorrat (stock.ts). */
const acquaintanceOf = (folders: string[], id: string): { known?: unknown } | undefined => {
  const file = [...folders, "world3d"].map((folder) => `${ROOT}${folder}/figuren/${id}.json`).find((f) => existsSync(f));
  return file === undefined ? undefined : (JSON.parse(readFileSync(file, "utf8")) as { acquaintance?: { known?: unknown } }).acquaintance;
};

test("FA-E-48: `until` und `known` nennen dasselbe Flag, in jedem Spiel", () => {
  const strangers = games.flatMap(({ id, folders, content: { characters } }) => [...characters].flatMap(([who, { def }]) => (def.unknown ? [{ who: `${id}: ${who}`, until: def.unknown.until, known: acquaintanceOf(folders, who)?.known }] : [])));
  assert.deepEqual(strangers.filter(({ until, known }) => JSON.stringify(until) !== JSON.stringify(known)), []);
  assert.deepEqual(strangers.map(({ who }) => who).sort(), ["kapitel1", "kapitel2", "kapitel3"].flatMap((id) => ["audacia-ferrum-neue-freundin", "cautus-corium-verletzter-schueler", "dominae-feroces-klassenclown", "fabula-membrana-bibliothekarin", "fides-stannum-neuer-freund", "fortuna-cuprum-schueler-mit-schulden", "gloria-vitrum-ehrgeiziger-mitschueler", "honor-plumbum-mitschueler", "iuvare-sal-professor-alchemie", "legere-aes-plakettenkunde", "memoria-pulvis-geschichte-der-alchemie", "novitas-fumus-trends-in-alchemie", "ordo-cera-kommunikator", "patiens-charta-schueler-ohne-post", "placere-mel-schleimer", "plus-argentum-schulbully", "salus-herba-schueler-mit-kranker-mutter", "sanare-spina-heilkunde-professorin", "semper-filum-freund-des-verletzten", "venia-argilla-armes-maedchen"].map((who) => `${id}: ${who}`)).concat("kapitel2: redire-cinis-der-kranke", "kapitel3: redire-cinis-der-kranke", "kapitel3: assentior-atramentum").sort());
});

/** Nur, was die Sprechblase beim Zeigen und Messen anfasst */
function fakeBubble() {
  const attributes = new Map<string, string>();
  return { attributes, hidden: true, textContent: "", offsetWidth: 0, offsetHeight: 0, dataset: {}, parentElement: null, style: { setProperty() {} }, setAttribute: (k: string, v: string) => void attributes.set(k, v), removeAttribute: (k: string) => void attributes.delete(k) };
}

/** Wer in diesem Ablauf unter welchem Namen spricht, wie es über der Sprechblase steht, ohne Wiederholungen. Bei jeder Auswahl gilt die erste Antwort. */
function namesIn(room: string, effect: Effect, flags: readonly string[] = []): string[] {
  const runtime = createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! }), bubble = fakeBubble(), names: string[] = [];
  for (const flag of flags) runtime.setFlag(flag);
  const host = { runtime, held: false, onHeld: () => () => {} } as unknown as RuntimeHost;
  bindSpeech3D(bubble as unknown as HTMLElement, host, { headAt: () => undefined, onFrame: () => () => {}, dismissed: { has: () => false, onChange: () => () => {} } });
  runtime.events.on("say", ({ character }) => {
    const shown = bubble.attributes.get("data-speech-name")!;
    assert.equal(shown, displayName(content, character, runtime.state), "Menü und Sprechblase nennen denselben Namen");
    if (shown !== "Vita" && names.at(-1) !== shown) names.push(shown);
  });
  runtime.runEffects([effect]);
  for (let i = 0; i < 2000 && runtime.busy; i++) { runtime.tick(100); const option = runtime.state.dialog?.options.find((o) => !o.locked); if (option) runtime.dispatch({ type: "choose", option: option.id }); }
  assert.equal(runtime.busy, false);
  return names;
}

test("FA-E-48: im ersten Gespräch werden aus Eisen und Zinn Audacia und Fides", () => {
  assert.deepEqual(namesIn("lehrsaal", { type: "startDialog", dialog: "sitznachbarn" }, ["zeit.s1w1"]), ["Eisen", "Zinn", "Audacia Ferrum"]);
});

test("FA-E-48: der Professor heißt Salz, bis er sich in der Vorlesung vorstellt", () => {
  const met = ["zeit.s1w1", "audacia.vorgestellt", "fides.vorgestellt"], names = namesIn("lehrsaal", { type: "startCutscene", cutscene: "erste-vorlesung" }, met);
  assert.deepEqual(names.slice(0, 4), ["Salz", "Audacia Ferrum", "Fides Stannum", "Iuvare Sal"]);
  assert.ok(!names.slice(4).includes("Salz"));
});

test("FA-E-48: Honor heißt Blei, bis er im Lehrgang seinen Namen sagt", () => {
  const met = ["zeit.s1w1-techniken", "audacia.vorgestellt", "fides.vorgestellt"];
  assert.deepEqual(namesIn("lehrgang", { type: "startDialog", dialog: "techniken-fehlt" }, met), ["Blei", "Fides Stannum", "Blei", "Audacia Ferrum", "Blei"]);
  assert.deepEqual(namesIn("lehrgang", { type: "say", speaker: "honor-plumbum-mitschueler", text: "…" }, [...met, "honor.vorgestellt"]), ["Honor Plumbum"]);
});

test("FA-E-48: Rauch und Haut stellen sich vor, bevor das Projekt beginnt", () => {
  const names = namesIn("lehrsaal", { type: "startCutscene", cutscene: "trends" }, ["zeit.s1w2", "honor.vorgestellt", "audacia.vorgestellt", "k1.r02.vorbei", "k1.w2.freunde"]);
  assert.deepEqual(names, ["Rauch", "Honor Plumbum", "Rauch", "Novitas Fumus", "Audacia Ferrum", "Novitas Fumus", "Haut", "Dominae Feroces"]);
});

test("FA-E-19: Vita lädt Venia zu Regina und Honor ein, auf beiden Wegen zur selben Antwort", () => {
  const { nodes } = content.dialogs.get("r09-venia")!, said = nodes.mit!.lines.filter((l) => l.speaker === "player").map((l) => l.text);
  assert.deepEqual(said, ["Eine hat zwei Decken, einer zählt Punkte. Dazwischen ist ein Platz frei."]);
  assert.deepEqual(["start", "doch"].map((id) => nodes[id]!.options!.find((o) => o.id === "mit")!.next), ["mit", "mit"]);
});

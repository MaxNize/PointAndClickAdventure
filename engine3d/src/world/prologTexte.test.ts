// Sätze im Prolog, die vom Spielstand abhängen: die Box der Mutter, Guttas Rat, die Zinnfigur und die Tür im Zimmer.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { DEFAULTS, settle } from "../../../tools/content/demoPlay.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { content } = loadGame(GAMES.hauptspiel!), BOX = "box-der-mutter", GUTTA = "cognitio-gutta-professor", ZINN = "hotspot-zinnfigur";
type Command = Parameters<ReturnType<typeof createRuntime>["dispatch"]>[0];

/** Sätze auf einen Befehl im Raum, je mit Sprecher. Der Raum ist mit diesen Flags und Gegenständen frisch betreten. */
function answers(room: string, flags: readonly string[], items: readonly string[], command: Command): string[][] {
  const runtime = createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! }), said: string[][] = [];
  runtime.runEffects([...flags.map((flag) => ({ type: "setFlag" as const, flag })), ...items.map((item) => ({ type: "addItem" as const, item }))]);
  assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 }));
  runtime.events.on("say", (e) => said.push([e.actor.replace("figur-", ""), e.text]));
  assert.ok(runtime.dispatch(command).ok, JSON.stringify(command));
  assert.ok(settle(runtime, { ...DEFAULTS, tickMs: 500 }));
  return said;
}
const interact = (target: string, verb: "look" | "talk"): Command => ({ type: "interact", target, verb }), apply = (item: string, target: string): Command => ({ type: "useItem", item, target });

test("FA-E-14: Vita zeigt niemandem die Box der Mutter, nur Cura antwortet selbst", () => {
  const flags: Record<string, string[]> = { vorplatz: ["vorplatz.box"], zimmer: ["zimmer.betreten"], korridor: ["korridor.betreten"], pruefungssaal: ["pruefung.begonnen"] }, met: string[] = [];
  for (const [id, { def }] of content.rooms) for (const { character } of def.characters ?? []) {
    const own = character === "cura-lana-adoptivmutter";
    assert.deepEqual(answers(id, flags[id]!, [BOX], apply(BOX, character)), [own ? [character, "Nein, Vita. Die gehört jetzt dir."] : ["player", "Nein. Die zeige ich niemandem, auch keinem, der nett fragt."]], `${id}: ${character}`);
    met.push(character);
  }
  assert.equal(met.length, 8);
});

test("FA-G-01: Gutta schickt Vita mit dem fertigen Prüfungsstück zum Prüfer, vorher ins Rezeptbuch", () => {
  const ask = (items: string[]) => answers("pruefungssaal", ["pruefung.begonnen"], items, interact(GUTTA, "talk"));
  assert.deepEqual(ask([]), [[GUTTA, "Schau ins Rezeptbuch. Da steht alles, was du brauchst. Ich habe es schließlich geschrieben."]]);
  assert.deepEqual(ask(["pruefungsstueck"]), [[GUTTA, "Worauf wartest du? Bring es dem Prüfer. Bewundern darfst du mich danach."]]);
});

test("FA-E-14: Ist die Kupferfigur schon geklebt, stimmen mit der Zinnfigur beide", () => {
  const glue = (flags: string[]) => answers("pruefungssaal", ["pruefung.begonnen", "pruefung.zinn.getrennt", "pruefung.zinn.kopf-zinn", ...flags], ["bindeleim"], apply("bindeleim", ZINN));
  assert.deepEqual(glue([]), [["player", "Die Zinnfigur ist wieder ganz. Verlangt ist aber die andere."]]);
  assert.deepEqual(glue(["pruefung.kupfer.geklebt"]), [["player", "Die Zinnfigur ist wieder ganz. Jetzt stimmen beide."]]);
});

test("FA-E-41: Vor der Zimmertür wartet der Professor nur, bis die Prüfung begonnen hat", () => {
  const look = (flags: string[]) => answers("zimmer", ["zimmer.betreten", "zimmer.gutta-draussen", ...flags], [], interact("hotspot-tuer-korridor", "look"));
  assert.deepEqual(look([]), [["player", "Draußen wartet der Professor."]]);
  assert.deepEqual(look(["pruefung.begonnen"]), [["player", "Die Prüfung läuft noch. Von hier aus bestehe ich sie nicht."]]);
  assert.deepEqual(look(["pruefung.begonnen", "tag.abend"]), [["player", "Für heute bleibe ich hier."]]);
});

test("FA-E-41: Vita spricht ihre Gesichtsblindheit aus, bevor Gutta ihr das Rezeptbuch gibt, und nur dieses eine Mal", () => {
  const ask = (flags: string[]) => answers("korridor", ["korridor.betreten", ...flags], [], interact(GUTTA, "talk"));
  const said = ask([]);
  assert.deepEqual(said[0], ["player", "Kupfer und Tinte, richtig? Entschuldigung. Gesichter vergesse ich, Material nie."]);
  assert.deepEqual(said.slice(1).map(([who]) => who), [GUTTA, GUTTA]);
  assert.match(said[1]![1]!, /^Hier, Vita, nimm dieses Rezeptbuch\./);
  assert.deepEqual(ask(["rezeptbuch.erhalten"]), [[GUTTA, "Der Prüfungssaal ist am Ende des Korridors."]]);
});

test("FA-E-19: Cura wusste es, seit Vita bei ihr ist", () => {
  const { lines, effects } = content.dialogs.get("cura-antwort")!.nodes.start!, said = effects!.flatMap((e) => (e.type === "say" ? [e.text] : []));
  assert.deepEqual([...lines.map((l) => l.text), ...said], ["Das wirst du merken.", "Seit du bei uns bist, wusste ich, dass dieser Tag kommt."]);
});

test("FA-G-04: Die losen Köpfe heißen nach ihrem Material, kein Text im Prolog nennt sie nach der Figur", () => {
  assert.deepEqual(["kupferkopf", "zinnkopf"].map((id) => content.items.get(id)!.def.name), ["Kupferkopf", "Zinnkopf"]);
  const { files } = loadGame(GAMES.hauptspiel!);
  assert.deepEqual(Object.entries(files).filter(([, file]) => /Kopf der (Kupfer|Zinn)figur/.test(JSON.stringify(file))).map(([name]) => name), []);
});

test("FA-E-14: Regina lässt Vita den Splitter, schwärmt vorher davon, und der Prolog geht zu Ende", () => {
  const evening = ["zimmer.betreten", "zimmer.regina-kennengelernt", "zimmer.gutta-draussen", "zimmer.abend", "tag.abend"], REGINA = "regina-aurum-zimmerpartnerin";
  const talk = answers("zimmer", evening, ["splitter"], interact(REGINA, "talk")), given = answers("zimmer", evening, ["splitter"], apply("splitter", REGINA));
  assert.deepEqual(given, talk.toSpliced(2, 0, [REGINA, "Behalt ihn. Er ist deiner. Aber zeig noch mal, wie er leuchtet."]));
  assert.equal(talk.length, 3);
});

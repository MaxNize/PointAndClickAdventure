// Tests für den Befehl `craft` (FA-G-01, FA-G-06): herstellen, Meilenstein, Fehlercodes, Ereignis `crafted`, 100-mal
// hintereinander und Herstellen beim Laufen. Ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyContentIndex } from "../../content/load.ts";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";

const MILESTONE = "vorlesung.gehoert";
const craft = (recipe) => ({ type: "craft", recipe });
const recipe = (id, result) => [id, { def: { id, result, unlockedBy: MILESTONE, page: 1 }, file: "" }];
const item = (id, type) => [id, { def: { id, name: id, description: id, type, ...(type === "quest" && { maxCount: 1 }) }, file: "" }];

function content() {
  const kiste = { name: "Kiste", walkTo: { x: 900, y: 900 }, facing: "back", verbs: { use: [{ type: "setFlag", flag: "kiste-benutzt" }] } };
  const def = {
    id: "r", walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } }, spawns: { start: { x: 300, y: 900, facing: "right" } },
    hotspots: { "hotspot-kiste": kiste },
  };
  return {
    ...emptyContentIndex(),
    game: { player: "figur-a", defaults: {}, text: { minMs: 1500, msPerChar: 70 } },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", name: "Figur A", speed: 300, height: 300 }, file: "" }]]),
    items: new Map([item("leim", "alchemie"), item("siegel", "quest")]),
    recipes: new Map([recipe("leim-rezept", "leim"), recipe("siegel-rezept", "siegel"), recipe("ohne-gegenstand", "fehlt")]),
  };
}

function setup({ unlocked = true } = {}) {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  if (unlocked) rt.setFlag(MILESTONE);
  const log = [];
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("crafted", (e) => log.push(`crafted ${e.recipe} ${e.item}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}
const walkTo = { type: "walkTo", point: [900, 900] };
const useKiste = { type: "interact", target: "hotspot-kiste", verb: "use" };
const arrive = (rt) => { for (let i = 0; i < 1000 && rt.state.player.path.length > 0; i++) rt.tick(50); };

test("FA-G-01: freigeschaltetes Rezept legt den Gegenstand ins Inventar, danach kommt genau 1 crafted", () => {
  const { rt, log } = setup();
  assert.deepEqual(rt.dispatch(craft("leim-rezept")), { ok: true });
  assert.deepEqual(log, ["leim=1", "crafted leim-rezept leim"]);
});

test("FA-G-01: gesperrtes, unbekanntes und nicht herstellbares Rezept: eigener Code, Zustand unverändert, kein crafted", () => {
  for (const [id, unlocked, code] of [
    ["leim-rezept", false, "recipe.locked"], ["gibt-es-nicht", true, "recipe.unknown"],
    ["siegel-rezept", true, "recipe.unknown"], ["ohne-gegenstand", true, "recipe.unknown"],
  ]) {
    const { rt, log } = setup({ unlocked });
    const before = snapshotState(rt.state);
    assert.equal(rt.dispatch(craft(id)).error?.code, code, id);
    assert.deepEqual(log, [code]);
    assert.deepEqual(snapshotState(rt.state), before);
  }
});

test("FA-G-06: 100 Herstellungen hintereinander gelingen, danach liegen 100 im Inventar, sonst ist nichts anders", () => {
  const { rt } = setup();
  const before = snapshotState(rt.state);
  for (let i = 0; i < 100; i++) assert.deepEqual(rt.dispatch(craft("leim-rezept")), { ok: true });
  assert.deepEqual(snapshotState(rt.state), { ...before, inventory: { leim: 100 } });
});

test("FA-G-01: beim Laufen bleiben Weg und vorgemerkte Aktion, die Aktion läuft bei Ankunft", () => {
  for (const id of ["leim-rezept", "gibt-es-nicht"]) {
    const { rt } = setup();
    rt.dispatch(useKiste);
    rt.tick(100);
    const { path } = rt.state.player;
    rt.dispatch(craft(id));
    assert.equal(rt.state.player.path, path, "derselbe Weg");
    assert.equal(rt.approaching, true);
    arrive(rt);
    assert.deepEqual([rt.state.player.x, rt.state.player.y, rt.state.flags.has("kiste-benutzt")], [900, 900, true]);
  }
  const { rt } = setup();
  rt.dispatch(walkTo);
  rt.tick(100);
  assert.deepEqual(rt.dispatch(craft("leim-rezept")), { ok: true });
  arrive(rt);
  assert.equal(rt.state.player.x, 900);
});

test("FA-G-01: während eines Skripts lehnt der Kern craft mit command.busy ab", () => {
  const { rt } = setup();
  rt.runEffects([{ type: "wait", ms: 500 }]);
  assert.equal(rt.dispatch(craft("leim-rezept")).error?.code, "command.busy");
  rt.tick(600);
  assert.deepEqual(rt.dispatch(craft("leim-rezept")), { ok: true });
});

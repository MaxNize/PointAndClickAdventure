// world3d/ jedes Spiels: Schema, Zuordnung aller Raumteile und Hotspots, Paare, Verweise. Gibt es Asset-Berichte, auch jeder Knoten.
// Was andere Pakete noch liefern, ist eine Warnung und mit CHECK_STRICT=1 ein Fehler.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkEpilogs } from "../../../src/features/director/epilogs/check.ts";
import { checkBoards } from "../../../src/features/director/boards/check.ts";
import { checkNear } from "../../../src/features/director/nearCheck.ts";
import { checkScenes } from "../../../src/features/director/scenes/check.ts";
import { checkFlags } from "../../../src/features/director/scenes/checkFlags.ts";
import { checkCaptions } from "../../../src/features/sound/captions/check.ts";
import { checkApproach } from "../../../src/features/timing/check.ts";
import { lightIssues } from "../../../src/features/light/lightIssues.ts";
import { standIssues } from "../../../src/features/light/standIssues.ts";
import { checkDoors } from "../../../src/world/doorChecks.ts";
import { hotspotAsset } from "../../../src/world/greybox.ts";
import { checkGrey, greyHome } from "../../../src/world/greyChecks.ts";
import { checkFloor, checkWet } from "../../../src/world/floorChecks.ts";
import { checkDissolves } from "../../../src/world/dissolveChecks.ts";
import { checkShades } from "../../../src/world/shadeChecks.ts";
import { inheritedDissolves } from "../../../src/world/dissolveInherited.ts";
import { checkEffects, unchanged } from "../../../src/world/effectChecks.ts";
import { checkWalkers } from "../../../src/world/walkerChecks.ts";
import { composeEffects } from "../../../src/world/effects.ts";
import { extraModelIssues } from "../../../src/world/extraChecks.ts";
import { checkPalettes, coarsePalettes } from "../../../src/world/paletteChecks.ts";
import { composePalettes } from "../../../src/world/palettes.ts";
import { formatIssue, suggest } from "../../../src/world/issues.ts";
import { loadGame } from "../../../src/world/loadGame.ts";
import { checkGauges } from "../../../src/world/motionChecks.ts";
import { checkPassages } from "../../../src/world/passageChecks.ts";
import { checkRests } from "../../../src/world/restChecks.ts";
import { checkTimings } from "../../../src/world/timingChecks.ts";
import { checkRoom } from "../../../src/world/roomChecks.ts";
import { checkSources } from "../../../src/world/sourceChecks.ts";
import { ROOT } from "../../lib/alias.mjs";
import { GAMES, gameDirs, roomClashes } from "../../lib/games.mjs";
import { readAssetNodes, readAssetTree } from "../../world3d/readWorld.mjs";

/** Vor Funden anderer Spiele als der Demo steht der Name, denn jede Datei heißt hier `world3d/…`. */
const prefix = ({ id }) => (id === "demo" ? "" : `${id}: `);
/** Ohne Lampen und ohne lights.json hat ein Raum noch das Graukastenlicht, das ist erlaubt. Sonst braucht er ein „look“. */
const isLit = (files, id, room) => Boolean(room.look || Object.keys(room.lights).length || files[`world3d/${id}/lights.json`]);

/** Raum und Graukästen. `inCode`: Asset, dessen Kasten noch in greybox.ts steht */
function roomIssues(composed, def, { nodes, clips }) {
  const inCode = (h) => hotspotAsset(def.id, h);
  return [...checkRoom(composed, def, { nodes, clips, hotspotAsset: (h) => inCode(h) ?? greyHome(composed.room, h) }), ...checkGrey(composed, def, { nodes, hotspotAsset: inCode }), ...checkNear(composed, def)];
}

/** Eigene Bausteine je Spiel für seine Szenen. Sie sind Code und kommen deshalb immer aus diesem Ordner, auch wenn die Prüfung andere Daten liest. */
const BLOCKS = new Map(await Promise.all(Object.entries(GAMES).map(async ([id, { blocks }]) => [id, blocks ? (await import(pathToFileURL(path.join(ROOT, blocks)).href)).default : {}])));

/** Assets gehören allen Spielen. Liest die Prüfung andere Daten, zählen deshalb auch die Quellen aus diesem Ordner. */
const hasSource = (root) => (id) => [root, ROOT].some((dir) => fs.existsSync(path.join(dir, "assets-src", id, "index.ts")));

/** Was checkDissolves über Modelle und Figuren wissen muss */
const dissolveModels = (root, { game }, { nodes }) => ({ nodes, tree: (asset) => readAssetTree(root, asset), player: game?.player });

/** Alle Funde zu einem Spiel. `known`: Farbwelten aller Spiele */
function checkGame(root, game, { content, world, rooms, own, issues }, reports, known) {
  const palettes = composePalettes(world.files), painted = { painted: reports.painted, known };
  const models = dissolveModels(root, content, reports), { effects, issues: effectIssues } = composeEffects(world.files);
  const all = [...world.issues, ...issues, ...effectIssues, ...palettes.issues, ...extraModelIssues(world.ownFiles, world.files, { nodes: reports.nodes, tree: (id) => readAssetTree(root, id) }), ...inheritedDissolves(world.ownFiles, world.files, reports.nodes)];
  for (const [id, { def }] of content.rooms) {
    const composed = rooms.get(id);
    if (composed) all.push(...roomIssues(composed, def, reports), ...checkTimings(composed, def, content.timings), ...checkApproach(composed), ...checkEffects(composed, effects, reports.nodes), ...checkDissolves(composed, def, effects, models), ...checkShades(composed, def), ...checkFloor(composed, reports.materials), ...checkCaptions(composed, def, content), ...checkWet(composed, def, reports.nodes), ...checkWalkers(composed, reports.nodes), ...checkRests(composed, def), ...checkBoards(composed, content, reports.nodes), ...checkEpilogs(composed, content), ...checkGauges(composed, content), ...checkPalettes(composed, palettes, effects, painted));
    else if (!issues.length) all.push({ level: "error", code: "room3d.base-missing", file: `world3d/${id}/base.json`, message: "fehlt oder ist ungültig" });
  }
  for (const id of rooms.keys()) if (!content.rooms.has(id)) all.push({ level: "error", code: "room3d.room-unknown", file: `world3d/${id}/base.json`, message: `Raum gibt es in ${game.content} nicht. ${suggest(id, content.rooms.keys())}` });
  all.push(...checkFlags(rooms, content, { moods: effects.rules, palettes: palettes.rules }), ...checkSources(content, { hasSource: hasSource(root), files: world.files }));
  const worlds = new Map([...rooms].map(([id, r]) => [id, r.room])), sinces = world.sinces.filter((flag) => flag !== undefined);
  all.push(...checkScenes(rooms, content, { ...reports, blocks: BLOCKS.get(game.id), sinces }), ...checkPassages(worlds, content), ...checkDoors(worlds, new Map([...content.rooms].map(([id, r]) => [id, r.def])), reports.nodes));
  for (const [id, composed] of rooms) if (isLit(world.files, id, composed.room)) all.push(...lightIssues(id, composed, reports.nodes), ...standIssues(id, composed, content.rooms.get(id)?.def ?? {}, sinces));
  const of = (level) => all.filter((i) => i.level === level).map((i) => prefix(game) + formatIssue(i));
  return { id: game.id, rooms: [...rooms].filter(([id]) => own.has(id)), errors: of("error"), warnings: of("open"), hints: [...rooms.values()].flatMap((room) => coarsePalettes(room, palettes)), info: `${prefix(game)}${rooms.size} Räume, ${Object.keys(world.files).length} Dateien` };
}

export default {
  name: "room3d", order: 40,
  run({ root }) {
    const reports = readAssetNodes(root), loaded = gameDirs(root).map((game) => [game, loadGame(game, root)]);
    const known = new Set(loaded.flatMap(([, { world }]) => [...composePalettes(world.files).palettes.keys()])), games = loaded.map(([game, files]) => checkGame(root, game, files, reports, known));
    const same = games.flatMap(({ rooms }) => rooms).flatMap(([, { room }]) => unchanged(room, reports.materials));
    return {
      errors: [...reports.issues.map(formatIssue), ...roomClashes(games.map((g) => [g.id, g.rooms.map(([id]) => id)])), ...games.flatMap((g) => g.errors)],
      warnings: games.flatMap((g) => g.warnings),
      info: [`${games.map((g) => g.info).join(", ")}, ${reports.nodes.size} Asset-Berichte`, ...same, ...new Set(games.flatMap((g) => g.hints))].join(", "),
    };
  },
};

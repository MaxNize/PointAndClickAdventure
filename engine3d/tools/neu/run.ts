// `npm run neu -- raum|figur|gegenstand <id>` (FA-DEV-09): graue, spielbare Platzhalter. Überschreibt nie etwas. Was in vorhandene
// Dateien gehört, trägt es nicht ein, sondern nennt es am Ende. Anleitung: docs/handbuch/11-geruest.md.
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { id as idSchema } from "@engine/core/schema/common.ts";
import { loadGame, type LoadedGame } from "../../src/world/loadGame.ts";
import { ROOT } from "../lib/alias.mjs";
import { gameDirs, gameNamed } from "../lib/games.mjs";
import { fail, refuseExisting, showLines, writePlan, type Plan } from "./files.ts";
import { parseSize, planRoom, type Neighbour } from "./room.ts";
import { planFigure, planItem } from "./things.ts";

const USAGE = "Aufruf: npm run neu -- raum <id> --groesse BxTxH [--tuer <nachbarraum>] | figur <id> [--raum <raum>] | gegenstand <id> [--raum <raum>], dazu [--spiel <spiel>]";
const OPTIONS = { groesse: { type: "string" }, tuer: { type: "string" }, raum: { type: "string" }, spiel: { type: "string", default: "hauptspiel" } } as const;
/** Schalter je Art. Ein fremder wirkte sonst still nicht. */
const KINDS: Record<string, readonly string[]> = { raum: ["groesse", "tuer"], figur: ["raum"], gegenstand: ["raum"] };

function readArgs(argv: string[]) {
  try { return parseArgs({ args: argv, options: OPTIONS, allowPositionals: true }); } catch (e) { return fail("scaffold.usage", `${(e as Error).message}. ${USAGE}`); }
}

/** Ein vorhandener Raum des Spiels, der Nachbar oder der Ort eines Platzhalters */
function roomOf({ content, worlds }: LoadedGame, id: string | undefined): Neighbour | undefined {
  if (id === undefined) return undefined;
  const def = content.rooms.get(id)?.def, room = worlds.get(id);
  return def && room ? { id, def, room } : fail("scaffold.room-unknown", `Raum „${id}“ gibt es nicht. Es gibt: ${[...worlds.keys()].join(", ")}`);
}

/** Art, ID, Spiel und Schalter eines gültigen Aufrufs */
function checkedCall(argv: string[]) {
  const { values, positionals: [kind, id, ...rest] } = readArgs(argv);
  if (kind === undefined || id === undefined || rest.length) return fail("scaffold.usage", USAGE);
  if (!Object.hasOwn(KINDS, kind)) return fail("scaffold.kind-unknown", `Art „${kind}“ gibt es nicht. Es gibt: ${Object.keys(KINDS).join(", ")}`);
  const strange = Object.keys(values).filter((o) => o !== "spiel" && !KINDS[kind]!.includes(o));
  if (strange.length) return fail("scaffold.usage", `--${strange.join(", --")} passt nicht zu „${kind}“. ${USAGE}`);
  if (!idSchema.safeParse(id).success) return fail("scaffold.id-invalid", `„${id}“: nur Kleinbuchstaben, Ziffern und Bindestrich, z. B. „alte-kueche“`);
  const game = gameNamed(values.spiel);
  if (game.id === "demo") return fail("game.derived", "Der Inhalt der Demo entsteht mit „npm run content3d“, neue Dateien gehören in ein anderes Spiel");
  return { kind, id, game, values };
}

/** Prüft den Aufruf und rechnet alles aus, schreibt aber noch nichts. */
export function planOf(argv: string[], root = ROOT): Plan {
  const { kind, id, game, values } = checkedCall(argv), { content, world } = game;
  if (kind === "raum") {
    const size = parseSize(values.groesse);
    // Räume heißen in allen Spielen verschieden, sonst teilten sie sich das gebackene Licht.
    refuseExisting(root, [...gameDirs(root).flatMap((g) => [`${g.content}/rooms/${id}`, `${g.world}/${id}`]), `assets-src/tuer-${id}`, `assets-src/${id}-huelle`]);
    const loaded = loadGame(game, root);
    return planRoom(id, size, roomOf(loaded, values.tuer), { content, world, worlds: loaded.worlds });
  }
  const own = kind === "figur" ? [`${content}/characters/${id}`, `${world}/figuren/${id}.json`, `world3d/figuren/${id}.json`, `assets-src/${id}`] : [`${content}/items/${id}`];
  refuseExisting(root, own);
  const spot = values.raum === undefined ? undefined : roomOf(loadGame(game, root), values.raum);
  return (kind === "figur" ? planFigure : planItem)(id, spot, { content, world });
}

/** Text für die Konsole */
export const report = (written: string[], { lines, next }: Plan): string => [
  ...written.map((f) => `angelegt  ${f}`),
  ...(lines.length ? ["", "Diese Zeilen trägst du selbst ein, erst dann ist die Prüfung grün:", "", ...lines.map(showLines)] : []),
  "", "Danach:", ...next.map((n) => `  ${n}`)].join("\n");

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const plan = planOf(process.argv.slice(2));
    console.log(report(writePlan(ROOT, plan), plan));
  } catch (e) { console.error(`FEHLER ${(e as Error).message}`); process.exitCode = 1; }
}

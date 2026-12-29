// Nur für Tests: Laufzeit im Testraum mit einem Brett aus drei Zetteln, vier Plätzen und kurzen Wegen zu Befehlen und Zählern.
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";
import { createRuntime } from "../runtime/runtime.ts";
import { laidOf } from "../state/boards.ts";

export const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
export const FILE = "content/boards/ablage.json", OPEN = { type: "openBoard", board: "ablage" };
export const set = (flag) => ({ type: "setFlag", flag });
const list = (prefix, n) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);

/** Brett mit `n` Stücken `z1…` auf `places` Plätzen `p1…`: Stück i gehört auf Platz i, übrige Plätze bleiben leer. */
export const board = (extra = {}, n = 3, places = 4) => ({
  schemaVersion: 1, id: "ablage", pieces: Object.fromEntries(list("z", n).map((id) => [id, { text: `Zettel ${id}` }])),
  places: list("p", places).map((id) => ({ id })), solution: Object.fromEntries(list("z", n).map((piece, i) => [`p${i + 1}`, { piece }])),
  after: "keep", solved: [set("richtig")], wrong: [], ...extra,
});

/** Gerettet sind am Anfang drei der vier Figuren. */
export const RESCUED = ["a", "b", "c"];
/** Karte (FA-E-74) mit den Stationen `s1` bis `s3` und den Figuren `a` bis `d`: a und c passen auf s1, b auf s2, c und d auf s3. `own`: a hat für s3 einen eigenen Satz */
export const plan = (extra = {}, own = true) => {
  const lists = (name) => Object.fromEntries(["s1", "s2", "s3"].map((at) => [at, [set(`${name}.${at}`)]]));
  const piece = (id, text) => ({ text, if: { flag: `gerettet.${id}` }, refused: `${id.toUpperCase()} kann das nicht.`, ...(own && id === "a" && { refusedAt: { s3: "A mag s3 nicht." } }) });
  return {
    schemaVersion: 1, id: "ablage", rule: "plan", pieces: { a: piece("a", "Zofe A"), b: piece("b", "Amme B"), c: piece("c", "Koch C"), d: piece("d", "Bote D") },
    places: [{ id: "s1", accepts: ["a", "c"] }, { id: "s2", accepts: ["b"] }, { id: "s3", accepts: ["c", "d"] }], taken: lists("kurz"), empty: lists("umweg"), ...extra,
  };
};

/** `edit` ändert die Dateien vor dem Laden. `count`: wie oft ein Flag gesetzt wurde, `log`: Ereignisse in ihrer Reihenfolge */
export function start(def, { edit = () => {}, store } = {}) {
  const files = structuredClone(FILES);
  files[FILE] = def;
  files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.open = [OPEN, set("danach")];
  edit(files);
  const { content, errors } = validateContent(files);
  assert.deepEqual(errors.filter((e) => e.code !== "content.flag-never-set"), []);
  const rt = createRuntime(content, { room: "testraum", spawn: "start" }, [], store), log = [];
  rt.events.on("flagChanged", ({ flag, on }) => on && !flag.startsWith("board.") && log.push(flag));
  for (const type of ["boardOpened", "boardClosed", "dialogOpened", "roomEntered"]) rt.events.on(type, () => log.push(type));
  rt.events.on("error", ({ code }) => log.push(code));
  const send = (type, extra) => { const r = rt.dispatch({ type, ...extra }); return r.ok || r.error.code; };
  const lay = (...pieces) => pieces.map((piece, i) => (piece === undefined ? true : send("place", { piece, place: `p${i + 1}` })));
  const laid = () => Object.fromEntries(Object.entries(laidOf(rt.content.boards.get("ablage").def, rt.state.flags)).map(([piece, { place, turn }]) => [piece, turn ? `${place} ${turn}` : place]));
  return {
    rt, log, send, lay, laid, confirm: () => send("confirmBoard"), count: (name) => log.filter((n) => n === name).length,
    wrong: () => [...rt.state.flags].filter((f) => f.startsWith("board.ablage.wrong.")).length, open: () => rt.state.board?.board,
  };
}

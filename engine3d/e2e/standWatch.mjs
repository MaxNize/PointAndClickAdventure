// Was der Test zum Spielstand (stand.mjs) in der Seite mitschreibt, und Stände von einer Stelle eines Lösungswegs, gespielt ohne Browser.
// Erst laden, wenn das Spiel gewählt ist (tools/lib/alias.mjs).
import fs from "node:fs";
import path from "node:path";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { applySavedState } from "@engine/core/save/loadState.ts";
import { toSavedState } from "@engine/core/save/saveState.ts";
import { DEFAULTS, settle, toCommand } from "../../tools/content/demoPlay.mjs";
import { FORMAT } from "../src/app/saving/record.ts";
import { loadGame } from "../src/world/loadGame.ts";
import { ROOT } from "../tools/lib/alias.mjs";
import { gameNamed } from "../tools/lib/games.mjs";

/** `after`: So viele Schritte des Wegs liegen hinter dem gespeicherten Stand. Ohne `--fall` laufen die ersten beiden. */
export const CASES = {
  hauptspiel: { vorplatz: { way: "content/walkthrough.json", after: 0 }, zimmer: { way: "content/walkthrough.json", after: 15 }, pruefung: { way: "content/walkthrough.json", after: 9 } },
  kapitel1: { lehrsaal: { way: "wege/erste-vorlesung.json", after: 6 } },
  demo: { kabinett: { way: "content3d/walkthrough.json", after: 6 } },
};

/** Der Stand nach den ersten `count` Schritten eines Wegs, in seiner Hülle, und die Schritte danach. `way`: ab dem Ordner des Spiels */
export function recordAt(id, way, count) {
  const game = gameNamed(id), { content } = loadGame(game), { from, steps } = JSON.parse(fs.readFileSync(path.resolve(ROOT, game.content, "..", way), "utf8"));
  const rt = createRuntime(content, { room: content.game.startRoom, spawn: content.game.startSpawn });
  rt.start();
  settle(rt, DEFAULTS);
  if (from) applySavedState(rt, { schemaVersion: 1, flags: [], inventory: [], ...from });
  for (const step of steps.slice(0, count)) { rt.dispatch(toCommand(step).command); settle(rt, DEFAULTS); }
  const state = toSavedState(rt.state);
  return { text: JSON.stringify({ format: FORMAT, game: id, figure: "", savedAt: "", build: "", playedMs: 600_000, label: { chapter: game.chapter ?? game.title, place: content.rooms.get(state.room).def.name }, state }), next: steps.slice(count), places: [...content.rooms.values()].map(({ def }) => def.name) };
}

/**
 * Läuft in der Seite vor allem anderen. `window.__stand`: Räume, die standen, als der Titel fertig war, Bilder, in denen eine Eröffnung zu
 * sehen war, je Bild die Helligkeit seit dem Klick auf „Fortsetzen“, ab da ist es zu sehen, die Dauer jedes Schreibens (ms) und das letzte Bild, auf 48 × 27 verkleinert.
 */
export function watch() {
  const log = (window.__stand = { rooms: undefined, openings: 0, light: [], first: undefined, last: undefined, writes: [] }), { setItem } = Storage.prototype, small = new OffscreenCanvas(48, 27).getContext("2d", { willReadFrequently: true });
  Storage.prototype.setItem = function (key, value) {
    const from = performance.now();
    setItem.call(this, key, value);
    if (key.startsWith("kabinett3d.stand.")) log.writes.push(performance.now() - from);
  };
  const phaseNow = () => document.querySelector("[data-testid=title]")?.dataset.phase;
  /** Gleich nach dem Zeichnen, noch in derselben Aufgabe: Später gibt eine WebGPU-Fläche ihr Bild nicht mehr her. */
  const measure = () => {
    const phase = phaseNow(), canvas = document.querySelector("canvas[data-testid=szene]");
    if (!canvas || phase === "loading") return;
    small.drawImage(canvas, 0, 0, 48, 27);
    const { data } = small.getImageData(0, 0, 48, 27), grey = [];
    for (let i = 0; i < data.length; i += 4) grey.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
    log.last = grey;
    if (phase === undefined) log.first ??= grey;
    if (phase !== "ready" && log.light.length < 600) log.light.push(grey.reduce((a, b) => a + b) / grey.length);
  };
  let heard = false;
  const look = () => {
    requestAnimationFrame(look);
    const game = window.__spiel?.game;
    if (document.querySelector("[data-testid=opening]")) log.openings++;
    if (!game) return;
    if (phaseNow() !== "loading") log.rooms ??= [...game.ctx.stage.rooms.keys()];
    if (!heard) { heard = true; game.onFrame(() => queueMicrotask(measure)); }
  };
  requestAnimationFrame(look);
}

/** Läuft in der Seite: der Zustand des Kerns und, wo jede Figur des Raums steht und wohin sie blickt (Bildschirmmaß: Meter, Grad) */
export function standing() {
  const { ctx } = window.__spiel.game, { state, content } = ctx.host.runtime, { x, y, facing } = state.player, poses = {};
  for (const key of ["player", ...new Set((content.rooms.get(state.room).def.characters ?? []).map((c) => `figur-${c.character}`))]) {
    const root = ctx.actor(key)?.root;
    if (!root?.visible) continue;
    root.updateWorldMatrix(true, false);
    const e = root.matrixWorld.elements;
    poses[key] = { x: e[12], z: e[14], turn: Math.atan2(e[8], e[10]) * 180 / Math.PI };
  }
  return { state: { room: state.room, player: { x, y, facing }, flags: [...state.flags].sort(), inventory: [...state.inventory].sort() }, poses };
}

/** Mittlere Abweichung in 4 × 3 Teilen des Bildes, die größte zählt. Kerzen und Dunst bewegen sich, ein fehlendes Licht fällt auf. */
export function worstTile(a, b) {
  const sums = Array.from({ length: 12 }, () => 0);
  a.forEach((v, i) => { sums[Math.floor((i % 48) / 12) + 4 * Math.floor(i / 48 / 9)] += (v - b[i]) / 108; });
  return Math.max(...sums.map(Math.abs));
}
/** Größter Sprung der Helligkeit von einem Bild zum nächsten und das wievielte Bild es ist */
export const biggestJump = (light) => light.slice(1).reduce((most, value, i) => { const by = Math.abs(value - light[i]); return by > most.by ? { by, frame: i + 1 } : most; }, { by: 0, frame: 0 });

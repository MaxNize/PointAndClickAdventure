// Was der Schritt „szenengrenze“ zählt: jeden Spielstand des Lösungswegs in jedem Raum, aus jeder Kamera, die der Raum kennt.
// Alles kommt aus den Daten des Spiels. Ein neuer Raum, ein neues Flag und eine neue Kamera zählen deshalb von selbst mit.
import { createRuntime } from "../../../src/engine/core/runtime/runtime.ts";
import { snapshotState } from "../../../src/engine/core/runtime/state.ts";
import { DEFAULTS, settle, toCommand, WALKTHROUGH_FILE } from "../../../tools/content/demoPlay.mjs";
import { followed, viewAt } from "../../src/world/standardView.ts";

/** @typedef {{ flags: string[], items: string[] }} State */
/** @typedef {{ name: string, position: number[], target: number[], fov: number }} View raumlokale Meter */

/** Jeder Wechsel von Raum, Flags oder Gegenständen ist ein Stand. Ein Raum abseits des Lösungswegs hat einen Stand ohne alles.
 * Eine Schicht (`layer`) zählt erst ab ihrem Flag, sonst wäre jedes Flag ihres Anfangs ein Stand. Abseits des Wegs gilt ihr Anfang. @returns {Map<string, State[]>} */
export function statesOf({ content, files, layer }) {
  const { startRoom, startSpawn } = content.game, runtime = createRuntime(content, { room: startRoom, spawn: startSpawn }), steps = files[WALKTHROUGH_FILE]?.steps ?? [];
  const states = new Map([...content.rooms.keys()].map((room) => [room, []])), seen = new Set();
  const note = () => {
    const { room, flags, inventory } = snapshotState(runtime.state);
    if (layer && !flags.includes(layer.since)) return;
    const state = { flags, items: Object.keys(inventory) }, key = JSON.stringify([room, state]);
    if (!seen.has(key)) { seen.add(key); states.get(room).push(state); }
  };
  for (const change of ["roomEntered", "flagChanged", "inventoryChanged"]) runtime.events.on(change, note);
  note();
  runtime.start();
  settle(runtime, DEFAULTS);
  steps.forEach((step, i) => { runtime.dispatch(toCommand(step).command); settle(runtime, DEFAULTS, steps[i + 1]?.do === "skip"); });
  const aside = () => (layer ? { flags: [...layer.start.flags, layer.since], items: layer.start.inventory.map((i) => i.item) } : { flags: [], items: [] });
  for (const list of states.values()) if (!list.length) list.push(aside());
  return states;
}

/** Woran man den Stand erkennt: was gegenüber dem davor im selben Raum dazukam oder fehlt */
export function stateName(states, i) {
  const all = ({ flags, items }) => [...flags, ...items], now = all(states[i]), before = i ? all(states[i - 1]) : [];
  const what = [...now.filter((f) => !before.includes(f)), ...before.filter((f) => !now.includes(f)).map((f) => `ohne ${f}`)];
  return `Stand ${i + 1} (${what.length > 3 ? `${what.slice(0, 3).join(", ")} und ${what.length - 3} weitere` : what.join(", ") || "Anfang"})`;
}

const middle = (a, b) => a.map((v, i) => (v + b[i]) / 2);
/** Auf einer Fahrt zählt auch die Mitte zwischen zwei Punkten. */
const between = (list) => list.flatMap((p, i) => (i ? [{ position: middle(list[i - 1].position, p.position), target: middle(list[i - 1].target, p.target), fov: (list[i - 1].fov + p.fov) / 2 }, p] : [p]));
const isLook = (v) => Boolean(v?.position && v.target && v.fov);

/** Alle Kameras unter `v`, egal wie tief sie stehen. Der Name ist ihr Ort in den Daten. */
function looksIn(v, name) {
  if (typeof v !== "object" || v === null) return [];
  if (isLook(v)) return [{ name, position: v.position, target: v.target, fov: v.fov }];
  if (Array.isArray(v) && v.length > 1 && v.every(isLook)) return between(v).map((look, i) => ({ name: `${name}.${i / 2}`, position: look.position, target: look.target, fov: look.fov }));
  return Object.entries(v).flatMap(([key, child]) => looksIn(child, `${name}.${key}`));
}

/** Die Standardkamera folgt der Spielfigur. Gezählt wird in den Ecken und der Mitte ihres Wegs. @returns {View[]} */
function standardViews(world, { walkable }) {
  const xs = walkable.outer.map(([x]) => x), ys = walkable.outer.map(([, y]) => y), ends = (v) => [Math.min(...v), Math.max(...v)], [left, right] = ends(xs), found = new Map();
  for (const x of [(left + right) / 2, left, right]) for (const y of ends(ys)) {
    const view = viewAt(world, [x, y]), look = { ...followed(view, [x, y]), fov: view.fov };
    if (!found.has(JSON.stringify(look))) found.set(JSON.stringify(look), { name: `standard bei ${Math.round(x)}, ${Math.round(y)}`, ...look });
  }
  return [...found.values()];
}

/** @returns {View[]} Standardkamera, benannte Kameras und die Fahrten der Szenen */
export const viewsOf = (world, def) => {
  const cameras = Object.entries(world.cameras).filter(([name]) => name !== "standard").flatMap(([name, camera]) => looksIn(camera, `cameras.${name}`));
  return [...standardViews(world, def), ...cameras, ...looksIn(world.scenes, "scenes")];
};

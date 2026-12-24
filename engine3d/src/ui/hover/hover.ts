// Zeiger, Name und Saum des Ziels unter der Maus oder unter dem Tastaturfokus. Ohne React: Die Lage ändert sich in jedem
// Bild, React erfährt nur, wenn Text oder Hand wechseln. Getastet wird höchstens einmal je Bild.
import { Vector3, type Object3D } from "three";
import { playArea } from "../../app/playArea.ts";
import type { Game } from "../../app/startGame.ts";
import type { Pick, PickAt } from "../../input/pick.ts";
import { aimAt, type Aim } from "./aim.ts";
import { hotspotParts, visibleMeshes } from "./parts.ts";

export type HoverView = Aim & { hand?: string };
export type Hover = {
  /** Wie `game.pickAt`, liefert aber bei `act` das Ziel der Tastatur. Alle Klickregeln benutzen diese Fassung. */
  pickAt: PickAt;
  readonly view: HoverView;
  subscribe(listener: () => void): () => void;
  setHand(item: string | undefined): void;
  /** Ziel des offenen Kontextmenüs, es bleibt hervorgehoben. */
  setMenu(target: string | undefined): void;
  /** Ziel unter dem Tastaturfokus, geht der Maus vor, bis sie sich bewegt */
  focus(target: string | undefined): void;
  /** Rechts- oder Linksklick auf ein Ziel ohne Maus. Läuft durch dieselben Klickregeln. */
  act(target: string, kind: "menu" | "go"): void;
  attach(label: HTMLElement, hand: HTMLElement): () => void;
  /** Wie oft getastet wurde, zum Messen */
  readonly picks: number;
};

/** Steht die Maus still, reicht es, so oft nachzusehen, ob sich die Szene unter ihr verändert hat. */
const IDLE_FRAMES = 6;

export function createHover(game: Game, canvas: HTMLCanvasElement): Hover {
  const { ctx: { host, stage }, actors, highlight } = game;
  let view: HoverView = { cursor: "walk" }, hand: string | undefined, menu: string | undefined, focused: string | undefined, forced: Pick | undefined;
  let x = 0, y = 0, inside = false, moved = false, age = 0, picks = 0, hit: Pick | undefined, marked = "";
  const listeners = new Set<() => void>(), at = new Vector3();

  const bodyOf = (target: string) => [...actors.targets(), ...stage.active.targets].find((o) => o.userData.target === target);
  /** Oberster Knoten des Modells: direkt im Raum oder in einer der gemeinsamen Gruppen (Tür, Akteure) */
  const modelOf = (body: Object3D) => { let o = body; while (o.parent && o.parent !== stage.active.group && o.parent.parent !== stage.scene) o = o.parent; return o; };
  const mark = (target: string | undefined) => {
    const key = target === undefined ? "" : `${stage.active.id} ${target}`;
    if (key === marked) return;
    marked = key;
    const body = target === undefined ? undefined : bodyOf(target);
    highlight.set(body && (stage.active.targets.includes(body) ? hotspotParts(body, modelOf(body), stage.active.group) : { meshes: visibleMeshes(modelOf(body)) }));
  };

  const pointOf = (target: string) => { const body = bodyOf(target); return body && game.toScreen(body.getWorldPosition(at)); };
  const clamp = (v: number, start: number, size: number, margin: number) => Math.max(start + margin, Math.min(start + size - margin, v));

  const update = (): void => {
    if (inside && focused === undefined && menu === undefined && (moved || ++age >= IDLE_FRAMES)) { hit = game.pickAt(x, y); picks++; moved = false; age = 0; }
    const aim: Aim = menu !== undefined ? { cursor: "pointer", target: menu }
      : focused !== undefined || inside ? aimAt(host.runtime, { clockHeld: host.held, hand, target: focused ?? hit?.target, overRoom: hit !== undefined }) : { cursor: "pointer" };
    mark(aim.target);
    if (aim.cursor === view.cursor && aim.label === view.label && aim.target === view.target && aim.menu === view.menu && hand === view.hand) return;
    if (aim.cursor !== view.cursor) canvas.style.cursor = `var(--cursor-${aim.cursor})`;
    view = { ...aim, ...(hand === undefined ? {} : { hand }) };
    for (const listener of [...listeners]) listener();
  };

  return {
    pickAt: (cx, cy) => forced ?? game.pickAt(cx, cy),
    get view() { return view; },
    get picks() { return picks; },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
    setHand(item) { hand = item; },
    setMenu(target) { menu = target; moved = true; },
    focus(target) { focused = target; moved = true; },
    act(target, kind) {
      const p = pointOf(target) ?? playArea.middle, { now: area } = playArea;
      forced = { target, point: [0, 0], world: at.clone() };
      try {
        canvas.dispatchEvent(new MouseEvent(kind === "menu" ? "contextmenu" : "click", { bubbles: true, cancelable: true, clientX: clamp(p.x, area.x, area.width, 8), clientY: clamp(p.y, area.y, area.height, 8), button: kind === "menu" ? 2 : 0 }));
      } finally { forced = undefined; }
    },
    attach(label, handIcon) {
      canvas.style.cursor = `var(--cursor-${view.cursor})`;
      const onMove = (e: PointerEvent) => {
        inside = e.target === canvas;
        if (e.clientX === x && e.clientY === y) return;
        [x, y, moved] = [e.clientX, e.clientY, true];
        if (focused !== undefined && document.activeElement?.matches("[data-own-keys]")) (document.activeElement as HTMLElement).blur();
      };
      const onLeave = () => { inside = false; };
      let text: string | null = null, width = 0, height = 0;
      const offFrame = game.onFrame(() => {
        update();
        const { now: area } = playArea, unit = Math.min(area.width / 1920, area.height / 1080), place = playArea.toLocal(focused === undefined ? { x, y } : pointOf(focused) ?? playArea.middle);
        if (view.label) {
          if (label.textContent !== text) { text = label.textContent; width = label.offsetWidth; height = label.offsetHeight; }
          // Rechts unter dem Zeiger, am Rand auf der anderen Seite
          const dx = place.x + 30 * unit + width > area.width - 10 ? -width - 18 * unit : 30 * unit, dy = place.y + 34 * unit + height > area.height - 10 ? -height - 18 * unit : 34 * unit;
          label.style.transform = `translate(${Math.max(10, place.x + dx)}px, ${Math.max(10, place.y + dy)}px)`;
        }
        if (hand !== undefined) handIcon.style.transform = `translate(${place.x}px, ${place.y}px)`;
      });
      window.addEventListener("pointermove", onMove);
      document.addEventListener("pointerleave", onLeave);
      return () => { offFrame(); window.removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave); highlight.set(undefined); marked = ""; };
    },
  };
}

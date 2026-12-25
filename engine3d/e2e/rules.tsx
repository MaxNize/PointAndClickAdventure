// Vergleicht die 3D-Eingabe mit dem Original der Engine: beide Oberflächen echt eingehängt, je mit eigener Laufzeit im
// selben Spielstand, dieselben Mausereignisse in echtem DOM. Nach jedem Schritt müssen Befehle, Menü, Hand, Sprechblase und Spielstand
// gleich sein. Kein Raycaster und keine Grafik: `pickAt` liefert für einen Klick das Ziel, das auch das SVG meldet.
import { act, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { snapshotState } from "@engine/core/runtime/state.ts";
import { toRoomPoint } from "@engine/render/bindRoom.ts";
import { ContextMenu } from "@engine/render/ContextMenu/index.ts";
import { buildRoomScene } from "@engine/render/current-room/currentRoom.ts";
import { DialogChoices } from "@engine/render/DialogChoices/index.ts";
import { ItemActions } from "@engine/render/ItemActions/index.ts";
import { RoomView } from "@engine/render/RoomView.tsx";
import { SpeechBubble } from "@engine/render/SpeechBubble/index.ts";
import { loadGameContent } from "../src/app/content.ts";
import { createRuntimeHost, type RuntimeHost } from "../src/app/runtimeHost.ts";
import { bindInput } from "../src/input/bindInput.ts";
import type { PickAt } from "../src/input/pick.ts";
import { ItemActions3D } from "../src/ui/ItemActions3D.tsx";
import { createDismissed } from "../src/input/dismissed.ts";
import { SpeechBubble3D } from "../src/ui/SpeechBubble3D.tsx";
import { useContextMenu3D } from "../src/ui/useContextMenu3D.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { content } = loadGameContent();

type Button = "left" | "right";
/** `on`: Ziel-ID, `player`, `leer` (Boden), sonst ein CSS-Selektor in der Oberfläche */
type Step = { click: Button; on: string; twice?: boolean } | { key: string } | { tick: number } | { run: (r: Runtime) => void; name: string };
type Case = { name: string; room?: string; flags?: string[]; items?: string[]; steps: Step[] };

const L = (on: string, twice?: boolean): Step => ({ click: "left", on, ...(twice ? { twice } : {}) }), R = (on: string): Step => ({ click: "right", on });
const T = (ms: number): Step => ({ tick: ms });
const entry = (e: string) => `[data-testid=context-menu] [data-entry="${e}"]`, pick = (i: string) => `[data-testid=context-menu] [data-item="${i}"]`, inv = (i: string) => `[data-inventory-item="${i}"]`;
const say: Step = { name: "Sprechtext", run: (r) => r.runEffects([{ type: "say", text: "Ein Satz, der eine Weile stehen bleibt." }, { type: "say", text: "Und noch einer." }]) };
const cutscene: Step = { name: "Zwischensequenz", run: (r) => r.runEffects([{ type: "startCutscene", cutscene: "theaterstueck" }]) };
const dialog: Step = { name: "Dialog", run: (r) => r.runEffects([{ type: "startDialog", dialog: "hubert-werkstatt" }]) };
const hubert = ["hubert.in-werkstatt"], tools = ["oelkanne", "zahnrad"];

const CASES: Case[] = [
  { name: "Linksklick auf Boden, Lio, Hotspot, Figur, Gegenstand, Ausgang", flags: hubert, steps: [L("leer"), T(300), L("player"), L("hotspot-fass"), T(300), L("kolben"), L("hubert"), L("oelkanne"), L("hotspot-tuer-foyer"), T(9000)] },
  { name: "Doppelklick auf Ziel, Boden und Ausgang", flags: [...hubert, "foyer.intro-gesehen"], steps: [L("hotspot-spender", true), T(100), L("leer", true), T(100), L("hotspot-tuer-foyer", true), T(9000), L("leer", true)] },
  { name: "Klick während eines Sprechtexts überspringt, auch doppelt und rechts", steps: [say, L("hotspot-fass"), L("leer"), say, L("leer", true), say, R("kolben"), R("kolben"), R("kolben")] },
  // In der Sequenz selbst gilt in 3D etwas anderes: Ein Klick beendet nur den Satz, Halten überspringt (src/input/bindHold.test.ts).
  { name: "Nach der übersprungenen Zwischensequenz gilt wieder jeder Klick", room: "buehne", steps: [cutscene, T(500), { name: "überspringen", run: (r) => r.dispatch({ type: "skip" }) }, L("hotspot-vorhang"), T(100), L("leer")] },
  { name: "Rechtsklick öffnet, Klick daneben schließt nur", steps: [R("hotspot-spender"), L("leer"), L("leer"), T(50), R("kolben"), R("hotspot-fass"), R("leer")] },
  { name: "Menüwahl schickt das Verb, Escape schließt", steps: [R("hotspot-spender"), L(entry("use")), T(20000), R("kolben"), { key: "Escape" }, R("kolben"), L(entry("look"))] },
  { name: "Gegenstand benutzen und geben über das Menü", flags: hubert, items: tools, steps: [R("hotspot-siegelpresse"), L(entry("useItem")), L(pick("zahnrad")), T(6000), L("leer"), L("leer"), R("hubert"), L(entry("give")), L(pick("oelkanne"))] },
  { name: "Gegenstand in der Hand: Ziel, leerer Boden, Lio", flags: hubert, items: tools, steps: [R(inv("zahnrad")), L(entry("hold")), L("hotspot-siegelpresse"), T(6000), L("leer"), L("leer"), R(inv("zahnrad")), L(entry("hold")), L("leer"), L("leer"), R(inv("oelkanne")), L(entry("hold")), L("player")] },
  { name: "Hand wird frei: Escape, Rechtsklick, Klick aufs Inventar, Dialog, Raumwechsel", flags: [...hubert, "hubert.erlaubnis"], items: tools, steps: [
    R(inv("zahnrad")), L(entry("hold")), { key: "Escape" }, R(inv("zahnrad")), L(entry("hold")), R("kolben"), { key: "Escape" }, R(inv("zahnrad")), L(entry("hold")), L(inv("oelkanne")),
    R(inv("zahnrad")), L(entry("hold")), dialog, T(20000), L("leer")] },
  { name: "Hand bleibt während eines Sprechtexts", items: tools, steps: [R(inv("zahnrad")), L(entry("hold")), say, L("hotspot-siegelpresse"), L("hotspot-siegelpresse"), L("hotspot-siegelpresse"), T(200)] },
  { name: "Hand verliert den letzten Gegenstand", items: tools, steps: [R(inv("zahnrad")), L(entry("hold")), { name: "weg", run: (r) => r.runEffects([{ type: "removeItem", item: "zahnrad" }]) }, L("hotspot-siegelpresse")] },
  { name: "Dialog mit offener Auswahl: kein Menü, Klick in den Raum verfällt", flags: hubert, items: tools, steps: [dialog, T(30000), R("kolben"), L("leer"), L("hotspot-fass"), R(inv("zahnrad")), L("[data-option]")] },
  { name: "Offenes Menü schließt bei Dialog, Sequenz und Ende", flags: hubert, items: tools, steps: [R("kolben"), dialog, T(30000), { name: "Ende", run: (r) => r.runEffects([{ type: "endGame" }]) }, L("leer"), R("kolben"), R(inv("zahnrad"))] },
  { name: "Kombinieren und Ansehen im Inventar", items: tools, steps: [R(inv("oelkanne")), L(entry("combine")), L(pick("zahnrad")), T(100), L("leer"), L("leer"), R(inv("oelkanne")), L(entry("inspect"))] },
  { name: "Maschinenraum: Hebel, Schacht, Tür", room: "maschinenraum", steps: [R("hotspot-hebel-a"), L(entry("use")), T(6000), L("hotspot-schacht"), T(300), L("hotspot-tuer-foyer"), T(8000)] },
];

type Side = { runtime: Runtime; host: HTMLElement; log: unknown[] };

function start(c: Case): Runtime {
  const room = c.room ?? "werkstatt", r = createRuntime(content, { room, spawn: Object.keys(content.rooms.get(room)!.def.spawns)[0]! });
  for (const f of c.flags ?? []) r.setFlag(f);
  for (const item of c.items ?? []) r.runEffects([{ type: "addItem", item }]);
  return r;
}

function Original({ runtime }: { runtime: Runtime }) {
  const scene = useMemo(() => buildRoomScene(content, content.rooms.get(runtime.state.room)!, runtime), [runtime]);
  return <main className="game" style={{ height: "100%" }}><RoomView room={scene.room} runtime={runtime} /><ItemActions runtime={runtime} content={content} /><SpeechBubble room={scene.room.element} runtime={runtime} content={content} /><DialogChoices runtime={runtime} /></main>;
}

function Ersatz({ host, pickAt }: { host: RuntimeHost; pickAt: PickAt }) {
  const box = useRef<HTMLDivElement>(null), canvas = useMemo(() => document.createElement("canvas"), []);
  const menu = useContextMenu3D(host, pickAt), scene = useMemo(() => ({ headAt: () => ({ x: 400, y: 300 }), onFrame: () => () => {}, dismissed: createDismissed() }), []);
  useLayoutEffect(() => { box.current!.replaceChildren(canvas); }, [canvas]);
  useEffect(() => bindInput(canvas, host, pickAt), [canvas, host, pickAt]);
  return (
    <main style={{ height: "100%" }}>
      <div ref={box} className="room" onContextMenu={menu.open} />
      {menu.menu && <ContextMenu menu={menu.menu} onSelect={menu.select} onClose={menu.close} />}
      <ItemActions3D host={host} pickAt={pickAt} canvas={canvas} />
      <SpeechBubble3D host={host} scene={scene} />
      <DialogChoices runtime={host.runtime} />
    </main>
  );
}

/** Element im Original-SVG, das ein Klick auf dieses Ziel trifft */
function svgElement(root: HTMLElement, on: string): Element {
  const svg = root.querySelector("svg[data-room]")!;
  const e = on === "leer" ? svg : on === "player" ? svg.querySelector('[data-actor="player"]') : svg.querySelector(`#${on}`) ?? svg.querySelector(`[data-character="${on}"], [data-item="${on}"]`);
  if (!e) throw new Error(`Im SVG gibt es kein „${on}“`);
  return e;
}

/** Was Spielende sehen: Menü, Hand, Blase, Auswahl. Dazu Befehle und Spielstand. */
function view({ host, runtime, log }: Side) {
  const menu = host.querySelector<HTMLElement>("[data-testid=context-menu]"), bubble = host.querySelector<HTMLElement>("[data-testid=speech-bubble]")!;
  return {
    befehle: log, stand: snapshotState(runtime.state), hand: host.querySelector("[data-held]")?.getAttribute("data-inventory-item") ?? null,
    menue: menu && { ziel: menu.dataset.target, lage: menu.getAttribute("style"), eintraege: [...menu.querySelectorAll("button")].map((b) => b.textContent) },
    blase: { zu: bubble.hidden, text: bubble.textContent, farbe: bubble.style.color, wer: bubble.getAttribute("data-speech-actor") }, auswahl: [...host.querySelectorAll("[data-option]")].map((b) => b.getAttribute("data-option")),
  };
}

const round = (c: unknown) => JSON.parse(JSON.stringify(c, (_k, v: unknown) => (typeof v === "number" ? Math.round(v * 100) / 100 : v))) as unknown;

/** Spielt einen Fall auf einer Seite durch und gibt den Stand nach jedem Schritt zurück. */
async function record(c: Case, kind: "original" | "ersatz"): Promise<{ label: string; state: string }[]> {
  const box = document.getElementById(kind)!, host = createRuntimeHost(start(c)), { runtime } = host, log: unknown[] = [];
  let next: { target?: string; point: [number, number] } = { point: [0, 0] };
  const pickAt: PickAt = () => ({ ...next, world: undefined as never });
  host.onCommand((cmd, r) => log.push([cmd, r.ok || r.error.code]));
  // Das SVG für den Bildpunkt gibt es auf beiden Seiten: Der Ersatz bekommt denselben Punkt, den das Original ausrechnet.
  const ruler = kind === "ersatz" ? buildRoomScene(content, content.rooms.get(runtime.state.room)!, runtime).room.element : undefined;
  if (ruler) document.getElementById("original")!.replaceChildren(ruler);
  const root = createRoot(box), side: Side = { host: box, runtime, log };
  await act(() => root.render(kind === "original" ? <Original runtime={runtime} /> : <Ersatz host={host} pickAt={pickAt} />));
  const out: { label: string; state: string }[] = [];
  for (const [i, step] of c.steps.entries()) {
    let label = `Schritt ${i + 1}: `;
    if ("click" in step) {
      label += `${step.click === "left" ? "Linksklick" : "Rechtsklick"} auf ${step.on}${step.twice ? ", doppelt" : ""}`;
      const at = { bubbles: true, cancelable: true, clientX: 420, clientY: 260, button: step.click === "left" ? 0 : 2 };
      for (let n = 0; n < (step.twice ? 2 : 1); n++) {
        let target: Element | null;
        if (step.on.startsWith("[")) target = box.querySelector(step.on);
        else if (kind === "original") target = svgElement(box, step.on);
        else {
          next = { point: toRoomPoint(ruler!, at.clientX, at.clientY) as [number, number], ...(step.on === "leer" || step.on === "player" ? {} : { target: step.on }) };
          target = box.querySelector("canvas");
        }
        if (!target) { out.push({ label, state: `„${step.on}“ fehlt` }); return finish(); }
        await act(() => { target.dispatchEvent(new MouseEvent(step.click === "left" ? "click" : "contextmenu", at)); });
      }
    } else if ("key" in step) {
      label += `Taste ${step.key}`;
      await act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: step.key })); });
    } else if ("tick" in step) {
      label += `${step.tick} ms`;
      await act(() => { for (let t = 0; t < step.tick; t += 20) runtime.tick(20); });
    } else {
      label += step.name;
      await act(() => step.run(runtime));
    }
    out.push({ label, state: JSON.stringify(round(view(side))) });
  }
  return finish();
  async function finish() { await act(() => root.unmount()); document.getElementById("original")!.replaceChildren(); return out; }
}

async function runCase(c: Case): Promise<string[]> {
  // Nacheinander, nicht nebeneinander: Menü und Hand hören am Fenster und würden sich sonst gegenseitig schließen.
  const original = await record(c, "original"), ersatz = await record(c, "ersatz");
  for (const [i, o] of original.entries()) {
    if (o.state.endsWith("fehlt")) return [`${c.name}, ${o.label}: im Original nicht vorhanden, der Fall ist falsch gebaut`];
    if (o.state !== ersatz[i]?.state) return [`${c.name}, ${o.label}:\n    Original ${o.state}\n    Ersatz   ${ersatz[i]?.state}`];
  }
  return original.at(-1)!.state.startsWith('{"befehle":[]') ? [`${c.name}: Der Fall löst keinen einzigen Befehl aus`] : [];
}

const run = async () => {
  const problems: string[] = [];
  for (const c of CASES) problems.push(...(await runCase(c)));
  return { cases: CASES.length, steps: CASES.reduce((n, c) => n + c.steps.length, 0), problems };
};
(window as unknown as { __regeln: Promise<unknown> }).__regeln = run();

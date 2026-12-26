// Hörprobenseite klang.html: jeder Baustein und jede Raumstimmung zum Anklicken.
import { composeRooms } from "../../../world/room3d.ts";
import { readWorldFiles } from "../../../world/worldFiles.ts";
import { createBank } from "../bank.ts";
import { BLOCKS, isLooping, renderBlock, type BlockKind, type Clip } from "../blocks/index.ts";
import { planRoom } from "../cues.ts";
import { createMixer, type Mixer, type Voice } from "../mixer.ts";
import { loudness } from "../store.ts";
import { measureRoom, type RoomLevel } from "./measure.ts";
import { draw } from "./picture.ts";
import { record } from "./record.ts";
import { hitsOf, NEW, sceneSeconds, SCENES } from "./scenes.ts";
import { TAKES, type Take } from "./takes.ts";

const GROUPS: [BlockKind, string][] = [["music", "Musik"], ["loop", "Dauerklänge"], ["hit", "Einzelne Geräusche"], ["floor", "Schritte"], ["hall", "Nachhall"]];
const $ = (id: string) => document.getElementById(id)!;
type Props = { className?: string; type?: string; disabled?: boolean; min?: string; max?: string; step?: string; value?: string; onclick?: () => void };
const el = <K extends "div" | "h2" | "b" | "small" | "button" | "canvas" | "input" | "select" | "label">(tag: K, props: Props = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...children);
  return e;
};
const bank = createBank(), { rooms } = composeRooms(readWorldFiles());
// Die Seite zeigt das gewählte Spiel (`npm run spiel -- hauptspiel`), Abläufe der anderen Spiele lässt sie weg.
const scenes = SCENES.filter((s) => rooms.has(s.room)), takes = TAKES.filter((t) => rooms.has(t.room)), rendered = new Map<string, Clip>();
const recordTake = (take: Take) => record(take, rooms.get(take.room)!.room, (name, n) => {
  const variant = n % (BLOCKS[name]?.variants ?? 1), id = `${name}/${variant}`, clip = rendered.get(id) ?? renderBlock(name, variant);
  rendered.set(id, clip);
  return clip;
});
let mixer: Mixer | undefined, volume = 0.7, hall = "";
const running = new Map<HTMLButtonElement, Voice[]>();

/** Erst beim ersten Klick, vorher erlaubt der Browser keinen Ton. */
const desk = () => {
  if (!mixer) { mixer = createMixer(new AudioContext()); mixer.setMaster(loudness({ muted: false, volume }), 0); mixer.setHearing("trocken", "open", 0); }
  return mixer;
};
/** Je Nachhall ein Raum im Mischpult */
async function roomWith(name: string, send: number): Promise<string> {
  if (!name) return "trocken";
  const m = desk(), id = `${name}/${send}`;
  m.setHall(id, (await bank.want(name))[0]!, send);
  m.setHearing(id, "open", 0);
  return id;
}
const halt = (button: HTMLButtonElement) => { running.get(button)?.forEach((v) => v.stop(0.3)); running.delete(button); button.ariaPressed = "false"; };

function probe(name: string, about: string, play: (n: number) => Promise<Voice[]>, loops: boolean): { button: HTMLButtonElement; canvas: HTMLCanvasElement } {
  const canvas = el("canvas"), button = el("button", { className: "probe", type: "button", disabled: true }, el("b", {}, NEW.has(name) ? `${name} · neu` : name), el("small", {}, about));
  button.dataset.name = name;
  let n = 0;
  button.onclick = async () => {
    desk();
    if (running.has(button)) return halt(button);
    const voices = await play(n++);
    if (loops) { running.set(button, voices); button.ariaPressed = "true"; }
  };
  return { button, canvas };
}

function showBlocks(): Promise<void>[] {
  return GROUPS.flatMap(([kind, title]) => {
    const list = el("div", { className: "list" });
    $("blocks").append(el("h2", {}, title), list);
    return Object.entries(BLOCKS).filter(([, b]) => b.kind === kind).map(async ([name, block]) => {
      const variants = block.variants ?? 1, about = `${block.about}. ${block.seconds.toFixed(1).replace(".", ",")} s${variants > 1 ? `, ${variants} Fassungen` : ""}`;
      const { button, canvas } = probe(name, about, async (n) => {
        const clips = await bank.want(name), m = desk();
        // Nachhall hört man nur an einem Geräusch, hier an einem Händeklatschen.
        if (kind === "hall") return [m.play(await roomWith(name, 0.4), (await bank.want("klatschen"))[0]!)];
        const room = await roomWith(kind === "music" ? "" : hall, 0.3);
        if (kind === "floor") return Array.from({ length: 6 }, (_, i) => m.play(room, clips[(n + i) % clips.length]!, { delay: i * 0.48 }));
        return [m.play(room, clips[n % clips.length]!, { loop: isLooping(block), fadeIn: isLooping(block) ? 0.2 : 0 })];
      }, isLooping(block));
      list.append(button);
      button.append(canvas);
      draw(canvas, (await bank.want(name))[0]!);
      button.disabled = false;
    });
  });
}

function showRooms(): void {
  const list = el("div", { className: "list" });
  $("rooms").append(el("h2", {}, "Räume, alle Dauerklänge zusammen"), list);
  for (const [id, { room }] of rooms) {
    const cues = planRoom(room), all = [...cues.loops, ...(cues.music ? [cues.music] : [])];
    if (!all.length) continue;
    const { button } = probe(id, all.map((c) => c.def.sound).join(", "), async () => {
      const m = desk(), where = await roomWith(cues.hall?.def.sound ?? "", cues.hall?.def.gain ?? 0);
      return Promise.all(all.map(async (c) => m.play(where, (await bank.want(c.def.sound))[0]!, { gain: c.def.gain, loop: true, fadeIn: 1, music: c === cues.music })));
    }, true);
    button.disabled = false;
    list.append(button);
  }
}

/** Ganze Abläufe mit Nachhall und Takt des Raums. Ohne Ort, im Spiel kommt die Richtung dazu. */
function showScenes(): void {
  const list = el("div", { className: "list" });
  if (scenes.length) $("scenes").append(el("h2", {}, "Neu: Abläufe wie im Spiel"), list);
  for (const scene of scenes) {
    const { room } = rooms.get(scene.room)!, cues = planRoom(room), hits = hitsOf(scene, room, cues), seconds = Math.round(sceneSeconds(scene));
    const { button } = probe(scene.title, `${scene.about}. ${seconds} s`, async () => {
      // Erst alles laden, dann gemeinsam starten, sonst verrutscht der Takt.
      const m = desk(), clips = new Map(await Promise.all([...new Set(hits.map((h) => h.sound))].map(async (n) => [n, await bank.want(n)] as const)));
      const where = await roomWith(cues.hall?.def.sound ?? "", cues.hall?.def.gain ?? 0);
      const voices = hits.map((h, i) => {
        const of = clips.get(h.sound)!, voice = m.play(where, of[i % of.length]!, { gain: h.gain, delay: h.delay, ...(h.loop ? { loop: true, fadeIn: 0.8 } : {}) });
        return { voice, h };
      });
      const ends = voices.filter(({ h }) => h.loop).map(({ voice, h }) => setTimeout(() => voice.stop(0.8), (h.delay + h.loop!) * 1000));
      const done = setTimeout(() => halt(button), (sceneSeconds(scene) + 2) * 1000);
      return [...voices.map(({ voice }) => voice), { setGain() {}, setRate() {}, stop() { ends.forEach(clearTimeout); clearTimeout(done); } }];
    }, true);
    button.disabled = false;
    list.append(button);
  }
}

/** Aufnahmen mit Weg, Orten und Nachhall wie im Spiel, erst beim Klick gerechnet */
function showTakes(): void {
  const list = el("div", { className: "list" });
  if (takes.length) $("scenes").append(el("h2", {}, "Gang durch den Raum"), list);
  for (const take of takes) {
    const { button } = probe(take.title, `Mit Weg, Orten und Nachhall wie im Spiel. ${take.seconds} s`, async () => {
      const audio = await recordTake(take);
      return [desk().play("trocken", { rate: audio.sampleRate, channels: [0, 1].map((c) => audio.getChannelData(c)) as Clip["channels"] })];
    }, true);
    button.disabled = false;
    list.append(button);
  }
}

const slider = el("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(volume) });
slider.oninput = () => { volume = Number(slider.value); mixer?.setMaster(loudness({ muted: false, volume })); };
const halls = el("select", {}, new Option("trocken", ""), ...Object.keys(BLOCKS).filter((n) => BLOCKS[n]!.kind === "hall").map((n) => new Option(n, n)));
halls.onchange = () => { hall = halls.value; };
$("bar").append(el("label", {}, "Lautstärke ", slider), el("label", {}, "Geräusche im Raum ", halls), el("button", { type: "button", onclick: () => [...running.keys()].forEach(halt) }, "Alles anhalten"));
showScenes();
showTakes();
showRooms();
// `?messen`: nur die Messung, ohne Bilder
const ready = Promise.all(location.search === "?messen" ? [] : showBlocks()).then(() => undefined);

/** Für tools/check/steps/klang.mjs und tools/shots/hoerproben.mjs */
declare global { interface Window { __klang?: { ready: Promise<void>; /** `only`: nur diese Räume */ levels(only: readonly string[]): Promise<RoomLevel[]>; running(): number; takes: string[]; take(file: string): Promise<{ rate: number; channels: Float32Array[] }> } } }
window.__klang = {
  ready, running: () => running.size, takes: takes.map((t) => t.file),
  async take(file) { const audio = await recordTake(takes.find((t) => t.file === file)!); return { rate: audio.sampleRate, channels: [0, 1].map((c) => audio.getChannelData(c)) }; },
  async levels(only) {
    const cached = new Map<string, Clip>(), out: RoomLevel[] = [];
    for (const [id, { room }] of rooms) if (only.includes(id) && Object.keys(room.sounds).length) for (const v of [0.7, 1]) out.push(await measureRoom(id, room, v, cached));
    return out;
  },
};

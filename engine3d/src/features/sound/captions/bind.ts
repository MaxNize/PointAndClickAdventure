// Verbindet die Geräusche mit der Seite: Ort im Bild, freier Platz, Blende, je Text ein Element. Solange nichts klingt, was einen Text
// hat, tut es nichts.
import type { Game } from "../../../app/game.ts";
import { playArea } from "../../../app/playArea.ts";
import { blocksIn, BUTTONS } from "../../../ui/bubbleRoom.ts";
import { bubbleScale, type Block } from "../../../ui/project.ts";
import { createAnnouncer } from "./announce.ts";
import type { Heard } from "./heard.ts";
import { captionBoard } from "./index.ts";
import { lookOf, type Size } from "./layout.ts";
import { placeOf, type Placed, type Side } from "./project.ts";
import { createShow, type Wanted } from "./show.ts";

/** Was Texte frei halten. Ob es noch da steht, fragt die Seite nur alle LOOK_AGAIN Sekunden, das Messen kostet. */
const KEEP_FREE = `${BUTTONS}, .speech-bubble, .dialog-choices`, LOOK_AGAIN = 0.2;
/** Rand der Fläche in Einheiten eines 1080 hohen Bilds */
const EDGE = 36;

type Line = { element: HTMLElement; key: string; size: Size; opacity: number; side?: Side | undefined };

export function bindCaptions(layer: HTMLElement, voice: HTMLElement, game: Pick<Game, "onFrame" | "ctx">): () => void {
  const lines = new Map<string, Line>(), show = createShow(), announcer = createAnnouncer();
  let blocks: Block[] = [], age = Infinity;

  /** Legt das Element an und misst es, nur bei neuem Text oder neuer Größe der Fläche. */
  function lineOf({ id, caption: { text, loud } }: Heard): Line {
    const view = playArea.now, key = `${view.width}x${view.height} ${devicePixelRatio} ${loud} ${text}`, known = lines.get(id);
    if (known?.key === key) return known;
    const element = known?.element ?? layer.appendChild(document.createElement("span")), { font, opacity } = lookOf(loud, view, devicePixelRatio);
    element.textContent = text;
    element.dataset.loud = String(loud);
    element.style.fontSize = `${font}px`;
    if (!known) element.style.opacity = "0";
    const line = { element, key, opacity, size: { width: element.offsetWidth, height: element.offsetHeight }, side: known?.side };
    lines.set(id, line);
    return line;
  }
  function draw(dt: number, wanted: readonly Wanted[]) {
    const { width, height } = playArea.now, edge = EDGE * bubbleScale(playArea.now), sharp = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio;
    const shown = new Set<string>();
    for (const { id, at, opacity } of show.step(dt, wanted, blocks, { left: edge, top: edge, right: width - edge, bottom: height - edge })) {
      const { element, size } = lines.get(id)!;
      shown.add(id);
      // Auf ganze Bildpunkte, sonst flimmert die Schrift.
      element.style.transform = `translate(${sharp(at.x - size.width / 2)}px, ${sharp(at.y - size.height / 2)}px)`;
      element.style.opacity = opacity.toFixed(3);
    }
    for (const [id, { element }] of lines) if (!shown.has(id)) { element.remove(); lines.delete(id); }
  }
  const frame = ({ dt }: { dt: number }) => {
    const { heard } = captionBoard, { width, height } = playArea.now;
    const spots = heard.map((h): { h: Heard; line: Line; where: Placed } => { const line = lineOf(h), where = placeOf(game.ctx.camera, h.at, line.side); line.side = where.side; return { h, line, where }; });
    const said = announcer.step(dt, spots.map(({ h, where }) => ({ id: h.id, text: h.caption.text, where })));
    if (voice.textContent !== said) voice.textContent = said;
    if (!lines.size) return;
    age += dt;
    if (age > LOOK_AGAIN) { age = 0; blocks = blocksIn(layer.parentElement, KEEP_FREE); }
    draw(dt, spots.map(({ h, line, where }) => ({ id: h.id, at: { x: where.x * width, y: where.y * height }, size: line.size, opacity: line.opacity })));
  };
  const off = game.onFrame(frame);
  return () => { off(); layer.replaceChildren(); voice.textContent = ""; lines.clear(); };
}

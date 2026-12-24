// Schirmt das Spiel ab, solange der Titel ins Spiel übergeht (Phase „opening“ in ui/title/gate.ts): Der Kern nimmt keine Befehle
// an, Knöpfe und Inventar sind ausgeblendet. Es hängt allein an der Phase des Titels. Bricht die Eröffnung mit einem Fehler ab,
// geht deshalb trotzdem alles weiter, auch das Vorwärmen der übrigen Räume. Wirft sie in `update`, `draw` oder einer
// Bildfunktion, beendet der Schirm sie selbst: Plätze am Pult frei, abräumen, Fehler an den Titel. Danach ruft er sie nicht mehr auf.
import type { RuntimeHost } from "../../app/runtimeHost.ts";
import type { TitleGate } from "../../ui/title/gate.ts";
import type { Opening } from "../../world/gameExtras.ts";
import type { OwnSeats } from "./desk.ts";

export type GuardDeps = {
  gate: Pick<TitleGate, "view" | "subscribe" | "abort">;
  host: Pick<RuntimeHost, "hold">;
  /** Die Plätze der Eröffnung am Kamerapult. Am Ende gibt der Schirm frei, was sie vergessen hat. */ seats?: Pick<OwnSeats, "close" | "check">;
  /** Hört alle Klicks vor dem Spiel */ page?: EventTarget;
  /** Trägt `data-hide-ui`, solange die Oberfläche weg ist (ui/game3d.css) */ root?: { dataset: DOMStringMap };
};

/** So lange nach dem Loslassen (ms) kann der Klick noch kommen: Beim Antippen ist er ein eigenes, späteres Ereignis. */
export const CLICK_MS = 400;

/**
 * Klick, Menü und Taste, mit denen die Eröffnung endet, erreichen das Spiel nicht. Ein Druck gehört dazu, bis sein Klick da ist,
 * spätestens `CLICK_MS` nach dem Loslassen. Danach oder mit dem nächsten Druck hört der Schirm auf.
 */
function watchInput(page: EventTarget) {
  const stop = new AbortController(), first = { signal: stop.signal, capture: true };
  let pressed = false, over = false, key: Event | undefined, timer: ReturnType<typeof setTimeout> | undefined;
  const swallow = (e: Event) => { e.stopImmediatePropagation(); e.preventDefault(); };
  const settle = () => { clearTimeout(timer); pressed = false; if (over) stop.abort(); };
  page.addEventListener("pointerdown", () => { settle(); pressed = true; }, first);
  for (const up of ["pointerup", "pointercancel"]) page.addEventListener(up, () => { clearTimeout(timer); timer = setTimeout(settle, CLICK_MS); }, first);
  page.addEventListener("click", (e) => {
    if ((e as MouseEvent).detail === 0) return; // von der Tastatur
    if (over) swallow(e);
    settle();
  }, first);
  page.addEventListener("contextmenu", (e) => { if (over) swallow(e); }, first);
  page.addEventListener("keydown", (e) => { key = e; }, first);
  return {
    /** Die Taste, die gerade noch läuft, hört hier auf: Hilfe und Grafikmenü hören erst nach der Eröffnung zu. Ist sie schon durch, bewirkt das nichts. */
    stopKey() { if (key) swallow(key); },
    finish() { over = true; if (!pressed) stop.abort(); },
    dispose() { clearTimeout(timer); stop.abort(); },
  };
}

export function guardOpening(own: Opening, { gate, host, seats, page = window, root = document.documentElement }: GuardDeps): Opening {
  const input = watchInput(page);
  let release: (() => void) | undefined, broken = false;
  const running = () => gate.view.phase === "opening";

  const end = (free: () => void) => {
    release = undefined;
    delete root.dataset.hideUi;
    off();
    input.stopKey();
    seats?.close();
    // Erst nach dem Ereignis, das die Eröffnung gerade beendet: Derselbe Klick käme sonst noch im Spiel an.
    setTimeout(() => { input.finish(); free(); });
  };
  const off = gate.subscribe(() => {
    if (running() && !release) {
      release = host.hold("eroeffnung");
      if (!own.keepsUi) root.dataset.hideUi = "";
    } else if (!running() && release) end(release);
  });

  /** Ohne das bliebe die Bildschleife stehen (app/startGame.ts). Die Plätze sofort, noch in diesem Bild rechnet das Pult mit ihnen. */
  const attempt = (step: () => void) => {
    if (broken) return;
    try { step(); } catch (e) {
      broken = true;
      seats?.close();
      gate.abort(e);
      try { own.dispose(); } catch (left) { console.error(`title.opening-failed: Die abgebrochene Eröffnung lässt sich nicht abräumen: ${String(left)}`); }
    }
  };
  return {
    update(dt) { attempt(() => own.update(dt)); },
    draw() { attempt(() => { seats?.check(); own.draw?.(); }); },
    get moving() { return running() && (own.moving ?? true); },
    dispose() {
      if (release) end(release); else { off(); input.dispose(); }
      seats?.close();
      if (!broken) own.dispose();
    },
  };
}

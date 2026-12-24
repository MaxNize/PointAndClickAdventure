// Schirmt das Spiel ab, solange der Titel ins Spiel übergeht (Phase „opening“ in ui/title/gate.ts): Der Kern nimmt keine Befehle
// an, Knöpfe und Inventar sind ausgeblendet. Es hängt allein an der Phase des Titels. Bricht die Eröffnung mit einem Fehler ab,
// geht deshalb trotzdem alles weiter, auch das Vorwärmen der übrigen Räume.
import type { RuntimeHost } from "../../app/runtimeHost.ts";
import type { TitleGate } from "../../ui/title/gate.ts";
import type { Opening } from "../../world/gameExtras.ts";

export type GuardDeps = {
  gate: Pick<TitleGate, "view" | "subscribe">;
  host: Pick<RuntimeHost, "hold">;
  /** Hört alle Klicks vor dem Spiel */ page?: EventTarget;
  /** Trägt `data-hide-ui`, solange die Oberfläche weg ist (ui/game3d.css) */ root?: { dataset: DOMStringMap };
};

/** Klick und Menü, die noch zum laufenden Druck auf die Maus gehören, erreichen das Spiel nicht. Der nächste Druck gilt wieder. */
function ignorePress(page: EventTarget, stop: AbortController): void {
  const { signal } = stop, first = { signal, capture: true };
  const swallow = (e: Event) => { if ((e as MouseEvent).detail === 0 && e.type === "click") return; e.stopImmediatePropagation(); e.preventDefault(); };
  page.addEventListener("click", swallow, first);
  page.addEventListener("contextmenu", swallow, first);
  page.addEventListener("pointerdown", () => stop.abort(), first);
}

export function guardOpening(own: Opening, { gate, host, page = window, root = document.documentElement }: GuardDeps): Opening {
  const stop = new AbortController(), { signal } = stop;
  let release: (() => void) | undefined, pressed = false;
  const running = () => gate.view.phase === "opening";
  page.addEventListener("pointerdown", () => { pressed = true; }, { signal, capture: true });
  for (const up of ["pointerup", "pointercancel"]) page.addEventListener(up, () => { pressed = false; }, { signal, capture: true });

  const end = (free: () => void) => {
    release = undefined;
    delete root.dataset.hideUi;
    off();
    // Erst nach dem Ereignis, das die Eröffnung gerade beendet: Derselbe Klick und dieselbe Taste kämen sonst noch im Spiel an.
    setTimeout(() => { if (pressed) ignorePress(page, stop); else stop.abort(); free(); });
  };
  const off = gate.subscribe(() => {
    if (running() && !release) {
      release = host.hold("eroeffnung");
      if (!own.keepsUi) root.dataset.hideUi = "";
    } else if (!running() && release) end(release);
  });

  return {
    update: (dt) => own.update(dt),
    draw: () => own.draw?.(),
    get moving() { return running() && (own.moving ?? false); },
    dispose() { if (release) end(release); else { off(); stop.abort(); } own.dispose(); },
  };
}

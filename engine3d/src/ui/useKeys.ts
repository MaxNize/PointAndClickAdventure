// Tasten im Spiel: Pfeile in Menü und Antworten, Ziffern für Antworten, Leertaste und Eingabe beim Reden. Die Teile der
// Engine haben dafür nur Knöpfe, hier kommt der Fokus dazu. Entschieden wird weiter dort, die Tasten lösen Klicks aus.
import { useEffect } from "react";
import { leftClickAction } from "@engine/render/input/rightClick.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import { endSpeech } from "../input/sequence.ts";

/** Nächster Eintrag im Kreis. Ohne Fokus (`-1`) beginnt es am Anfang oder Ende. */
export const nextIndex = (at: number, step: 1 | -1, count: number) => (at < 0 ? (step > 0 ? 0 : count - 1) : (at + step + count) % count);

/** Diese Tasten gehören einem Fenster oder dem Knopf „Ohne Zeitdruck“, der auch gilt, solange jemand spricht (FA-E-85). */
const isElsewhere = () => document.querySelector("dialog[open]") !== null || document.activeElement?.matches(".timing__calm");

/** `started`: Der Titel ist weg. `onHeldKey`: Taste während der Türfahrt. */
export function useKeys(host: RuntimeHost, started: () => boolean, onHeldKey: () => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!started() || e.ctrlKey || e.altKey || e.metaKey || isElsewhere()) return;
      const list = document.querySelector(".context-menu") ?? document.querySelector(".dialog-choices");
      const entries = [...(list?.querySelectorAll("button") ?? [])];
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : undefined;
      if (step && entries.length) {
        e.preventDefault();
        entries[nextIndex(entries.indexOf(document.activeElement as HTMLButtonElement), step, entries.length)]!.focus();
        return;
      }
      if (/^[1-9]$/.test(e.key) && list?.matches(".dialog-choices")) return void entries[Number(e.key) - 1]?.click();
      if ((e.key !== " " && e.key !== "Enter") || e.repeat || entries.includes(document.activeElement as HTMLButtonElement)) return;
      const action = host.held ? "hurry" : leftClickAction(host.runtime);
      if (action === "command" || action === "none") return;
      // Vor dem Knopf, der gerade den Fokus hat, sonst öffnete die Taste zugleich ein Menü.
      e.preventDefault();
      e.stopPropagation();
      if (action === "hurry") onHeldKey(); else endSpeech(host.runtime);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [host, started, onHeldKey]);
}

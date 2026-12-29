// Zwei Messingknöpfe und eine Zeile unter dem Brett (FA-E-62): erst die Hilfe, sonst was gerade jemand sagt. Bestätigen geht erst, wenn
// alles liegt. Nichts hier sagt je, was falsch liegt, auch nicht der Text für Vorleser. Aussehen: ui/styles/roomBoard.css.

export type Panel = ReturnType<typeof createPanel>;
export function createPanel({ confirm, close }: { confirm(): void; close(): void }) {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, name = "") => { const e = document.createElement(tag); e.className = name; return e; };
  const button = (text: string, run: () => void) => { const b = el("button"); b.type = "button"; b.textContent = text; b.addEventListener("click", run); return b; };
  /** Der Tisch ringsum sinkt ins Dunkle, die Unterlage bleibt hell. Liegt über dem Bild und unter der übrigen Oberfläche. */
  const dusk = el("div", "room-board-dusk"), root = el("div", "room-board"), help = el("p", "room-board__help"), said = el("p", "room-board__said"), told = el("p", "room-board__told"), row = el("div");
  const ready = button("", confirm), away = button("Weglegen", close);
  root.hidden = dusk.hidden = true; root.dataset.testid = "room-board";
  root.setAttribute("role", "group"); root.setAttribute("aria-label", "Brett");
  said.setAttribute("role", "status"); told.setAttribute("role", "status");
  row.append(ready, away); root.append(help, said, told, row);
  const game = () => document.querySelector(".game3d");
  const attach = () => { if (!root.isConnected) game()?.append(root); if (!dusk.isConnected) game()?.querySelector("canvas")?.after(dusk); };
  const write = (e: HTMLElement, text: string) => { if (e.textContent !== text) e.textContent = text; };
  return {
    root,
    show(on: boolean) { attach(); root.hidden = !on; },
    /** Dunkelt ringsum ab und nimmt die übrige Oberfläche weg */
    dusk(on: boolean) { if (on) attach(); dusk.hidden = !on; game()?.classList.toggle("room-board-open", on); },
    /** Hat jemand ein Stück genommen, wenn möglich gedreht und abgelegt, weiß er, wie es geht. */
    known(all: boolean) { help.classList.toggle("known", all); },
    /** Mit `turns` steht dabei, wie man dreht. */
    help(turns: boolean) { write(help, `Ziehen oder anklicken. ${turns ? "Drehen mit Rad, Rechtsklick oder Q und E. " : ""}Tasten: Tab, Eingabe, Pfeile.`); },
    label(text: string) { write(ready, text); },
    ready(all: boolean) { ready.disabled = !all; },
    /** Was jemand gerade sagt oder warum ein Stück nicht passt, steht statt der Hilfe da: Seine Blase wäre nicht im Bild. */
    say(text = "") { write(said, text); help.hidden = text !== ""; },
    /** Nur für Vorleser: welches Stück gerade gewählt ist, wo es liegt und wie */
    tell(text = "") { write(told, text); },
    dispose() { root.remove(); dusk.remove(); game()?.classList.remove("room-board-open"); },
  };
}

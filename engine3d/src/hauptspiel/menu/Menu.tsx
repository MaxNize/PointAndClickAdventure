// Was unter der Linie steht: die Punkte des Menüs, die Rückfrage vor einem neuen Spiel und Sätze zum Spielstand (docs/vertrag/spielstand.md).
import type { SavedOffer, SoundStore } from "../../world/gameExtras.ts";
import { askFresh } from "../../ui/pause/words.ts";
import { Lettering } from "../brand/Wordmark.tsx";
import { CREDITS, named } from "./credits.ts";
import { Credits, SoundPanel } from "./panels.tsx";
import type { Menu } from "./useMenu.ts";
import "./menu.css";
import "./graphics.css";

/** `active`: Die Punkte lassen sich wählen. `shown`: Sie sind auch zu sehen */
type Props = { menu: Menu; active: boolean; shown: boolean; saved: SavedOffer | undefined; sound: SoundStore | undefined };

const Row = ({ menu: { entries, at, row, pick, run, view }, active }: Pick<Props, "menu" | "active">) => (
  <nav ref={row} className="menu__row" aria-label="Hauptmenü">
    {entries.map((e, i) => (
      <button key={`${view} ${e.act}`} type="button" disabled={!active} data-testid={e.testid} aria-label={e.hint ? `${e.label}, ${e.hint}` : e.label} data-on={i === at || undefined} onPointerEnter={() => pick(i)} onFocus={() => pick(i)} onClick={() => run(e)}>
        <Lettering word={e.word} />{e.hint && <small>{e.hint}</small>}
      </button>
    ))}
  </nav>
);
/** Warum ein Stand nicht lädt oder was ihm fehlt */
function Word({ saved }: { saved: SavedOffer }) {
  if ("problem" in saved) return <p className="menu__word" role="alert" data-testid="title-problem">{saved.problem}</p>;
  return saved.note ? <p className="menu__word" role="status" data-testid="title-changed">{saved.note}</p> : null;
}
const Ask = ({ saved }: Pick<Props, "saved">) => <p id="menu-ask" className="menu__ask">{askFresh(saved !== undefined && "resume" in saved && saved.isShort === true)}</p>;
export function MenuFoot({ menu, active, shown, saved, sound }: Props) {
  const { view } = menu, asks = view === "neu";
  return (
    <>
      {view === "mitwirkende" && <Credits credits={named(CREDITS)} />}
      {view === "ton" && sound && <SoundPanel sound={sound} />}
      <div className="menu__foot" data-shown={shown || undefined} {...(asks && { role: "alertdialog", "aria-labelledby": "menu-ask" })}>
        {asks && <Ask saved={saved} />}
        <Row key={view} menu={menu} active={active} />
        {view === "start" && saved && <Word saved={saved} />}
      </div>
    </>
  );
}

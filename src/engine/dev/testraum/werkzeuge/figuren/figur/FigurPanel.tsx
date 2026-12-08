// Werkzeug „Figur“ des Testraums (FA-DEV-17): wählt die Spielfigur. Ein Wechsel baut die Laufzeit neu auf (`restage`),
// die neue Figur steht dort, wo die alte stand. Darunter Hinweise und die Fehler des Validators zu dieser Figur.
import { setPlayer } from "../../../setup/setup.ts";
import type { TestraumContext } from "../../../shell/tool.ts";
import { characterErrors, characterNotes, characterOptions } from "./figur.ts";

export function FigurPanel({ ctx }: { ctx: TestraumContext }) {
  const { content, errors } = ctx.base;
  const player = ctx.setup.player;
  const problems = characterErrors(errors, player);
  return (
    <>
      <label>
        Spielfigur
        <select data-testid="testraum-figur" value={player} onChange={(e) => ctx.restage(setPlayer(e.target.value))}>
          <option value="">(keine Figur)</option>
          {characterOptions(content).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.id})
            </option>
          ))}
        </select>
      </label>
      {content.characters.size === 0 && <p className="tr-note">Keine Figur unter content/characters/.</p>}
      {characterNotes(content.characters.get(player)).map((note) => (
        <p key={note} className="tr-note" data-testid="testraum-figur-hinweis">
          {note}
        </p>
      ))}
      {problems.length > 0 && (
        <ul className="tr-problems" aria-label="Fehler der Figur">
          {problems.map((e, i) => (
            <li key={i} data-code={e.code}>
              <code>{e.code}</code> {e.file.slice(`content/characters/${player}/`.length)}: {e.message}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

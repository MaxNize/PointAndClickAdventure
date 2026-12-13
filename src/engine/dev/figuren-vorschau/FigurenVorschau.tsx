// Figuren-Vorschau (FA-DEV-15): spielt jede Animation jeder Figur je Ansicht ab, wie sie in animations.json steht.
// Nur im Entwicklungs-Build, erreichbar über `/?dev=figuren`. main.tsx lädt die Seite dynamisch, der
// Produktions-Build enthält sie nicht (FA-DEV-06).
import type { CharacterEntry } from "../../core/content/load.ts";
import { PivotEditor } from "../drehpunkte/PivotEditor.tsx";
import { ErrorList } from "../../render/ErrorList.tsx";
import { previewEntries } from "./entries.ts";
import { PreviewCard } from "./PreviewCard.tsx";
import { previewContent } from "./previewContent.ts";
import "./figurenVorschau.css";

function Note({ entry }: { entry: CharacterEntry }) {
  if (entry.svg === undefined) return <p className="fv-note">character.svg fehlt neben character.json.</p>;
  if (!entry.animations) return <p className="fv-note">Keine animations.json neben character.json.</p>;
  return null;
}

function CharacterSection({ id, entry }: { id: string; entry: CharacterEntry }) {
  const svg = entry.svg;
  const entries = svg === undefined ? [] : previewEntries(entry.animations);
  return (
    <section className="fv-character" data-preview-character={id}>
      <h2>
        {entry.def.name} <code>{id}</code>
      </h2>
      <Note entry={entry} />
      {svg !== undefined && <PivotEditor characterId={id} entry={entry} svg={svg} />}
      <div className="fv-grid">
        {entries.map((e) => (
          <PreviewCard key={`${e.animation}/${e.view}`} characterId={id} character={entry} svg={svg!} {...e} />
        ))}
      </div>
    </section>
  );
}

export default function FigurenVorschau() {
  const { content, errors } = previewContent;
  const characters = [...content.characters].sort(([a], [b]) => a.localeCompare(b));
  return (
    <main className="figuren-vorschau" data-testid="figuren-vorschau">
      <header>
        <h1>Figuren-Vorschau</h1>
        <p>
          Jede Animation aus animations.json je Ansicht. Nur im Entwicklungs-Build. Figuren auf einer Bühne laufen lassen:{" "}
          <a href="?dev=testraum">Testraum</a>
        </p>
      </header>
      {characters.length === 0 && <p className="fv-note">Keine Figur unter content/characters/.</p>}
      {characters.map(([id, entry]) => (
        <CharacterSection key={id} id={id} entry={entry} />
      ))}
      <ErrorList errors={errors} />
    </main>
  );
}

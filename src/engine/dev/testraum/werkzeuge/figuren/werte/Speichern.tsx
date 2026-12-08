// Speichern im Werkzeug „Werte“ (FA-DEV-22): Zahl der ungespeicherten Änderungen, „Speichern“, „Alle auf Original“,
// Ergebnis des Speicherns und die Warnung, wenn der Schreibweg eine Datei über die geänderten Felder hinaus
// umformatieren würde (logik/datei.ts `reformats`).
import { useEffect, useRef, useState } from "react";
import type { CharacterEntry } from "../../../../../core/content/load.ts";
import type { TestraumContext } from "../../../shell/tool.ts";
import type { DraftState } from "./Felder.tsx";
import { animationsFile, readContentText, reformats, saveError, saveOverride } from "./logik/datei.ts";
import { countValues, overrideOf, settingOf, unsaved, withOverride, type WerteSetting } from "./logik/werte.ts";

type Status = { kind: "idle" | "saving" | "saved" | "error"; text: string; code?: string };
const IDLE: Status = { kind: "idle", text: "Änderungen wirken sofort, gespeichert wird erst mit „Speichern“." };

export type Change = (next: (s: WerteSetting) => WerteSetting | undefined) => void;
type Props = { ctx: TestraumContext; id: string; original: CharacterEntry; change: Change; drafts: Readonly<Record<string, DraftState>> };

/** Dateien der Figur, die der Schreibweg beim Speichern umformatieren würde. Neu geprüft, wenn sich der Inhalt ändert. */
function useReformatted(original: CharacterEntry): string[] {
  const [files, setFiles] = useState<string[]>([]);
  useEffect(() => {
    let current = true;
    const all = [original.file, ...(original.animations ? [animationsFile(original.file)] : [])];
    const check = async (file: string) => {
      const text = await readContentText(file);
      return text !== undefined && reformats(text);
    };
    void Promise.all(all.map(check)).then((flags) => current && setFiles(all.filter((_, i) => flags[i])));
    return () => {
      current = false;
    };
  }, [original]);
  return files;
}

export function SaveBar({ ctx, id, original, change, drafts }: Props) {
  const [status, setStatus] = useState(IDLE);
  // Ein Klick auf „Speichern“ übernimmt vorher per Blur die getippte Eingabe: Gespeichert wird das Setup danach.
  const setup = useRef(ctx.setup);
  setup.current = ctx.setup;
  const count = countValues(unsaved(overrideOf(settingOf(ctx.setup), id), original));
  const states = Object.values(drafts);
  const blocked = states.includes("invalid") || (count === 0 && !states.includes("valid"));
  const reformatted = useReformatted(original);

  async function save() {
    const pending = unsaved(overrideOf(settingOf(setup.current), id), original);
    if (countValues(pending) === 0) return setStatus({ kind: "idle", text: "Nichts zu speichern." });
    setStatus({ kind: "saving", text: "Speichert …" });
    try {
      const files = await saveOverride(original, pending);
      setStatus({ kind: "saved", text: `Gespeichert: ${files.join(", ")}` });
    } catch (e) {
      const error = saveError(e);
      setStatus({ kind: "error", text: error.message, code: error.code });
      ctx.report(error);
    }
  }

  return (
    <>
      <p className="tr-note" data-testid="testraum-werte-ungespeichert" data-count={count}>
        {count === 0 ? "Keine ungespeicherten Änderungen." : `${count} ungespeicherte Änderung${count === 1 ? "" : "en"}.`}
      </p>
      {reformatted.map((file) => (
        <p key={file} className="tr-werte-warning" data-testid="testraum-werte-format" data-file={file}>
          Speichern formatiert {file} neu: großer Diff (der Schreibweg rückt die ganze Datei mit 2 Leerzeichen ein).
        </p>
      ))}
      <div className="tr-werte-actions">
        <button type="button" disabled={blocked || status.kind === "saving"} onClick={() => void save()}>Speichern</button>
        <button type="button" disabled={count === 0} onClick={() => change((s) => withOverride(s, id, undefined))}>Alle auf Original</button>
      </div>
      <p className="tr-werte-status" data-testid="testraum-werte-status" data-state={status.kind} data-code={status.code}>
        {status.code && <code>{status.code}</code>} {status.text}
      </p>
    </>
  );
}

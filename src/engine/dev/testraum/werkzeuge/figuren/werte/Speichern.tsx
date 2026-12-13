// Speichern im Werkzeug „Werte“ (FA-DEV-22): Zahl der ungespeicherten Änderungen, „Speichern“, „Alle auf Original“ und
// Ergebnis des Speicherns.
import { useRef, useState } from "react";
import type { CharacterEntry } from "../../../../../core/content/load.ts";
import type { TestraumContext } from "../../../shell/tool.ts";
import type { DraftState } from "./Felder.tsx";
import { saveError, saveOverride } from "./logik/datei.ts";
import { countValues, overrideOf, settingOf, unsaved, withOverride, type WerteSetting } from "./logik/werte.ts";

type Status = { kind: "idle" | "saving" | "saved" | "error"; text: string; code?: string };
const IDLE: Status = { kind: "idle", text: "Änderungen wirken sofort, gespeichert wird erst mit „Speichern“." };

export type Change = (next: (s: WerteSetting) => WerteSetting | undefined) => void;
type Props = { ctx: TestraumContext; id: string; original: CharacterEntry; change: Change; drafts: Readonly<Record<string, DraftState>> };

export function SaveBar({ ctx, id, original, change, drafts }: Props) {
  const [status, setStatus] = useState(IDLE);
  // Ein Klick auf „Speichern“ übernimmt vorher per Blur die getippte Eingabe: Gespeichert wird das Setup danach.
  const setup = useRef(ctx.setup);
  setup.current = ctx.setup;
  const count = countValues(unsaved(overrideOf(settingOf(ctx.setup), id), original));
  const states = Object.values(drafts);
  const blocked = states.includes("invalid") || (count === 0 && !states.includes("valid"));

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

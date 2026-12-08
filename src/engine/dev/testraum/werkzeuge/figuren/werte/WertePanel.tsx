// Werkzeug „Werte“ des Testraums (FA-DEV-22): `height`, `speed` und `duration` je Animation der gewählten Figur ändern.
// Änderungen stehen als `w.werte` im Setup und wirken sofort (derive), „Speichern“ schreibt sie in die Dateien. Danach
// bringt der Hot Reload die Datei, und Werte, die schon im Inhalt stehen, fallen aus dem Setup.
import { useEffect, useRef, useState } from "react";
import type { CharacterEntry } from "../../../../../core/content/load.ts";
import { STAGE_ID } from "../../../buehne/studio.ts";
import { setTool, type TestraumSetup } from "../../../setup/setup.ts";
import { actorRef, type TestraumContext } from "../../../shell/tool.ts";
import { StepInfo, ValueRow } from "./Felder.tsx";
import { saveError, saveOverride } from "./logik/datei.ts";
import {
  countValues, FIELDS, minDuration, parseSetting, pruneSaved, setDuration, setField, settingOf, TOOL_ID, unsaved, withOverride, type WerteSetting,
} from "./logik/werte.ts";
import "./werte.css";

const LABELS = { height: "Größe (height)", speed: "Tempo (speed)" } as const;
const UNITS = { height: "Einheiten", speed: "Einheiten/s" } as const;

type Status = { kind: "idle" | "saving" | "saved" | "error"; text: string; code?: string };
const IDLE: Status = { kind: "idle", text: "Änderungen wirken sofort, gespeichert wird erst mit „Speichern“." };

/** Ändert die Einstellung auf dem aktuellen Setup, `undefined` nimmt sie heraus. */
const changeSetting = (next: (s: WerteSetting) => WerteSetting | undefined) => (s: TestraumSetup) => setTool(TOOL_ID, next(settingOf(s)))(s);

/** Prüft `w.werte` (falsche Form: Meldung, Einstellung fällt weg) und räumt gespeicherte Werte nach dem Hot Reload weg. */
function useSettingUpkeep(ctx: TestraumContext) {
  const valid = parseSetting(ctx.setup.tools[TOOL_ID]).ok;
  const { report, update } = ctx;
  useEffect(() => {
    if (valid) return;
    report({ code: "testraum.werte-invalid", message: "w.werte: Form ungültig (Figur → height, speed, duration je Animation, positive Zahlen)" });
    update(setTool(TOOL_ID, undefined));
  }, [valid, report, update]);
  const characters = ctx.base.content.characters;
  const setup = useRef(ctx.setup);
  setup.current = ctx.setup;
  useEffect(() => {
    const current = settingOf(setup.current);
    if (pruneSaved(current, characters) === current) return; // sonst ein unnötiges `update`
    update((s) => {
      const current = settingOf(s);
      const pruned = pruneSaved(current, characters);
      return pruned === current ? s : setTool(TOOL_ID, pruned)(s);
    });
  }, [characters, update]);
}

export function WertePanel({ ctx }: { ctx: TestraumContext }) {
  useSettingUpkeep(ctx);
  const ref = actorRef(ctx, ctx.selected);
  const original = ref?.kind === "character" ? ctx.base.content.characters.get(ref.ref) : undefined;
  if (!ref) return <p className="tr-note">Keine Figur auf der Bühne.</p>;
  if (ref.kind !== "character") return <p className="tr-note">Werte gibt es nur für Figuren, gewählt ist ein Gegenstand.</p>;
  if (!original) return <p className="tr-note">Figur „{ref.ref}“ fehlt im Inhalt.</p>;
  return <CharacterValues key={ref.ref} ctx={ctx} id={ref.ref} original={original} />;
}

type Props = { ctx: TestraumContext; id: string; original: CharacterEntry };
type Change = (next: (s: WerteSetting) => WerteSetting | undefined) => void;

/** Tiefe der Bühne und Fußpunkt-y der Figur ohne Pose in der Laufzeit: ihr Platz oder der Spawn. */
function stageOf(ctx: TestraumContext, id: string) {
  const stage = ctx.content.rooms.get(STAGE_ID)?.def;
  if (!stage) return undefined;
  return { depth: stage.depth, y: stage.characters?.find((c) => c.character === id)?.y ?? stage.spawns.start?.y ?? 0 };
}

function CharacterValues({ ctx, id, original }: Props) {
  const shown = ctx.content.characters.get(id) ?? original;
  const change: Change = (next) => ctx.update(changeSetting(next));
  const stage = stageOf(ctx, id);
  return (
    <div className="tr-werte" data-testid="testraum-werte" data-character={id}>
      <p className="tr-note">Figur „{original.def.name}“ ({id})</p>
      {FIELDS.map((field) => (
        <ValueRow key={field} field={field} label={LABELS[field]} unit={UNITS[field]} original={original.def[field]} value={shown.def[field]}
          onCommit={(v) => change((s) => setField(s, original, id, field, v))} />
      ))}
      <DurationRows id={id} original={original} shown={shown} change={change} />
      {stage && <StepInfo runtime={ctx.runtime} actor={ctx.selected} entry={shown} depth={stage.depth} fallbackY={stage.y} />}
      <SaveBar ctx={ctx} id={id} original={original} change={change} />
    </div>
  );
}

function DurationRows({ id, original, shown, change }: { id: string; original: CharacterEntry; shown: CharacterEntry; change: Change }) {
  if (!original.animations) return <p className="tr-note">Keine animations.json: nur height und speed.</p>;
  return Object.entries(original.animations).map(([name, animation]) => (
    <ValueRow key={name} field={`duration:${name}`} label={`Dauer „${name}“ (duration)`} unit="s" original={animation.duration} min={minDuration(animation)}
      value={shown.animations?.[name]?.duration ?? animation.duration} onCommit={(v) => change((s) => setDuration(s, original, id, name, v))} />
  ));
}

/** Zahl der ungespeicherten Änderungen, „Speichern“, „Alles zurücksetzen“ und Ergebnis des Speicherns. */
function SaveBar({ ctx, id, original, change }: Props & { change: Change }) {
  const [status, setStatus] = useState(IDLE);
  const pending = unsaved(settingOf(ctx.setup)[id] ?? {}, original);
  const count = countValues(pending);

  async function save() {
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
        <button type="button" disabled={count === 0 || status.kind === "saving"} onClick={() => void save()}>Speichern</button>
        <button type="button" disabled={count === 0} onClick={() => change((s) => withOverride(s, id, undefined))}>Alles zurücksetzen</button>
      </div>
      <p className="tr-werte-status" data-testid="testraum-werte-status" data-state={status.kind} data-code={status.code}>
        {status.code && <code>{status.code}</code>} {status.text}
      </p>
    </>
  );
}

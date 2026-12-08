// Werkzeug „Werte“ des Testraums (FA-DEV-22): `height`, `speed` und `duration` je Animation der gewählten Figur ändern.
// Änderungen stehen als `w.werte` im Setup und wirken sofort (derive), „Speichern“ schreibt sie in die Dateien. Danach
// bringt der Hot Reload die Datei, und Werte, die schon im Inhalt stehen, fallen aus dem Setup.
import { useCallback, useEffect, useRef, useState } from "react";
import type { CharacterEntry } from "../../../../../core/content/load.ts";
import { STAGE_ID } from "../../../buehne/studio.ts";
import { setTool, type TestraumSetup } from "../../../setup/setup.ts";
import { actorRef, type TestraumContext } from "../../../shell/tool.ts";
import { StepInfo, ValueRow, type DraftState } from "./Felder.tsx";
import {
  cleanSetting, FIELDS, LIMITS, minDuration, own, pruneSaved, setDuration, setField, settingOf, TOOL_ID, type WerteSetting,
} from "./logik/werte.ts";
import { SaveBar, type Change } from "./Speichern.tsx";
import "./werte.css";

const LABELS = { height: "Größe (height)", speed: "Tempo (speed)" } as const;
const UNITS = { height: "Einheiten", speed: "Einheiten/s" } as const;

/** Ändert die Einstellung auf dem aktuellen Setup, `undefined` nimmt sie heraus. */
const changeSetting = (next: (s: WerteSetting) => WerteSetting | undefined) => (s: TestraumSetup) => setTool(TOOL_ID, next(settingOf(s)))(s);

/**
 * Prüft `w.werte` (falsche Form: Meldung, Einstellung fällt weg; unbekannte Animation: Meldung, ihr Wert fällt weg) und
 * räumt gespeicherte Werte nach dem Hot Reload weg.
 */
function useSettingUpkeep(ctx: TestraumContext) {
  const { report, update } = ctx;
  const characters = ctx.base.content.characters;
  const { problem } = cleanSetting(ctx.setup.tools[TOOL_ID], characters);
  // Genau eine Meldung je Fund, auch wenn StrictMode den Effekt wiederholt.
  const reported = useRef<string | undefined>(undefined);
  useEffect(() => {
    const repeated = reported.current === problem;
    reported.current = problem;
    if (!problem || repeated) return;
    report({ code: "testraum.werte-invalid", message: `w.werte: ${problem}` });
    update((s) => {
      const clean = cleanSetting(s.tools[TOOL_ID], characters);
      return clean.problem ? setTool(TOOL_ID, clean.setting)(s) : s;
    });
  }, [problem, characters, report, update]);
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
type Rows = { id: string; original: CharacterEntry; shown: CharacterEntry; change: Change; onDraft: RowDraft };
type RowDraft = (field: string, state: DraftState) => void;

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
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const onDraft = useCallback<RowDraft>((field, state) => setDrafts((d) => (d[field] === state ? d : { ...d, [field]: state })), []);
  const rows: Rows = { id, original, shown, change, onDraft };
  return (
    <div className="tr-werte-root" data-testid="testraum-werte" data-character={id}>
      <p className="tr-note">Figur „{original.def.name}“ ({id})</p>
      <FieldRows {...rows} />
      <DurationRows {...rows} />
      {stage && <StepInfo runtime={ctx.runtime} actor={ctx.selected} entry={shown} depth={stage.depth} fallbackY={stage.y} />}
      <SaveBar ctx={ctx} id={id} original={original} change={change} drafts={drafts} />
    </div>
  );
}

function FieldRows({ id, original, shown, change, onDraft }: Rows) {
  return FIELDS.map((field) => (
    <ValueRow key={field} field={field} label={LABELS[field]} unit={UNITS[field]} original={original.def[field]} value={shown.def[field]}
      max={LIMITS[field]} onDraft={onDraft} onCommit={(v) => change((s) => setField(s, original, id, field, v))} />
  ));
}

function DurationRows({ id, original, shown, change, onDraft }: Rows) {
  if (!original.animations) return <p className="tr-note">Keine animations.json: nur height und speed.</p>;
  return Object.entries(original.animations).map(([name, animation]) => (
    <ValueRow key={name} field={`duration:${name}`} label={`Dauer „${name}“ (duration)`} unit="s" original={animation.duration}
      min={minDuration(animation)} max={LIMITS.duration} onDraft={onDraft}
      value={own(shown.animations, name)?.duration ?? animation.duration} onCommit={(v) => change((s) => setDuration(s, original, id, name, v))} />
  ));
}

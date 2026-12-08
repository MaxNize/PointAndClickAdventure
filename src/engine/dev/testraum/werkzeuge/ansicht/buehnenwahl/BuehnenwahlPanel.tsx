// Werkzeug „Bühne wählen“ des Testraums (FA-DEV-24): Studio oder ein gültiger Raum des Inhalts als Bühne, Wechsel per
// `restage`. Für das Studio die Tiefe in Grenzen, für einen Raum Tiefe, Fläche, seine Fehler und Schalter für die Flags,
// von denen seine Raumteile abhängen. Die Flags stehen in `w.buehnenwahl` und gelten nach jedem Neuaufbau der Laufzeit.
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import type { Room } from "../../../../../core/schema/index.ts";
import { DEFAULT_DEPTH, setStudioDepth, setTool, studio } from "../../../setup/setup.ts";
import { STUDIO_PARAM } from "../../../setup/url.ts";
import type { TestraumContext } from "../../../shell/tool.ts";
import {
  depthBounds, depthEdit, depthValue, flagStates, missingRoom, partConditions, readSetting, roomErrors, roomFacts,
  settingOf, stageOptions, stageValue, switchStage, toggled, SETTING_INVALID, TOOL_ID, type DepthField,
} from "./buehnenwahl.ts";
import "./buehnenwahl.css";

type Props = { ctx: TestraumContext };

function StagePicker({ ctx }: Props) {
  const { content, errors } = ctx.base;
  const options = stageOptions(content, errors);
  const choose = (value: string) => {
    const source = value === STUDIO_PARAM ? studio() : { kind: "room" as const, id: value };
    ctx.restage((s) => switchStage(s, source, content.rooms.get(value)?.def));
  };
  return (
    <>
      <label>
        Bühne
        <select data-testid="testraum-buehne" value={stageValue(ctx.setup.stage)} onChange={(e) => choose(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled} title={o.reason}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {options.filter((o) => o.disabled).map((o) => (
        <p key={o.value} className="tr-note" data-testid="testraum-buehne-ungueltig">
          {o.value} nicht wählbar: {o.reason}
        </p>
      ))}
    </>
  );
}

const DEPTH_FIELDS: [DepthField, string][] = [["farY", "fern y"], ["farScale", "fern Skala"], ["nearY", "nah y"], ["nearScale", "nah Skala"]];

/** Übernimmt den Wert erst beim Verlassen des Feldes oder mit Enter: Jede Änderung baut die Laufzeit neu. */
function DepthInput({ ctx, depth, field, label }: Props & { depth: Room["depth"]; field: DepthField; label: string }) {
  const { min, max, step } = depthBounds(depth)[field];
  const value = depthValue(depth, field);
  // Ohne Änderung (leer, unlesbar, gleich dem angezeigten Wert) zeigt das Feld wieder den geltenden Wert.
  const commit = (input: HTMLInputElement) => {
    const next = depthEdit(depth, field, input.value);
    if (next) ctx.restage(setStudioDepth(next));
    else input.value = String(value);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => e.key === "Enter" && commit(e.currentTarget);
  return (
    <label>
      {label}
      <input key={value} type="number" data-testid={`testraum-tiefe-${field}`} defaultValue={value} min={min} max={max} step={step}
        onBlur={(e) => commit(e.currentTarget)} onKeyDown={onKey} />
    </label>
  );
}

function StudioDepth({ ctx, depth }: Props & { depth: Room["depth"] }) {
  const changed = JSON.stringify(depth) !== JSON.stringify(DEFAULT_DEPTH);
  return (
    <fieldset className="tr-buehne-tiefe">
      <legend>Tiefe des Studios</legend>
      {DEPTH_FIELDS.map(([field, label]) => (
        <DepthInput key={field} ctx={ctx} depth={depth} field={field} label={label} />
      ))}
      <button type="button" disabled={!changed} onClick={() => ctx.restage(setStudioDepth(DEFAULT_DEPTH))}>
        Zurücksetzen
      </button>
    </fieldset>
  );
}

/**
 * Setzt die Flags der Raumteile in jeder neuen Laufzeit auf den Stand der Einstellung. Im Layout-Effekt: Die Seitenleiste
 * kommt vor der Bühne, so stehen die Flags, bevor die Bühne Teile und Raumanimationen bindet und das erste Bild entsteht.
 */
function useFlags(ctx: TestraumContext, roomFlags: readonly string[], chosen: readonly string[]) {
  const states = flagStates(roomFlags, chosen);
  const key = JSON.stringify(states);
  const { runtime } = ctx;
  useLayoutEffect(() => {
    for (const [flag, on] of JSON.parse(key) as [string, boolean][]) runtime.setFlag(flag, on);
  }, [runtime, key]);
}

/** Einstellung in falscher Form: einmal in der Statuszeile melden und aus dem Setup nehmen, es gilt die Vorgabe. */
function useSettingCheck(ctx: TestraumContext) {
  const raw = ctx.setup.tools[TOOL_ID];
  const invalid = readSetting(raw).invalid;
  const { report, update } = ctx;
  const reported = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!invalid) return;
    const text = JSON.stringify(raw);
    if (reported.current !== text) report({ code: SETTING_INVALID, message: `w.${TOOL_ID}=${text}: erwartet {"flags":["<flag>", …]}, es gilt keine Flag` });
    reported.current = text;
    update(setTool(TOOL_ID, undefined));
  }, [invalid, raw, report, update]);
}

function PartFlags({ ctx, def }: Props & { def: Room | undefined }) {
  const { flags, items } = partConditions(def);
  const setting = readSetting(ctx.setup.tools[TOOL_ID]);
  useFlags(ctx, flags, setting.flags);
  const toggle = (flag: string, on: boolean) => ctx.update(setTool(TOOL_ID, settingOf(toggled(setting.flags, flag, on))));
  return (
    <>
      {flags.length > 0 && (
        <fieldset className="tr-buehne-flags" data-testid="testraum-buehne-flags">
          <legend>Flags der Raumteile</legend>
          {flags.map((flag) => (
            <label key={flag}>
              <input type="checkbox" data-flag={flag} checked={setting.flags.includes(flag)} onChange={(e) => toggle(flag, e.target.checked)} />
              <code>{flag}</code>
            </label>
          ))}
        </fieldset>
      )}
      {items.length > 0 && <p className="tr-note">Raumteile lesen auch Gegenstände ({items.join(", ")}). Die Bühne hat kein Inventar, sie gelten als nicht da.</p>}
    </>
  );
}

function RoomInfo({ ctx, id }: Props & { id: string }) {
  const entry = ctx.base.content.rooms.get(id);
  const problems = roomErrors(ctx.base.errors, id);
  const facts = entry && roomFacts(entry.def);
  return (
    <>
      {facts && (
        <dl className="tr-buehne-fakten" data-testid="testraum-buehne-fakten">
          <dt>Tiefe</dt>
          <dd>{facts.depth}</dd>
          <dt>Fläche</dt>
          <dd>{facts.area}</dd>
        </dl>
      )}
      <PartFlags ctx={ctx} def={entry?.def} />
      {problems.length > 0 && (
        <ul className="tr-problems" aria-label="Fehler des Raums">
          {problems.map((e, i) => (
            <li key={i} data-code={e.code}>
              <code>{e.code}</code> {e.file.slice(`content/rooms/${id}/`.length)}: {e.message}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function BuehnenwahlPanel({ ctx }: Props) {
  const { stage } = ctx.setup;
  const missing = missingRoom(ctx.base.content, stage);
  useSettingCheck(ctx);
  return (
    <>
      <StagePicker ctx={ctx} />
      {missing && (
        <p className="tr-note" data-testid="testraum-buehne-fehlt">
          Raum „{missing}“ fehlt im Inhalt, solange steht das Studio da.
        </p>
      )}
      {stage.kind === "studio" ? <StudioDepth ctx={ctx} depth={stage.depth} /> : <RoomInfo ctx={ctx} id={stage.id} />}
    </>
  );
}

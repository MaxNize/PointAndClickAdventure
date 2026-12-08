// Werkzeug „Animation auslösen“ des Testraums (FA-DEV-19): jede Animation des gewählten Akteurs einmal oder in
// Schleife, Blickrichtung und Sprechen. „Einmal“ läuft wie im Spiel über den Effekt `playAnimation` (die Laufzeit ist
// so lange beschäftigt). Die Schleife steht als `w.animation` im Setup und wird am Animator der Bühne erzwungen
// (`ActorAnimator.force`), auch nach jedem Neuaufbau der Bühne. Die Blickrichtung geht über `restage` in die URL.
import { useEffect, useMemo } from "react";
import type { View } from "../../../../../core/scene/view.ts";
import type { BuiltRoom } from "../../../../../render/roomSvg.ts";
import { setTool } from "../../../setup/setup.ts";
import { actorRef, toolSetting, type ActorRef, type TestraumContext } from "../../../shell/tool.ts";
import {
  animationNote, animationRows, FACINGS, formatSeconds, parseLoop, playOnce, SPEAK_MS, TOOL_ID, turnTo,
  type AnimationRow, type LoopSetting,
} from "./animation.ts";
import "./animation.css";

type Props = { ctx: TestraumContext };

/** Teile (`data-part`) der Ansicht `view` des Akteurs auf der Bühne. */
function viewParts(scene: BuiltRoom | undefined, actor: string, view: View): ReadonlySet<string> {
  const group = scene?.element.querySelector(`[data-actor="${actor}"] [id="${actor}--view-${view}"]`);
  return new Set([...(group?.querySelectorAll("[data-part]") ?? [])].map((el) => el.getAttribute("data-part") ?? ""));
}

/** Schleife aus dem Setup am Animator der Bühne erzwingen. Ungültige Einstellung: melden und entfernen. */
function useForcedLoop(ctx: TestraumContext): LoopSetting | undefined {
  const raw = toolSetting(ctx.setup, TOOL_ID);
  const loop = parseLoop(raw);
  const invalid = raw !== undefined && !loop;
  const animator = loop ? ctx.scene?.animators?.get(loop.actor) : undefined;
  const name = loop?.name;
  useEffect(() => {
    if (!animator || name === undefined) return undefined;
    animator.force(name, { loop: true });
    return () => animator.force(undefined);
  }, [animator, name]);
  const { report, update } = ctx;
  useEffect(() => {
    if (!invalid) return;
    report({ code: "testraum.animation-invalid", message: `w.${TOOL_ID}: erwartet {"actor":"<akteur>","name":"<animation>"}` });
    update(setTool(TOOL_ID, undefined));
  }, [invalid, report, update]);
  return loop;
}

function Row({ row, looping, onOnce, onLoop }: { row: AnimationRow; looping: boolean; onOnce(): void; onLoop(): void }) {
  return (
    <li className="tr-anim-row" data-animation-row={row.name}>
      <div>
        <strong>{row.name}</strong> {formatSeconds(row.duration)}, Schleife laut Datei: {row.loop ? "ja" : "nein"}
      </div>
      <div className="tr-anim-views">Ansichten: {row.views.join(", ")}</div>
      {row.missing.map((m) => (
        <p key={m.view} className="tr-anim-missing" data-testid="animation-fehlende-teile">
          Fehlende Teile in {m.view}: {m.parts.join(", ")}
        </p>
      ))}
      <div className="tr-anim-buttons">
        <button type="button" data-action="once" onClick={onOnce}>Einmal</button>
        <button type="button" data-action="loop" aria-pressed={looping} onClick={onLoop}>Schleife</button>
      </div>
    </li>
  );
}

function AnimationList({ ctx, actor, target, loop }: Props & { actor: string; target: ActorRef; loop: LoopSetting | undefined }) {
  const { scene } = ctx;
  const animations = ctx.content.characters.get(target.ref)?.animations;
  const rows = useMemo(() => animationRows(animations, (view) => viewParts(scene, actor, view)), [animations, scene, actor]);
  const once = (name: string) => {
    // Eine erzwungene Schleife ginge vor und verdeckte die Animation.
    if (loop?.actor === actor) ctx.update(setTool(TOOL_ID, undefined));
    ctx.runtime.runEffects([playOnce(actor, target, name)]);
  };
  return (
    <ul className="tr-anim-list">
      {rows.map((row) => (
        <Row
          key={row.name}
          row={row}
          looping={loop?.actor === actor && loop.name === row.name}
          onOnce={() => once(row.name)}
          onLoop={() => ctx.update(setTool(TOOL_ID, { actor, name: row.name }))}
        />
      ))}
    </ul>
  );
}

function LoopControls({ ctx, loop }: Props & { loop: LoopSetting | undefined }) {
  const missing = loop !== undefined && !ctx.scene?.animators?.has(loop.actor);
  return (
    <div className="tr-anim-loop">
      <p className="tr-note" data-testid="animation-schleife">
        {loop ? `Schleife: ${loop.name} (${loop.actor})${missing ? ", Akteur steht nicht auf der Bühne" : ""}` : "Keine Schleife."}
      </p>
      <button type="button" data-testid="animation-stopp" disabled={!loop} onClick={() => ctx.update(setTool(TOOL_ID, undefined))}>
        Stopp
      </button>
    </div>
  );
}

function PoseControls({ ctx, actor }: Props & { actor: string }) {
  return (
    <div className="tr-anim-pose">
      <span>Blickrichtung</span>
      <div className="tr-anim-buttons">
        {FACINGS.map(({ facing, label }) => (
          <button key={facing} type="button" data-facing={facing} onClick={() => ctx.restage(turnTo(actor, facing))}>
            {label}
          </button>
        ))}
      </div>
      <button type="button" data-testid="animation-sprechen" onClick={() => ctx.runtime.speak(actor, SPEAK_MS)}>
        Sprechen ({formatSeconds(SPEAK_MS / 1000)})
      </button>
    </div>
  );
}

export function AnimationPanel({ ctx }: Props) {
  const actor = ctx.selected;
  const ref = actorRef(ctx, actor);
  const loop = useForcedLoop(ctx);
  const note = animationNote(ref, ref && ctx.content.characters.get(ref.ref));
  return (
    <>
      <p className="tr-note" data-testid="animation-akteur">
        Akteur: <code>{actor}</code>
        {ref ? ` (${ref.ref})` : ""}
      </p>
      {note || !ref ? (
        <p className="tr-note" data-testid="animation-hinweis">{note}</p>
      ) : (
        <>
          <p className="tr-note">Fehlt einer Animation die gezeigte Ansicht, spielt die Figur dort idle.</p>
          <AnimationList ctx={ctx} actor={actor} target={ref} loop={loop} />
        </>
      )}
      <LoopControls ctx={ctx} loop={loop} />
      {ref?.kind === "character" && <PoseControls ctx={ctx} actor={actor} />}
    </>
  );
}

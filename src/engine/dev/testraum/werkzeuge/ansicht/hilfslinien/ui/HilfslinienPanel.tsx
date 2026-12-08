// Feld des Werkzeugs „Hilfslinien“ (FA-DEV-21, Architektur: Testraum): Hilfen einzeln ein- und ausschalten (Einstellung
// `w.hilfslinien`) und die Werte des gewählten Akteurs. React rendert nur die Zeilen, `useLive` setzt Text und
// `data-value` (ungerundet, für Tests) in jedem Frame und bei jeder Bewegung direkt.
import { Fragment, useRef } from "react";
import { setTool, type SetupChange } from "../../../../setup/setup.ts";
import { STAGE_TAB, toolSetting, type TestraumContext } from "../../../../shell/tool.ts";
import { FIELDS, shownValues } from "../anzeige.ts";
import { GUIDE_TITLES, GUIDES, readGuides, toggleGuide, TOOL_ID } from "../einstellung.ts";
import { readout } from "../werte.ts";
import { actorElement, setAttr, useLive } from "./live.ts";
import "./hilfslinien.css";

function syncValues(ctx: TestraumContext, list: HTMLDListElement | null) {
  if (!list) return;
  const r = readout({ content: ctx.content, state: ctx.runtime.state }, ctx.selected);
  const animation = actorElement(ctx, ctx.selected)?.getAttribute("data-animation") ?? undefined;
  const shown = shownValues(r, animation);
  for (const dd of list.querySelectorAll<HTMLElement>("dd[data-field]")) {
    const v = shown[dd.dataset.field as keyof typeof shown];
    if (!v) continue;
    setAttr(dd, "data-value", v.value);
    if (dd.textContent !== v.text) dd.textContent = v.text;
  }
}

export function HilfslinienPanel({ ctx }: { ctx: TestraumContext }) {
  const { guides } = readGuides(toolSetting(ctx.setup, TOOL_ID));
  const values = useRef<HTMLDListElement>(null);
  // Schleife je Frame nur, solange die Bühne zu sehen ist. Ersetzt ein Reiter sie, folgen die Werte Render und Ereignissen.
  useLive(ctx, (c) => syncValues(c, values.current), ctx.tab === STAGE_TAB);
  const toggle = (guide: (typeof GUIDES)[number], on: boolean): SetupChange => setTool(TOOL_ID, toggleGuide(guides, guide, on));
  return (
    <>
      <fieldset className="tr-hl-guides">
        <legend>Einblenden</legend>
        {GUIDES.map((g) => (
          <label key={g} className="tr-hl-toggle">
            <input type="checkbox" data-guide-toggle={g} checked={guides.has(g)} onChange={(e) => ctx.update(toggle(g, e.target.checked))} />
            {GUIDE_TITLES[g]}
          </label>
        ))}
      </fieldset>
      <dl ref={values} className="tr-hl-values" aria-label="Werte des gewählten Akteurs">
        {FIELDS.map(({ field, label }) => (
          <Fragment key={field}>
            <dt>{label}</dt>
            <dd data-field={field} data-testid={`hilfslinien-${field}`} />
          </Fragment>
        ))}
      </dl>
      <p className="tr-note">Tempo: speed × Tiefenskalierung am Fußpunkt, in Spielzeit. Strecke je Durchlauf: so weit kommt die Figur während einer Laufanimation.</p>
    </>
  );
}

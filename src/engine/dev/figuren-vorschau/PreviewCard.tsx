// Ein Eintrag der Figuren-Vorschau (FA-DEV-15): eine Animation in einer Ansicht, mit eigenem SVG und Knopf zum
// Abspielen. Das SVG je Ansicht hat die viewBox der Figur, also Figurkoordinaten. Ein Overlay für Drehpunkte
// (FA-DEV-10) kann dort später als weitere Gruppe über der Ansicht liegen.
import { useEffect, useMemo, useRef, useState } from "react";
import type { CharacterEntry } from "../../core/content/load.ts";
import type { View } from "../../core/scene/view.ts";
import { playCharacterAnimation } from "../../render/animation/player.ts";
import { buildView, type BuiltView } from "./viewSvg.ts";

type Props = { characterId: string; character: CharacterEntry; svg: string; animation: string; view: View };

/** Hängt die Ansicht ein und spielt die Animation, solange `playing` gilt. Liefert fehlende Teile. */
function usePlayback(built: BuiltView | undefined, playing: boolean, { character, animation, view }: Props) {
  const host = useRef<SVGSVGElement>(null);
  const [missing, setMissing] = useState<readonly string[]>([]);
  useEffect(() => {
    if (!built || !host.current) return;
    host.current.append(built.group);
    return () => built.group.remove();
  }, [built]);
  useEffect(() => {
    const anim = character.animations?.[animation];
    if (!built || !playing || !anim) return;
    const handle = playCharacterAnimation(built.view, anim, view, character.def.pivots);
    setMissing(handle.missingParts);
    return () => handle.stop();
  }, [built, playing, character, animation, view]);
  return { host, missing };
}

function Problem({ code, message }: { code: string; message: string }) {
  return (
    <p className="fv-problem" data-code={code}>
      <code>{code}</code> {message}
    </p>
  );
}

export function PreviewCard(props: Props) {
  const { characterId, svg, animation, view } = props;
  const result = useMemo(() => buildView(svg, view, `vorschau-${characterId}-${animation}-${view}`), [svg, view, characterId, animation]);
  const built = "group" in result ? result : undefined;
  const [playing, setPlaying] = useState(false);
  const { host, missing } = usePlayback(built, playing, props);
  return (
    <article className="fv-card" data-preview-entry="" data-animation={animation} data-view={view} data-playing={playing || undefined}>
      <h3>
        {animation} <span className="fv-view">{view}</span>
      </h3>
      {built ? <svg ref={host} className="fv-stage" viewBox={built.viewBox} /> : <Problem {...(result as { code: string; message: string })} />}
      <button type="button" data-play="" disabled={!built} aria-pressed={playing} onClick={() => setPlaying((p) => !p)}>
        {playing ? "Stopp" : "Abspielen"}
      </button>
      {missing.length > 0 && <Problem code="animation.part-unknown" message={`fehlt in view-${view}: ${missing.join(", ")}`} />}
    </article>
  );
}

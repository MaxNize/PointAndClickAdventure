// Bildstimmung: mischt sie je Bild aus Raum, Regeln und Antrieben und reicht sie an die Bildkette und (Schwanken) an die Regie.
// Dazu Belichtung, Leuchten, Vignette und Verdeckung des Raums aus `look.picture` in lights.json, mit derselben Blende.
// `?stimmung=<name>` zeigt überall eine feste, `neutral` das unveränderte Bild, `aus` nimmt den Schritt ganz heraus (Messen).
// Alle Werte: docs/effekte.md.
import { calmMotion } from "../../app/motion.ts";
import { readGameOptions } from "../../app/options.ts";
import { holdSoul } from "../../materials/soul.ts";
import type { Feature } from "../../world/context.ts";
import { composeEffects } from "../../world/effects.ts";
import { formatIssue } from "../../world/issues.ts";
import { createLeap } from "../../world/leap.ts";
import { readEffectFiles } from "../../world/worldFiles.ts";
import { createMoodMixer, type Picture } from "./mixer.ts";

const NOTHING: ReadonlyMap<string, number> = new Map();

const mood: Feature = ({ stage, host, pipeline, view, events }) => {
  const { effects, issues } = composeEffects(readEffectFiles()), { mood: forced } = readGameOptions(location.search);
  for (const i of issues) console.error(formatIssue(i));
  if (forced !== undefined && forced !== "aus" && !effects.moods.has(forced)) throw new Error(`Unbekannte Stimmung „${forced}“. Es gibt: aus, ${[...effects.moods.keys()].join(", ")}`);
  const { controls } = pipeline;
  /** Räume ohne eigenes `look` behalten die Vorgaben der Bildkette. */
  const usual: Picture = { exposure: 1, bloom: controls.bloomStrength.value, vignette: controls.vignette.value, occlusion: controls.aoStrength.value };
  // Ohne Tür springt die Stimmung mit dem Bild, sonst färbte der alte Raum noch den neuen.
  const leap = createLeap(events);
  const mixer = createMoodMixer(forced === undefined ? effects : { ...effects, rules: [] }, undefined, calmMotion);
  return {
    update({ dt }) {
      const { id, world, drives } = stage.active;
      const { grading, picture } = mixer.update(dt + leap.take(), { room: id, picture: world.look?.picture ?? usual, mood: forced === "aus" ? undefined : (forced ?? world.mood), drives: forced === undefined ? drives.moods : NOTHING, state: host.runtime.state });
      pipeline.setGrading(grading);
      holdSoul(grading); // Seelenfarben behalten ihren Ton, nur die neuen Figuren lesen das
      view.sway = grading.sway;
      view.light = picture.exposure;
      view.graded = grading.exposure;
      controls.bloomStrength.value = picture.bloom;
      controls.vignette.value = picture.vignette;
      controls.aoStrength.value = picture.occlusion;
    },
    dispose: leap.dispose,
  };
};
export default mood;

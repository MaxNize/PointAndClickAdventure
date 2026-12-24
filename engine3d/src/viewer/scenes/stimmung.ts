// Bildstimmungen ausprobieren: die Stilprobe mit Bedienfeld. Werte lassen sich im Feld ändern und wirken sofort, das Ergebnis
// kommt nach world3d/effekte/stimmungen.json. Aufruf: viewer.html?scene=stimmung&stimmung=still. Weitere Angaben in der
// Adresse: anteil=0.5, ruhig=1 (ohne Schwanken), dazu alles aus der Stilprobe (view, quality, with, hide).
import { calmMotion } from "../../app/motion.ts";
import { between, gradingOf, NEUTRAL, type Grading } from "../../render/grade.ts";
import { composeEffects, PLAIN, type Mood } from "../../world/effects.ts";
import { formatIssue } from "../../world/issues.ts";
import { applySway, createSway } from "../../world/sway.ts";
import { readEffectFiles } from "../../world/worldFiles.ts";
import { runStilprobe, type StilprobeHook } from "./stilprobe.ts";

const FILE = "world3d/effekte/stimmungen.json";

const moods: StilprobeHook = ({ pipeline, camera }) => {
  const query = new URLSearchParams(location.search), { effects } = composeEffects(readEffectFiles()), sway = createSway(calmMotion);
  let name = query.get("stimmung") ?? PLAIN, share = Number(query.get("anteil") ?? 1), wanted: Grading;
  if (!effects.moods.has(name)) throw new Error(`Unbekannte Stimmung „${name}“. Es gibt: ${[...effects.moods.keys()].join(", ")}`);
  if (!(share >= 0 && share <= 1)) throw new Error("anteil erwartet eine Zahl von 0 bis 1");
  wanted = gradingOf(effects.moods.get(name)!);

  const panel = document.getElementById("panel");
  if (panel && query.get("ui") !== "0") {
    const pick = document.createElement("select"), slider = Object.assign(document.createElement("input"), { type: "range", min: "0", max: "1", step: "0.01", value: String(share) });
    const text = Object.assign(document.createElement("textarea"), { rows: 14, cols: 34, spellcheck: false }), note = document.createElement("div");
    pick.append(...[...effects.moods.keys()].map((m) => new Option(m === PLAIN ? "ohne Stimmung" : m, m, false, m === name)));
    const show = () => { text.value = JSON.stringify(effects.moods.get(name), null, 2); note.textContent = ""; };
    const keep = () => { query.set("stimmung", name); query.set("anteil", String(share)); history.replaceState(null, "", `?${query}`); };
    pick.onchange = () => { name = pick.value; wanted = gradingOf(effects.moods.get(name)!); show(); keep(); };
    slider.oninput = () => { share = Number(slider.value); keep(); };
    text.oninput = () => {
      try {
        const { effects: own, issues } = composeEffects({ [FILE]: { schemaVersion: 1, moods: { probe: JSON.parse(text.value) as Mood } } });
        note.textContent = issues.map(formatIssue).join("\n");
        if (!issues.length) wanted = gradingOf(own.moods.get("probe")!);
      } catch (e) { note.textContent = e instanceof Error ? e.message : String(e); }
    };
    const row = (label: string, field: HTMLElement) => { const l = document.createElement("label"); l.append(`${label} `, field); return l; };
    show();
    panel.append(row("Stimmung", pick), row("Anteil", slider), text, note);
  }

  return (dt) => {
    const now = between(NEUTRAL, wanted, share), { fov } = camera, turn = camera.quaternion.clone(), pose = sway.update(dt, now.sway, "frei");
    pipeline.setGrading(now);
    if (!pose) return undefined;
    applySway(camera, pose);
    // Danach wieder gerade, sonst drehte die Maus vom geschwankten Blick aus weiter.
    return () => { camera.quaternion.copy(turn); camera.fov = fov; camera.updateProjectionMatrix(); };
  };
};

export const run = (): void => runStilprobe(moods);

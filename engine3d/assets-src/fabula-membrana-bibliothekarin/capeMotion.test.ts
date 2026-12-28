// Fabulas Cape über bewegten Armen (FA-E-35): Kein Stück Ärmel sticht durch, in keinem Clip und in keiner Überblendung. Es zuckt
// nicht, schrumpft nicht und bleibt bei hängenden Armen, wie es entworfen ist. Gerechnet ohne Browser, mit Schwungketten wie im Spiel.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { AnimationMixer, Quaternion, type AnimationClip } from "three";
import { createCharacterRig, figureSchema } from "../../src/world/characterRig.ts";
import { createPierce, type Pierced } from "../kit/figur/pierce.ts";
import { withWrap, wrapSkin } from "../kit/figur/wrap.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import type { SourcePart } from "../kit/import/read.ts";
import { CAPE, capeSurface } from "./cape.ts";
import { withReadingHand } from "./lesehand.ts";
import { reshaped } from "./sculpt.ts";

const ID = "fabula-membrana-bibliothekarin", { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url));
const { source: drawn } = await planFigure(delivery, changes), source = withReadingHand(drawn, reshaped(drawn).get("haut")!, new Set(["idle", "talk", "walk"])), { root } = source, bone = (name: string) => source.bones.findIndex((b) => b.name === name);
const parts = new Map<string, SourcePart>([...source.parts, ...reshaped(source)]), measure = createPierce(source, parts.get("aermel")!, capeSurface, wrapSkin(CAPE, bone), 4);
const clips = withWrap(source, parts, CAPE), clipOf = (name: string) => clips.find((c) => c.name === name)!;
/** Mehr als 2 mm sieht man als Fleck auf dem Tuch, in der kurzen Überblendung erst mehr als 4 mm */
const SEEN = 0.002, FADING = 0.004, mm = (v: number) => (v * 1000).toFixed(1);

function shots(clip: AnimationClip, every: number): Pierced[] {
  const mixer = new AnimationMixer(root), out: Pierced[] = [];
  mixer.clipAction(clip).play();
  for (let t = 0; t < clip.duration - 1e-4; t += every) { mixer.setTime(t); root.updateWorldMatrix(true, true); out.push(measure()); }
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  return out;
}
/** Jeder fertige Clip einmal gemessen, zwölfmal je Sekunde */
const found = new Map(clips.map((clip) => [clip.name, shots(clip, 1 / 12)]));
const deepest = (list: readonly Pierced[]) => Math.max(...list.map((p) => p.depth));

test("FA-E-35: In keinem Clip sticht Fabulas Ärmel weiter als 2 mm durch das Cape", () => {
  for (const [name, list] of found) assert.ok(deepest(list) < SEEN, `„${name}“: ${mm(deepest(list))} mm`);
});

test("FA-E-35: Gegenprobe, ohne die Spuren des Capes sticht der Arm beim Winken durch", () => {
  const depth = deepest(shots(source.clips.find((c) => c.name === "winken")!, 0.1));
  assert.ok(depth > 0.02, `nur ${mm(depth)} mm`);
});

test("FA-E-35: Auch in der Überblendung zwischen ihren Bewegungen bleibt das Cape über dem Arm", () => {
  const rig = createCharacterRig(root, clips, figureSchema.parse(JSON.parse(fs.readFileSync(new URL(`../../kapitel1/world3d/figuren/${ID}.json`, import.meta.url), "utf8"))));
  const pairs = clips.flatMap(({ name }) => (name === "idle" ? [] : [["idle", name], [name, "idle"]] as const)), all = [...pairs, ["walk", "talk"], ["talk", "walk"], ["winken", "talk"], ["geschichte-erzaehlen", "talk"]] as const;
  for (const [from, to] of all) {
    rig.play(from, { fade: 0, restart: true, from: clipOf(from).duration * 0.4 }); rig.settle(); rig.update(1 / 60); rig.play(to, { fade: 0.22, restart: true });
    let depth = 0;
    for (let i = 0; i < 16; i++) { rig.update(1 / 60); if (i % 2) continue; root.updateWorldMatrix(true, true); depth = Math.max(depth, measure().depth); }
    assert.ok(depth < FADING, `„${from}“ nach „${to}“: ${mm(depth)} mm`);
  }
  rig.dispose();
});

test("FA-E-35: Das Cape liegt auf und steht nie in der Luft", () => {
  for (const [name, list] of found) { const above = Math.max(...list.map((p) => p.above)); assert.ok(above < 0.06, `„${name}“: ${(above * 100).toFixed(1)} cm über dem Arm`); }
});

test("FA-E-35: Der Saum des Capes behält seine Länge auf ein Viertel, beim Gehen genau", () => {
  for (const [name, list] of found) for (const { hem } of list) assert.ok(hem > 0.9 && hem < 1.25, `„${name}“: ${(hem * 100).toFixed(0)} %`);
  for (const { hem } of found.get("walk")!) assert.ok(Math.abs(hem - 1) < 0.02, `Gehen: ${(hem * 100).toFixed(1)} %`);
});

test("FA-E-35: Keine Bahn des Capes zuckt: höchstens 12 Grad von Bild zu Bild, und Schleifen schließen sich", () => {
  for (const { name, tracks } of clips) for (const track of tracks.filter((t) => /^umhang_\d\.quaternion$/.test(t.name))) {
    const at = (i: number) => new Quaternion().fromArray(track.values, i * 4), last = track.times.length - 1, degrees = (a: number, b: number) => (at(a).angleTo(at(b)) * 180) / Math.PI;
    for (let i = 1; i <= last; i++) assert.ok(degrees(i - 1, i) < 12, `„${name}“, ${track.name} bei ${track.times[i]!.toFixed(2)} s: ${degrees(i - 1, i).toFixed(0)}°`);
    if (["idle", "walk", "talk"].includes(name)) assert.ok(degrees(0, last) < 1.5, `„${name}“, ${track.name}: ${degrees(0, last).toFixed(1)}° zwischen Ende und Anfang`);
  }
});

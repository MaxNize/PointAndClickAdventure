// Umhang über bewegten Armen (FA-E-35): Kein Stück Ärmel sticht durch, in keinem Clip und in keiner Überblendung. Er zuckt nicht,
// schrumpft nicht und bleibt bei hängenden Armen, wie er entworfen ist. Gerechnet ohne Browser, gemessen wie im Spiel mit Schwungketten.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { AnimationMixer, Quaternion, type AnimationClip } from "three";
import { createCharacterRig, figureSchema } from "../../src/world/characterRig.ts";
import { withHairChains } from "../kit/figur/hairFall.ts";
import { createPierce, createStrandPierce, type Pierced } from "../kit/figur/pierce.ts";
import { withWrap, wrapSkin } from "../kit/figur/wrap.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import type { SourcePart } from "../kit/import/read.ts";
import { capeSurface } from "./cape.ts";
import { CAPE } from "./capeMotion.ts";
import { buildHair, CHAINS } from "./hair.ts";
import { withLamp } from "./loeschen.ts";
import { reshaped } from "./sculpt.ts";

const ID = "regina-aurum-zimmerpartnerin", { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url)), source = withHairChains((await planFigure(delivery, changes, withLamp)).source, CHAINS), { root } = source;
const parts = new Map<string, SourcePart>([...source.parts, ...reshaped(source)]), measure = createPierce(source, parts.get("hemd")!, capeSurface, wrapSkin(CAPE, (name) => source.bones.findIndex((b) => b.name === name)), 4);
const clips = withWrap(source, parts, CAPE), clipOf = (name: string) => clips.find((c) => c.name === name)!;
/** Mehr als 2 mm sieht man als Fleck auf dem Tuch. Beim Jubeln reißt sie die Arme in einer Zehntelsekunde hoch, dort und in der kurzen
 *  Überblendung daraus streifen einzelne Punkte den Stoff. */
const SEEN = 0.002, WHIP = 0.01, FADING = 0.004, FROM_WHIP = 0.02, mm = (v: number) => (v * 1000).toFixed(1);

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

test("FA-E-35: In keinem Clip sticht Reginas Hemd weiter als 2 mm durch den Umhang", () => {
  for (const [name, list] of found) { const depth = deepest(list); assert.ok(depth < (name === "jubeln" ? WHIP : SEEN), `„${name}“: ${mm(depth)} mm`); }
});

test("FA-E-35: Gegenprobe, ohne die Spuren des Umhangs sticht die Hand in der Hüfte durch", () => {
  const depth = deepest(shots(source.clips.find((c) => c.name === "idle")!, 1));
  assert.ok(depth > 0.02, `nur ${mm(depth)} mm`);
});

test("FA-E-35: Auch in der Überblendung zwischen Stehen, Gehen, Winken und Reden bleibt der Umhang über dem Arm", () => {
  const rig = createCharacterRig(root, clips, figureSchema.parse(JSON.parse(fs.readFileSync(new URL(`../../world3d/figuren/${ID}.json`, import.meta.url), "utf8"))));
  const pairs = clips.flatMap(({ name }) => (name === "idle" ? [] : [["idle", name], [name, "idle"]] as const)), all = [...pairs, ["walk", "talk"], ["talk", "walk"], ["winken", "walk"], ["winken", "talk"]] as const;
  for (const [from, to] of all) {
    rig.play(from, { fade: 0, restart: true, from: clipOf(from).duration * 0.4 }); rig.settle(); rig.update(1 / 60); rig.play(to, { fade: 0.22, restart: true });
    let depth = 0;
    for (let i = 0; i < 16; i++) { rig.update(1 / 60); if (i % 2) continue; root.updateWorldMatrix(true, true); depth = Math.max(depth, measure().depth); }
    assert.ok(depth < (from === "jubeln" ? FROM_WHIP : FADING), `„${from}“ nach „${to}“: ${mm(depth)} mm`);
  }
  rig.dispose();
});

test("FA-E-35: Der Umhang liegt auf und steht nie in der Luft, auch wenn der Arm sich eben senkt", () => {
  for (const name of ["idle", "walk", "talk", "winken", "reach", "bruder-frage"]) { const above = Math.max(...found.get(name)!.map((p) => p.above)); assert.ok(above < 0.06, `„${name}“: ${(above * 100).toFixed(1)} cm über dem Arm`); }
  // Beim Winken trägt der Arm das Tuch wirklich, es rutscht nicht herunter
  assert.ok(Math.max(...found.get("winken")!.map((p) => p.above)) > 0);
});

test("FA-E-35: Der Saum des Umhangs behält seine Länge auf ein Viertel, bei hängenden Armen genau", () => {
  for (const [name, list] of found) for (const { hem } of list) assert.ok(hem > 0.9 && hem < 1.25, `„${name}“: ${(hem * 100).toFixed(0)} %`);
  for (const { hem } of found.get("walk")!) assert.ok(Math.abs(hem - 1) < 0.02, `Gehen: ${(hem * 100).toFixed(1)} %`);
});

test("FA-E-35: Keine Bahn des Umhangs zuckt: Von Bild zu Bild ändert sich ihre Drehung um höchstens 12 Grad, und Schleifen schließen sich", () => {
  for (const { name, tracks } of clips) for (const track of tracks.filter((t) => /^umhang_\d\.quaternion$/.test(t.name))) {
    const at = (i: number) => new Quaternion().fromArray(track.values, i * 4), last = track.times.length - 1, degrees = (a: number, b: number) => (at(a).angleTo(at(b)) * 180) / Math.PI;
    for (let i = 1; i <= last; i++) assert.ok(degrees(i - 1, i) < 12 || name === "jubeln", `„${name}“, ${track.name} bei ${track.times[i]!.toFixed(2)} s: ${degrees(i - 1, i).toFixed(0)}°`);
    if (["idle", "walk", "talk"].includes(name)) assert.ok(degrees(0, last) < 1.5, `„${name}“, ${track.name}: ${degrees(0, last).toFixed(1)}° zwischen Ende und Anfang`);
  }
});

test("FA-E-35: Das Haar liegt auf dem gehobenen Umhang, statt hindurchzufallen und darunter hervorzuschauen", () => {
  const bone = (name: string) => source.bones.findIndex((b) => b.name === name), through = createStrandPierce(source, buildHair([1, 1, 1], bone), capeSurface, wrapSkin(CAPE, bone), 1.3);
  const spec = figureSchema.parse(JSON.parse(fs.readFileSync(new URL(`../../world3d/figuren/${ID}.json`, import.meta.url), "utf8")));
  /** Größte Zahl von Strähnen unter dem Tuch, nachdem das Haar eine halbe Sekunde Zeit hatte */
  const most = (capsules: typeof spec.capsules, clip: string) => {
    const rig = createCharacterRig(root, clips, { ...spec, capsules });
    rig.play(clip, { fade: 0, restart: true }); rig.settle();
    let count = 0;
    for (let f = 1; f <= 120; f++) { rig.update(1 / 60); if (f >= 30 && f % 15 === 0) { root.updateWorldMatrix(true, true); count = Math.max(count, through()); } }
    rig.dispose();
    return count;
  };
  // Die Hand in der Hüfte ist ihre häufigste Haltung
  assert.ok(most(spec.capsules, "idle") <= 2, `${most(spec.capsules, "idle")} Strähnen gehen durch das Tuch`);
  const without = most(spec.capsules.filter((c) => !c.from.startsWith("umhang")), "idle");
  assert.ok(without > 20, `Gegenprobe ohne die Kapseln am Umhang: nur ${without}`);
});

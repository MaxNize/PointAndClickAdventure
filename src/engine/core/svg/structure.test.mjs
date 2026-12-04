// Tests der Struktur-Prüfungen im Validator (NF-V-01): Raumteile, Figuren, Gegenstände und Animationen.
// Grundlage sind die Testinhalte der E2E-Tests, im Speicher gezielt verändert.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";

const FIXTURE = path.join(repoRoot(), "e2e", "fixtures", "content");
const ROOM_SVG = "content/rooms/testraum/room.svg";
const ROOM_JSON = "content/rooms/testraum/room.json";
const FIGUR = "content/characters/figur-a/character.svg";
const FIGUR_JSON = "content/characters/figur-a/character.json";
const ANIM = "content/characters/figur-a/animations.json";
const KUGEL = "content/items/kugel/world.svg";

const track = (part, keyframes) => ({ part, keyframes });
const nicken = () => track("kopf", [{ t: 0, rotate: 0 }, { t: 1, rotate: 3 }]);
const view = () => ({ tracks: [nicken()] });
const all = () => ({ side: view(), front: view(), back: view() });
/** Gültige Pflicht-Animationen für figur-a: idle und walk in allen Ansichten, talk ohne back. */
const animations = () => ({
  idle: { loop: true, duration: 2, views: all() },
  walk: { loop: true, duration: 1, views: all() },
  talk: { loop: true, duration: 1, views: { side: view(), front: view() } },
});

/** Fehler nach einer Änderung der Testinhalte, als `<code> <datei> <meldung>`. */
function found(change) {
  const files = structuredClone(readContent(FIXTURE).files);
  change(files);
  return validateContent(files).errors.map((e) => `${e.code} ${e.file} ${e.message}`);
}
const codes = (change) => found(change).map((e) => e.split(" ")[0]);
const replace = (file, from, to) => (files) => void (files[file] = files[file].replace(from, to));
const withAnimations = (edit = () => {}) => (files) => {
  files[ANIM] = animations();
  edit(files[ANIM], files);
};

// Raumteile

const BG = '<g id="layer-background">';
// Teile und Raumanimationen des Testraums (FA-E-23, FA-E-24) bleiben erhalten, `json.parts` kommt dazu,
// `json.animations` kommt davor, damit die Fehlermeldungen mit `animations.0` beginnen.
const prependAnimations = (room, animations) => ({ animations: [...animations, ...(room.animations ?? [])] });
const withParts = (svgParts, json) => (files) => {
  replace(ROOM_SVG, BG, `${BG}${svgParts}`)(files);
  const room = files[ROOM_JSON];
  const animations = json.animations && prependAnimations(room, json.animations);
  Object.assign(room, json, json.parts && { parts: { ...room.parts, ...json.parts } }, animations);
};
const flamme = { part: "flamme", duration: 1, origin: [0, 0], keyframes: [{ t: 0, scaleY: 1 }, { t: 1, scaleY: 1.1 }] };

test("NF-V-01: Raumteile mit Eintrag in parts oder animations bestehen den Validator", () => {
  const json = { parts: { "kiste-zu": { visibleIf: { not: { flag: "item.testraum.kugel.taken" } } } }, animations: [flamme] };
  assert.deepEqual(found(withParts('<g data-part="kiste-zu"/><g data-part="flamme"/>', json)), []);
});

test("NF-V-01: Teil ohne Eintrag meldet room.part-unmapped, Eintrag ohne Teil room.part-unknown", () => {
  assert.deepEqual(found(withParts('<g data-part="deko"/>', { animations: [flamme] })), [
    `room.part-unmapped ${ROOM_SVG} Zeile 8: Teil „deko“ steht weder in parts noch in animations`,
    `room.part-unknown ${ROOM_JSON} animations.0.part: kein data-part „flamme“ im SVG`,
  ]);
});

test("NF-V-01: doppelter oder falsch geschriebener Teilname meldet room.part-duplicate", () => {
  // Ein falsch geschriebener Name in room.json scheitert schon am Schema. Hier steht er nur im SVG.
  const change = withParts('<g data-part="flamme"/><g data-part="flamme"/><g data-part="Flamme_2"/>', { animations: [flamme] });
  assert.deepEqual(found(change), [
    `room.part-duplicate ${ROOM_SVG} Zeile 8: Teilname „Flamme_2“ verletzt das ID-Format`,
    `room.part-unmapped ${ROOM_SVG} Zeile 8: Teil „Flamme_2“ steht weder in parts noch in animations`,
    `room.part-duplicate ${ROOM_SVG} Teilname „flamme“ ist im Raum doppelt`,
  ]);
});

test("NF-V-01: Teil in der Gruppe hotspots meldet room.part-in-hotspots", () => {
  const change = (f) => {
    replace(ROOM_SVG, '<g id="hotspots">', '<g id="hotspots"><g data-part="flamme"/>')(f);
    Object.assign(f[ROOM_JSON], prependAnimations(f[ROOM_JSON], [flamme]));
  };
  assert.deepEqual(codes(change), ["room.part-in-hotspots"]);
});

test("NF-V-01: Raumanimation mit Skalierung ohne origin meldet room.animation-origin-missing, Verschiebung braucht keinen", () => {
  const ohne = { ...flamme, origin: undefined };
  const schieben = { ...flamme, part: "blase", origin: undefined, keyframes: [{ t: 0, y: 0 }, { t: 1, y: -20 }] };
  assert.deepEqual(codes(withParts('<g data-part="flamme"/><g data-part="blase"/>', { animations: [ohne, schieben] })), [
    "room.animation-origin-missing",
  ]);
});

test("NF-V-01: Keyframes nicht aufsteigend oder länger als duration melden animation.keyframes-invalid", () => {
  const rueckwaerts = { ...flamme, keyframes: [{ t: 0.5, scaleY: 1 }, { t: 0.5, scaleY: 1.1 }] };
  const zuLang = { ...flamme, part: "blase", keyframes: [{ t: 0, scaleY: 1 }, { t: 2, scaleY: 1 }] };
  assert.deepEqual(found(withParts('<g data-part="flamme"/><g data-part="blase"/>', { animations: [rueckwaerts, zuLang] })), [
    `animation.keyframes-invalid ${ROOM_JSON} animations.0.keyframes.1: t=0.5 nicht größer als der Keyframe davor`,
    `animation.keyframes-invalid ${ROOM_JSON} animations.1: letztes t=2 ist größer als duration=1`,
  ]);
});

// Figuren und Gegenstände

test("NF-V-01: fehlende Ansicht meldet character.view-missing", () => {
  assert.deepEqual(found(replace(FIGUR, 'id="view-back"', 'id="view-hinten"')), [
    `character.view-missing ${FIGUR} Ansichtsgruppe „view-back“ fehlt`,
  ]);
});

test("NF-V-01: doppelter Teilname in einer Ansicht meldet character.part-duplicate", () => {
  const change = replace(FIGUR, '<g id="view-front">', '<g id="view-front"><g data-part="kopf"/>');
  assert.deepEqual(found(change), [`character.part-duplicate ${FIGUR} view-front: Teilname „kopf“ ist doppelt`]);
});

test("NF-V-01: fehlender oder doppelter Anker meldet character.anchor-missing", () => {
  const ohne = (f) => void (f[FIGUR] = f[FIGUR].replace('<circle data-part="anchor"', '<circle'));
  assert.deepEqual(found(ohne), [`character.anchor-missing ${FIGUR} view-side: Anker data-part="anchor" fehlt`]);
  const doppelt = replace(FIGUR, '<g id="view-front">', '<g id="view-front"><circle data-part="anchor" r="1"/>');
  assert.deepEqual(found(doppelt), [`character.anchor-missing ${FIGUR} view-front: 2 Anker, erlaubt ist genau einer`]);
});

test("NF-V-01: character.json ohne character.svg meldet character.svg-missing", () => {
  assert.deepEqual(found((f) => delete f[FIGUR]), [`character.svg-missing ${FIGUR_JSON} character.svg fehlt neben character.json`]);
});

test("NF-V-01: world.svg ohne Anker meldet item.anchor-missing", () => {
  assert.deepEqual(found(replace(KUGEL, ' data-part="anchor"', "")), [`item.anchor-missing ${KUGEL} world.svg: Anker data-part="anchor" fehlt`]);
});

// Figurenanimationen

test("NF-V-01: Figur ohne animations.json ist erlaubt, mit gültigen Pflicht-Animationen auch", () => {
  assert.deepEqual(found(() => {}), []);
  assert.deepEqual(found(withAnimations()), []);
});

test("NF-V-01: fehlende Pflicht-Animation oder Ansicht meldet animation.required-missing, talk darf in back fehlen", () => {
  const change = withAnimations((a) => {
    delete a.idle;
    delete a.walk.views.front;
  });
  assert.deepEqual(found(change), [
    `animation.required-missing ${ANIM} Pflicht-Animation „idle“ fehlt`,
    `animation.required-missing ${ANIM} „walk“ fehlt in der Ansicht front`,
  ]);
});

test("NF-V-01: Teil, das es in der Ansicht nicht gibt, meldet animation.part-unknown", () => {
  const change = withAnimations((a) => a.talk.views.front.tracks.push(track("mund", [{ t: 0, y: 0 }])));
  assert.deepEqual(found(change), [`animation.part-unknown ${ANIM} talk.views.front.tracks.1: Teil „mund“ fehlt in view-front`]);
});

test("NF-V-01: drehendes Teil ohne Drehpunkt meldet character.pivot-missing, Verschiebung und Deckkraft brauchen keinen", () => {
  const change = withAnimations((a) => {
    a.idle.views.side.tracks.push(track("koerper", [{ t: 0, rotate: 0 }]));
    a.idle.views.side.tracks.push(track("bein-links", [{ t: 0, x: 1, opacity: 0.5 }]));
  });
  assert.deepEqual(found(change), [
    `character.pivot-missing ${FIGUR_JSON} pivots.side.koerper fehlt (gebraucht von idle.views.side.tracks.1 in animations.json)`,
  ]);
});

test("NF-V-01: Keyframes einer Figurenanimation länger als duration melden animation.keyframes-invalid", () => {
  const change = withAnimations((a) => a.walk.views.back.tracks.push(track("kopf", [{ t: 0, rotate: 0 }, { t: 1.5, rotate: 2 }])));
  assert.deepEqual(codes(change), ["animation.keyframes-invalid"]);
});

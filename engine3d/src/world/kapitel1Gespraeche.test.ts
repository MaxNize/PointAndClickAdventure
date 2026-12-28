// Alle Gespräche und Szenen von Kapitel 1, gespielt auf allen Wegen: Wer spricht, ist zu sehen, niemand steht davor, kein Kopf ist oben
// abgeschnitten. Gerechnet aus den Daten (kapitel1Talks.ts), ohne Grafik.
import assert from "node:assert/strict";
import test from "node:test";
import { talksOf } from "../features/director/dialogShots.ts";
import { content, own, roomOf } from "./kapitel1Stage.ts";
import { cutHeads, everythingSaid, hiddenSpeaker, peeping, type Said } from "./kapitel1Talks.ts";

const ALL = everythingSaid(), HONOR = "honor-plumbum-mitschueler", CRETA = "creare-creta-professor-alchemie-techniken";
const faults = (said: Said[], of: (s: Said) => string[]) => [...new Set(said.flatMap((s) => of(s).map((f) => `${s.id}, ${s.camera}: ${f}`)))].sort();

test("FA-E-37: In jedem Gespräch von Kapitel 1 steht niemand vor dem Sprecher, und kein Kopf ist oben abgeschnitten", () => {
  const talks = ALL.filter((s) => !s.scene), told = new Set(ALL.flatMap((s) => [s.id, s.talk]));
  const wanted = [...own].flatMap((id) => talksOf(roomOf(id)).map((k) => k.dialog)).filter((id) => content.dialogs.has(id));
  assert.deepEqual([...new Set(wanted)].filter((id) => !told.has(id)), [], "kein Weg führt dieses Gespräch");
  assert.deepEqual(faults(talks, (s) => [...hiddenSpeaker(s), ...cutHeads(s)]), []);
});

test("FA-E-37: Eine Kamera hinter der Spielfigur fällt auf, in der Prüfung und an der Lagertür", () => {
  const with1 = (id: string, speaker: string, view: Said["view"]) => { const said = ALL.find((s) => !s.scene && s.id === id && s.speaker === speaker)!; return [...hiddenSpeaker({ ...said, view }), ...cutHeads({ ...said, view })]; };
  assert.deepEqual(with1("r05-honor", HONOR, { position: [5.35, 1.5, 4], target: [6.5, 1.35, 2.45], fov: 32 }), [`player steht vor ${HONOR}`]);
  assert.deepEqual(with1("r01-tuer", CRETA, { position: [4.75, 1.35, 2.1], target: [4.72, 1.1, 0.05], fov: 30 }), ["player oben abgeschnitten"]);
});

test("FA-E-41: Spricht Audacia im Lehrgang, sieht niemand halb hinter ihrem Kopf hervor", () => {
  const said = ALL.filter((s) => !s.scene && s.room === "lehrgang" && s.speaker === "audacia-ferrum-neue-freundin");
  assert.deepEqual([...new Set(said.map((s) => s.id))].sort(), ["techniken-fehlt", "w2-freunde"]);
  assert.deepEqual(faults(said, peeping), []);
  // Gegenprobe: ihr früherer Platz mit der Kamera, die damals galt
  const view: Said["view"] = { position: [4.55, 1.5, 3.35], target: [5.45, 1.35, 2.65], fov: 34 };
  const before = said.map((s) => ({ ...s, view, people: s.people.map((p) => (p.id === s.speaker ? { ...p, x: 5.45, z: 2.65 } : p)) }));
  assert.equal(faults(before, peeping).length, 2, "an ihrem alten Platz fiel Fides auf");
});

/** Hier zeigt das Bild, worüber jemand spricht, oder die Totale des Orts. Jeder andere Satz zeigt seinen Sprecher. */
const ELSEWHERE: Record<string, readonly number[]> = {
  "erste-vorlesung": [5], "festsaal-ankunft": [1, 2], "platz-ankunft": [1], "r02-beginn": [3, 5], "r02-geklebt": [1], "r02-klaerwasser": [1], "r02-spaene": [1],
  "r05-beginn": [2, 6], "r05-lob": [3], "r06-geheilt": [2], "r06-gold": [2], "r06-semper-geht": [2],
  "plakette-ende": [2], plakettenkunde: [4, 7], "semester2-woche2": [1], "semester2-woche6": [1], "semester2-woche10": [1], "semester2-woche20": [1], trends: [7], "vorlesung-techniken": [3], "woche-19": [1],
};

test("FA-E-37: In jeder Szene von Kapitel 1 ist der Sprecher im Bild, außer das Bild zeigt, worüber er spricht", () => {
  const open = ALL.filter((s) => s.scene && hiddenSpeaker(s).some((f) => f.endsWith("nicht im Bild"))), found = new Set(open.map((s) => `${s.id} ${s.camera}`));
  const allowed = Object.entries(ELSEWHERE).flatMap(([id, shots]) => shots.map((n) => `${id} Einstellung ${n}`));
  assert.deepEqual([...found].filter((k) => !allowed.includes(k)), []);
  assert.deepEqual(allowed.filter((k) => !found.has(k)), [], "steht unnötig in der Liste");
});

test("FA-E-78: Ein offenes Buch hält die Prüfung der Sätze nicht auf, und ein Weg, der hängt, fällt auf", (t) => {
  const start = roomOf(content.game!.startRoom), before = start.onEnter, pages = [{ label: "1", text: "Eins." }];
  t.after(() => { start.onEnter = before; content.books.delete("probe"); });
  content.books.set("probe", { def: { schemaVersion: 1, id: "probe", title: "Probe", start: "1", pages }, file: "" });
  start.onEnter = [{ type: "openBook", book: "probe" }, ...(before ?? [])];
  // Das Buch verschiebt alles danach um einen Tick, Kamera und Weg liegen dann um Millimeter anders.
  const lines = (all: Said[]) => all.map(({ view: _view, people, ...said }) => ({ ...said, who: people.map((p) => p.id) }));
  assert.deepEqual(lines(everythingSaid()), lines(ALL));
  start.onEnter = [{ type: "wait", ms: 400_000 }, ...(before ?? [])];
  assert.throws(() => everythingSaid(), /Nach dem Start hängt der Weg/);
});

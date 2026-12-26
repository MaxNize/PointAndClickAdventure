// Tests zum Zustand des Rezeptbuchs (FA-G-01, FA-G-03), ohne Browser, mit den Testinhalten: „trank“ auf Seite 1 nach dem
// ersten Meilenstein, „leim“ und „salbe“ auf Seite 2 und 3 nach dem zweiten.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../../core/content/validate.ts";
import { createRuntime } from "../../core/runtime/runtime.ts";
import { createBookControl } from "./bookControl.ts";
import { BOXES, PAGE } from "./layout.ts";

const files = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;

/** Laufendes Spiel mit Buch. `holds`: so viele Gründe halten die Uhr. `onEnter`: Effekte beim Betreten des Startraums. */
function game({ onEnter } = {}) {
  const own = structuredClone(files);
  if (onEnter) own["content/rooms/testraum/room.json"].onEnter = onEnter;
  const { content, errors } = validateContent(own);
  assert.deepEqual(errors, []);
  let saved;
  const store = { read: () => saved, write: (text) => { saved = text; } };
  const rt = createRuntime(content, { room: "testraum", spawn: "start" }, [], store);
  const gate = { free: true, holds: 0 };
  const book = createBookControl(rt, { ready: () => gate.free, hold: () => { gate.holds++; return () => { gate.holds--; }; } });
  const disconnect = book.connect();
  rt.start();
  const frame = (n = 1) => { for (let i = 0; i < n; i++) { rt.tick(50); book.check(); } };
  frame();
  /** Sequenz, die einen Meilenstein setzt, und ein paar Bilder danach */
  const milestone = (which) => { rt.runEffects([{ type: "startCutscene", cutscene: `rezepte-${which}` }]); frame(20); };
  return { rt, book, gate, frame, milestone, disconnect, view: () => book.getSnapshot() };
}
const names = (view) => view.pages.map((p) => p.recipe?.name);
const ok = (result) => assert.deepEqual(result, { ok: true });

test("FA-G-03: ohne freigeschaltetes Rezept gibt es kein Buch, auch nicht mit der Taste", () => {
  const { book, gate, view } = game();
  assert.deepEqual(view().pages, []);
  book.toggle();
  assert.equal(view().open, false);
  assert.equal(gate.holds, 0);
});

test("FA-G-03: beim ersten Rezept geht das Buch von selbst auf, sobald das Skript ruht, beim zweiten Meilenstein meldet es nur Neues", () => {
  const { rt, book, frame, milestone, gate, view } = game();
  rt.runEffects([{ type: "startCutscene", cutscene: "rezepte-erste" }]);
  frame(2);
  assert.equal(rt.busy, true);
  assert.equal(view().open, false, "die Sequenz läuft noch");
  frame(10);
  assert.deepEqual([view().open, view().byItself, [...view().fresh], gate.holds], [true, true, ["trank"], 1]);
  assert.deepEqual(names(view()), ["Trank", undefined]);
  book.close();
  milestone("zweite");
  assert.equal(view().open, false, "nur beim allerersten Rezept");
  assert.deepEqual([...view().fresh], ["leim", "salbe"]);
  assert.deepEqual(names(view()), ["Trank", "Leim", "Wundersalbe nach Meister", undefined]);
  book.toggle();
  assert.deepEqual([view().first, view().byItself], [1, false], "aufgeschlagen, wo das erste neue Rezept steht");
  book.close();
  assert.deepEqual([...view().fresh], ["salbe"], "Leim ist angesehen, die Salbe eine Seite weiter noch nicht");
  book.toggle();
  assert.equal(view().first, 3);
  book.turn(-1);
  assert.deepEqual([view().first, view().fresh.size], [1, 0]);
  book.close();
  book.toggle();
  assert.equal(view().first, 1, "das Buch merkt sich die Seite");
});

test("FA-G-03: geht das Buch gleich von selbst auf, meldet niemand vorher, was neu ist", () => {
  const { rt, book, frame, gate, view } = game();
  gate.free = false;
  rt.runEffects([{ type: "startCutscene", cutscene: "rezepte-erste" }]);
  for (let i = 0; i < 20; i++) { frame(); assert.deepEqual([view().open, [...view().fresh]], [false, []], `Bild ${i}`); }
  gate.free = true;
  frame();
  assert.deepEqual([view().open, [...view().fresh]], [true, ["trank"]], "beides im selben Bild");
  book.close();
  assert.equal(view().fresh.size, 0);
});

test("FA-G-03: im schmalen Fenster liegt eine Seite auf, Blättern geht dann um eine Seite, nur sie gilt als angesehen", () => {
  const { book, milestone, view } = game();
  milestone("erste");
  book.close();
  milestone("zweite");
  book.fit(1);
  book.toggle();
  assert.equal(view().first, 2);
  book.turn(-1);
  assert.deepEqual([view().first, [...view().fresh]], [1, ["salbe"]]);
  book.turn(1);
  book.fit(2);
  assert.equal(view().first, 1, "wieder breit: die Doppelseite dazu");
});

test("FA-G-03: solange das Buch nicht aufgehen darf, wartet es, z. B. bei offenem Fenster", () => {
  const { milestone, frame, gate, view } = game();
  gate.free = false;
  milestone("erste");
  assert.equal(view().open, false);
  gate.free = true;
  frame();
  assert.equal(view().open, true);
});

test("FA-G-03: was der Startraum beim Betreten freischaltet, gilt als bekannt: nichts springt auf, nichts ist neu", () => {
  for (const onEnter of [[{ type: "setFlag", flag: "rezepte.erste" }], [{ type: "wait", ms: 100 }, { type: "setFlag", flag: "rezepte.erste" }]]) {
    const { frame, view } = game({ onEnter });
    frame(20);
    assert.deepEqual(names(view()), ["Trank", undefined]);
    assert.deepEqual([view().open, [...view().fresh]], [false, []]);
  }
});

test("FA-G-03: Laden öffnet nichts und markiert nichts als neu, auch aus einem anderen Raum", () => {
  for (const room of ["testraum", "nebenraum"]) {
    const { rt, book, frame, milestone, view } = game();
    milestone("erste");
    milestone("zweite");
    book.close();
    ok(rt.dispatch({ type: "save" }));
    rt.setFlag("rezepte.erste", false);
    rt.setFlag("rezepte.zweite", false);
    if (room !== "testraum") rt.runEffects([{ type: "changeRoom", room, spawn: Object.keys(rt.content.rooms.get(room).def.spawns)[0] }]);
    frame(3);
    assert.equal(rt.state.room, room);
    assert.deepEqual(view().pages, []);
    ok(rt.dispatch({ type: "load" }));
    frame(3);
    assert.equal(view().pages.length, 4, "alle Rezepte sind wieder da");
    assert.deepEqual([view().open, [...view().fresh]], [false, []], room);
  }
});

test("FA-G-03: ein Meilenstein kurz vor dem Raumwechsel zählt als neu, das Buch öffnet sich im nächsten Raum", () => {
  const { rt, frame, view } = game();
  rt.runEffects([{ type: "setFlag", flag: "rezepte.erste" }, { type: "changeRoom", room: "nebenraum", spawn: Object.keys(rt.content.rooms.get("nebenraum").def.spawns)[0] }]);
  frame(40);
  assert.equal(rt.state.room, "nebenraum");
  assert.equal(view().open, true);
});

test("FA-G-01: Herstellen zeigt das Ergebnis mit crafted, Umblättern nimmt es weg, der Bestand bleibt", () => {
  const { book, milestone, view } = game();
  milestone("erste");
  milestone("zweite");
  assert.equal(view().open, false, "die Sequenz hat es geschlossen");
  book.toggle();
  book.craft("trank");
  book.craft("trank");
  assert.deepEqual(view().crafted, { recipe: "trank", times: 2 });
  assert.equal(view().pages[0].held, 2);
  book.turnTo(3);
  assert.deepEqual([view().first, view().crafted, view().pages[0].held], [3, undefined, 2]);
  book.turnTo(99);
  assert.equal(view().first, 3);
  book.turnTo(-5);
  assert.equal(view().first, 1);
});

test("FA-G-01: das Ergebnis hängt am Ereignis, nicht an der Zusage: ein abgelehntes craft zeigt nichts Hergestelltes", () => {
  const { rt, book, milestone, view } = game();
  milestone("erste");
  book.craft("gibt-es-nicht");
  assert.deepEqual([view().crafted, view().refused], [undefined, true]);
  // Ein Kern, der zusagt, aber noch nichts liefert (später ein Minispiel): Die Anzeige wartet.
  const { dispatch } = rt;
  rt.dispatch = () => ({ ok: true });
  book.craft("trank");
  assert.equal(view().crafted, undefined);
  rt.dispatch = dispatch;
  book.craft("trank");
  assert.deepEqual([view().crafted, view().refused], [{ recipe: "trank", times: 1 }, false]);
});

test("FA-G-03: jeder Weg hinaus lässt die Uhr weiterlaufen: Taste, Schließen, Raumwechsel, Laden, Gespräch, Sequenz, Spielende, Abhängen", () => {
  const ways = {
    taste: ({ book }) => book.toggle(),
    schliessen: ({ book }) => book.close(),
    raumwechsel: ({ rt }) => rt.events.emit("roomEntered", { room: "nebenraum" }),
    laden: ({ rt }) => { ok(rt.dispatch({ type: "save" })); ok(rt.dispatch({ type: "load" })); },
    gespraech: ({ rt }) => rt.runEffects([{ type: "startDialog", dialog: "figur-b-hallo" }]),
    sequenz: ({ rt }) => rt.runEffects([{ type: "startCutscene", cutscene: "test-sequenz" }]),
    ende: ({ rt }) => rt.runEffects([{ type: "endGame" }]),
    abhaengen: ({ disconnect }) => disconnect(),
  };
  for (const [name, leave] of Object.entries(ways)) {
    const g = game();
    g.milestone("erste");
    assert.deepEqual([g.view().open, g.gate.holds], [true, 1], name);
    leave(g);
    assert.deepEqual([g.view().open, g.gate.holds], [false, 0], name);
    g.book.close();
    assert.equal(g.gate.holds, 0, `${name}: zweimal schließen gibt nur einmal frei`);
  }
});

const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const onPage = ({ x, y, w, h }) => x >= 0 && y >= 0 && x + w <= PAGE.w && y + h <= PAGE.h;

test("FA-G-03: jeder Kasten liegt auf der Seite, keiner überdeckt einen anderen, Schrift ab 24 Punkte bei 1080p", () => {
  const all = Object.entries(BOXES);
  for (const [name, box] of all) {
    assert.ok(onPage(box), name);
    assert.ok((box.size ?? 24) >= 24, name);
    for (const [other, o] of all) assert.ok(name === other || apart(box, o), `${name} und ${other}`);
  }
});

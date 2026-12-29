// Zustand des aufgeschlagenen Rezeptbuchs (FA-G-01, FA-G-03), ohne Browser und ohne React. Der Kern sagt, was im Buch steht
// (core/recipes/book.ts), hier steht nur, ob es offen ist, welche Seite aufliegt und was noch niemand gelesen hat. „Neu“
// gilt für diese Sitzung und steht in keinem Spielstand.
//
// Von selbst öffnet sich das Buch genau einmal: wenn im laufenden Spiel das erste Rezept überhaupt frei wird. Es wartet,
// bis kein Skript mehr läuft. Was der Startraum beim Betreten freischaltet und was ein geladener Spielstand mitbringt, gilt
// als gelesen.
import { bookSpreads, unlockedRecipes, type BookPage } from "../../core/recipes/book.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";

/** Zuletzt Hergestelltes, bis man umblättert oder schließt. `times` zählt mit, damit die Anzeige auch das zweite Mal zeigt. */
export type Crafted = { recipe: string; times: number };

export type BookView = {
  open: boolean;
  /** Von selbst aufgegangen: Dann darf keine Taste, die noch dem Gespräch galt, etwas herstellen. */
  byItself: boolean;
  /** Alle Seiten der Reihe nach, immer eine gerade Anzahl. Ohne freigeschaltetes Rezept leer: Dann gibt es kein Buch. */
  pages: readonly BookPage[];
  /** Erste aufliegende Seite, ab 1. Mit zwei Seiten immer ungerade. */
  first: number;
  /** So viele Seiten liegen auf: 2, im schmalen Fenster 1. */
  span: Span;
  /** Rezepte, die in dieser Sitzung dazukamen und deren Seite noch niemand angesehen hat. Beim Verlassen der Seite gehen sie aus. */
  fresh: ReadonlySet<string>;
  crafted?: Crafted | undefined;
  /** Der Kern hat das letzte Herstellen abgelehnt. */
  refused: boolean;
};

export type Span = 1 | 2;

export type BookGate = {
  /** Darf das Buch jetzt aufgehen? Skript, Spielende und leeres Buch prüft es selbst. */
  ready(): boolean;
  /** Hält die Uhr des Spiels an, solange das Buch offen ist. Die Rückgabe lässt sie weiterlaufen. */
  hold?(): () => void;
  /** Uhr des Browsers in ms, Vorgabe `performance.now`. Nicht die des Spiels: Die steht bei offenem Buch. */
  now?(): number;
};

/** So lange nach dem Aufgehen von selbst gilt ein Klick daneben noch dem Gespräch davor (ms). */
export const IMPATIENT_MS = 500;

export type BookControl = {
  subscribe(onChange: () => void): () => void;
  getSnapshot(): BookView;
  /** Hängt sich an die Laufzeit. Die Rückgabe schließt das Buch und hängt es ab, danach darf `connect` wieder kommen. */
  connect(): () => void;
  /** Einmal je Bild aufrufen: Öffnet das Buch von selbst, sobald es darf. */
  check(): void;
  toggle(): void;
  close(): void;
  /** Klick daneben oder Rechtsklick. Gleich nach dem Aufgehen von selbst bleibt das Buch offen, es käme sonst nie wieder. */
  dismiss(): void;
  /** Legt die Doppelseite mit Seite `page` auf, begrenzt auf die vorhandenen. */
  turnTo(page: number): void;
  /** Blättert um eine Doppelseite weiter oder zurück, mit `span` 1 um eine Seite. */
  turn(by: 1 | -1): void;
  /** Meldet, wie viele Seiten im Fenster Platz haben. */
  fit(span: Span): void;
  craft(recipe: string): void;
};

type Shown = Omit<BookView, "pages" | "fresh" | "first"> & { page: number };
const CLOSED: Shown = { open: false, byItself: false, page: 1, span: 2, refused: false };
/** Danach gehört das Bild dem Spiel. `roomEntered` kommt auch beim Laden. */
const CLOSING = ["roomEntered", "gameEnded", "dialogOpened", "cutsceneStarted", "bookOpened", "boardOpened", "timingOpened"] as const;

export function createBookControl(runtime: Runtime, gate: BookGate): BookControl {
  const listeners = new Set<() => void>();
  let shown = CLOSED;
  let cache: { key: string; view: BookView } | undefined;
  let release: (() => void) | undefined;
  /** Freigeschaltet seit dem letzten Bild, noch nicht beurteilt. `room`: Raum, in dem es geschah. */
  let arrived: { room: string; ids: Set<string> } | undefined;
  /** Das Spiel stand seit seinem Beginn schon einmal still. Vorher gilt alles als bekannt. */
  let settled = false;
  let wantsOpen = false;
  let openedAt = 0;
  const now = gate.now ?? (() => performance.now());
  const unread = new Set<string>();

  const unlocked = () => unlockedRecipes(runtime.content, runtime.state);
  const changed = () => { for (const listener of [...listeners]) listener(); };
  const show = (next: Shown) => { shown = next; cache = undefined; changed(); };
  const pages = () => bookSpreads(runtime.content, runtime.state).flatMap((s) => [s.left, s.right]);
  const firstOf = ({ page, span }: Shown) => (span === 2 ? page - ((page + 1) % 2) : page);
  /** Was auflag, ist gelesen. */
  const read = () => {
    const first = firstOf(shown);
    if (shown.open) for (const { recipe } of pages().slice(first - 1, first - 1 + shown.span)) if (recipe) unread.delete(recipe.id);
  };
  const canOpen = () => !shown.open && !runtime.busy && !runtime.state.ended && unlocked().length > 0 && gate.ready();

  const open = (byItself: boolean) => {
    const first = unlocked().find((r) => unread.has(r.id));
    release = gate.hold?.();
    openedAt = now();
    wantsOpen = false;
    show({ ...shown, open: true, byItself, page: first?.page ?? Math.min(shown.page, pages().length) });
  };
  const close = () => {
    release?.();
    release = undefined;
    if (!shown.open) return;
    read();
    show({ ...CLOSED, page: shown.page, span: shown.span });
  };
  const turnTo = (page: number) => {
    const next = Math.min(pages().length, Math.max(1, page));
    if (!shown.open || firstOf({ ...shown, page: next }) === firstOf(shown)) return;
    read();
    show({ ...shown, page: next, crafted: undefined, refused: false });
  };

  const onFlag = ({ flag, on }: { flag: string; on: boolean }) => {
    const ids = on ? unlocked().filter((r) => r.unlockedBy === flag).map((r) => r.id) : [];
    if (ids.length) arrived = { room: runtime.state.room, ids: new Set([...(arrived?.ids ?? []), ...ids]) };
    changed();
  };
  const onRoom = ({ room }: { room: string }) => {
    // Laden setzt erst den Raum und meldet dann Flags, ein Raumwechsel umgekehrt. Kommt „Raum betreten“ also für den Raum, in
    // dem die Flags eben erst wechselten, stammen sie aus dem Spielstand.
    if (arrived?.room !== room) return;
    arrived = undefined;
    unread.clear();
    wantsOpen = false;
  };

  /** Beurteilt, was seit dem letzten Bild frei wurde. */
  const judge = () => {
    if (!arrived) return;
    const { ids } = arrived;
    arrived = undefined;
    if (!settled) return;
    if (unlocked().every((r) => ids.has(r.id))) wantsOpen = true;
    for (const id of ids) unread.add(id);
    cache = undefined;
    changed();
  };

  return {
    subscribe: (onChange) => { listeners.add(onChange); return () => void listeners.delete(onChange); },
    getSnapshot() {
      // Geht das Buch gleich von selbst auf, meldet erst das offene Buch, was neu ist, nicht schon die Übergabe davor.
      const all = pages(), news = wantsOpen ? [] : [...unread], key = JSON.stringify([all, news]);
      const { page: _, ...rest } = shown;
      if (cache?.key !== key) cache = { key, view: { ...rest, first: firstOf(shown), pages: all, fresh: new Set(news) } };
      return cache.view;
    },
    connect() {
      const { events } = runtime;
      const offs = [
        events.on("flagChanged", onFlag),
        events.on("inventoryChanged", changed),
        events.on("roomEntered", onRoom),
        events.on("crafted", ({ recipe }) => {
          if (shown.open) show({ ...shown, refused: false, crafted: { recipe, times: (shown.crafted?.times ?? 0) + 1 } });
        }),
        ...CLOSING.map((type) => events.on(type, close)),
      ];
      return () => { offs.forEach((off) => off()); close(); };
    },
    check() {
      judge();
      settled ||= !runtime.busy && gate.ready();
      if (wantsOpen && canOpen()) open(true);
    },
    toggle() {
      if (shown.open) close();
      else if (canOpen()) { judge(); open(false); }
    },
    close,
    dismiss() { if (!shown.byItself || now() - openedAt >= IMPATIENT_MS) close(); },
    turnTo,
    turn: (by) => turnTo(firstOf(shown) + by * shown.span),
    fit(span) { if (span !== shown.span) show({ ...shown, span }); },
    craft(recipe) {
      if (shown.open && !runtime.dispatch({ type: "craft", recipe }).ok) show({ ...shown, crafted: undefined, refused: true });
    },
  };
}

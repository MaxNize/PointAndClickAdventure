// Zählt, was ein Raum außerhalb der Grafikkarte anmeldet und beim Gehen wieder abmelden muss: Zuhörer, Dauerklänge, Rechenfäden.
// Die Grafikkarte zählt liveGpu.ts.
export type Held = { listeners: number; loops: number; workers: number };
type Maker = Record<string, (...args: never[]) => unknown>;

/** Zählt die Anmeldungen einer Methode, die eine Funktion zum Abmelden zurückgibt (`events.on`, `settings.subscribe`) */
function countOffs(target: object, name: string, held: Held): void {
  const owner = target as Maker, make = owner[name]!.bind(target) as (...args: never[]) => () => unknown;
  owner[name] = (...args) => {
    const off = make(...args);
    let on = true;
    held.listeners++;
    return () => { if (on) { on = false; held.listeners--; } return off(); };
  };
}

/** Zuhörer an Fenster, Seite und Bausteinen. Einmalige zählen nicht, sie gehen von selbst. */
function watchPage(held: Held): () => void {
  const page = EventTarget.prototype, { addEventListener: add, removeEventListener: remove } = page, known = new WeakMap<EventTarget, Map<string, Set<unknown>>>();
  const setOf = (target: EventTarget, type: string, how?: boolean | EventListenerOptions) => {
    const types = known.get(target) ?? new Map<string, Set<unknown>>(), key = `${type} ${String(typeof how === "object" ? (how.capture ?? false) : (how ?? false))}`, found = types.get(key) ?? new Set();
    known.set(target, types.set(key, found));
    return found;
  };
  const counts = (o: EventTarget) => o === window || o instanceof Node;
  page.addEventListener = function (this: EventTarget | undefined, type, listener, how) {
    const target = this ?? window, set = counts(target) && listener && !(typeof how === "object" && how.once) ? setOf(target, type, how) : undefined;
    if (set && !set.has(listener)) { set.add(listener); held.listeners++;
      // Ein Abbruch meldet ab, ohne `removeEventListener` zu rufen.
      if (typeof how === "object") how.signal?.addEventListener("abort", () => { if (set.delete(listener)) held.listeners--; }, { once: true });
    }
    add.call(target, type, listener, how);
  };
  page.removeEventListener = function (this: EventTarget | undefined, type, listener, how) {
    const target = this ?? window;
    if (counts(target) && setOf(target, type, how).delete(listener)) held.listeners--;
    remove.call(target, type, listener, how);
  };
  return () => { page.addEventListener = add; page.removeEventListener = remove; };
}

/** Dauerklänge, die niemand gestoppt hat. Was ausblendet, endet von selbst, je nach Last vor oder nach dem Zählen. Kurze Klänge auch. */
function watchLoops(held: Held): () => void {
  const node = AudioBufferSourceNode.prototype, { start, stop } = node, on = new WeakSet<AudioBufferSourceNode>();
  node.start = function (this: AudioBufferSourceNode, ...how: [number?, number?, number?]) {
    if (this.loop) { held.loops++; on.add(this); }
    start.apply(this, how);
  };
  node.stop = function (this: AudioBufferSourceNode, ...how: [number?]) {
    if (on.delete(this)) held.loops--;
    stop.apply(this, how);
  };
  return () => { node.start = start; node.stop = stop; };
}

function watchWorkers(held: Held): () => void {
  const Own = globalThis.Worker;
  globalThis.Worker = class extends Own {
    #on = true;
    constructor(...how: ConstructorParameters<typeof Worker>) { super(...how); held.workers++; }
    override terminate() { if (this.#on) { this.#on = false; held.workers--; } super.terminate(); }
  };
  return () => { globalThis.Worker = Own; };
}

/** Vor dem Aufbau des Spiels aufrufen, `stop` am Ende */
export function watchHolders(): { held: Held; listen(target: object, ...names: string[]): void; stop(): void } {
  const held: Held = { listeners: 0, loops: 0, workers: 0 }, stops = [watchPage(held), watchLoops(held), watchWorkers(held)];
  return { held, listen(target, ...names) { for (const name of names) countOffs(target, name, held); }, stop() { for (const stop of stops) stop(); } };
}

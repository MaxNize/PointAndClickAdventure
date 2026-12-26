// Was das Feld der Splitter gerade zeigt (FA-G-16). Der Bestand im Kern wechselt sofort, das Feld zieht nach: Kommt ein Splitter
// dazu, sinkt er ins Feld, geht einer, steigt er hinaus. Ist die Oberfläche weg, etwa in einer Szene, wartet die Bewegung, bis
// man sie sehen kann. Ohne React und ohne Browser, damit Tests die Uhr stellen können.
export type Stock = { item?: string | undefined; count: number };
export type Move = { way: "in" | "out"; /** Bestand davor */ before: number; /** Für jede Bewegung neu, damit sie von vorn beginnt */ key: number };
export type ShardView = Stock & { move?: Move };

/** Dauer (ms), so lang wie die Bewegungen in shards.css */
export const MOVE_MS = { in: 1900, out: 1500 } as const;
/** Atemzug (ms), nachdem die Oberfläche wieder da ist: Erst muss das Auge sie wiederfinden. */
export const BREATH_MS = 450;
/** Mehr Splitter stehen nicht nebeneinander, darüber sagt es die Zahl. */
export const PLACES = 3;

type Later = (run: () => void, ms: number) => () => void;
const later: Later = (run, ms) => { const id = setTimeout(run, ms); return () => clearTimeout(id); };

export type ShardViews = {
  readonly view: ShardView;
  subscribe(listener: () => void): () => void;
  /** Neuer Bestand im Kern */
  stock(now: Stock): void;
  /** Bestand ohne Bewegung zeigen: nach dem Laden eines Spielstands und in einem neuen Raum */
  settle(now: Stock): void;
  /** Ob man die Oberfläche sieht */
  shown(on: boolean): void;
};

export function createShardViews(first: Stock, visible = true, wait: Later = later): ShardViews {
  let real = first, view: ShardView = first, key = 0, stop = () => {};
  const listeners = new Set<() => void>();
  const set = (next: ShardView) => { view = next; for (const l of [...listeners]) l(); };
  const rest = () => { stop(); stop = () => {}; if (view.move || view.count !== real.count || view.item !== real.item) set(real); };
  const move = () => {
    if (!visible || view.count === real.count) return;
    const way = real.count > view.count ? "in" : "out";
    stop();
    // Der letzte ist im Kern schon weg, das Feld zeigt ihn noch, bis er draußen ist.
    set({ item: real.item ?? view.item, count: real.count, move: { way, before: view.count, key: ++key } });
    stop = wait(rest, MOVE_MS[way]);
  };
  return {
    get view() { return view; },
    subscribe(listener) { listeners.add(listener); return () => void listeners.delete(listener); },
    stock(now) { real = now; move(); },
    settle(now) { real = now; rest(); },
    shown(on) {
      if (on === visible) return;
      visible = on;
      stop();
      // Bricht eine Szene die Bewegung ab, beginnt sie danach von vorn: Niemand hat sie zu Ende gesehen.
      if (!on) { stop = () => {}; if (view.move) set({ item: view.item, count: view.move.before }); return; }
      stop = wait(move, BREATH_MS);
    },
  };
}

export type Place = { at: number; moving: boolean };
/** Die Splitter im Feld, vorn der erste. Ab dem vierten bewegt sich nur noch einer am vordersten Platz, die drei bleiben stehen. */
export function placesOf({ count, move }: ShardView): Place[] {
  const less = Math.min(count, move?.before ?? count), most = Math.max(count, move?.before ?? count);
  const places = Array.from({ length: Math.min(most, PLACES) }, (_, at) => ({ at, moving: at >= less }));
  return move && most > PLACES && less >= PLACES ? [...places, { at: 0, moving: true }] : places;
}

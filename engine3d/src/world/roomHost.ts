// Lebenslauf der Räume im laufenden Spiel: laden, bauen, aufwärmen, bereit, wieder frei. Welcher Raum wann drankommt, rechnet
// residency.ts. Was dabei an der Szene geschieht, steht in `RoomWork` (src/app/roomWork.ts), hier geht es nur um die Reihenfolge.
//
// Alles läuft in kleinen Stücken zwischen den Bildern (`turn`), damit niemand das Laden bemerkt. Wartet jemand vor einer Tür,
// ruhen die anderen Räume. Ein Raum wird immer bereit: Fehlt eine Datei, steht dort der Graukasten, bis sie doch noch kommt.
import { planRooms, type Budget } from "./residency.ts";

export type RoomPhase = "empty" | "loading" | "building" | "warming" | "ready";
export type RoomWork<T> = {
  /** Holt alle Dateien. Wirft nur, wenn `signal` abbricht. */
  load(room: string, signal: AbortSignal): Promise<{ files: T; /** Es fehlt etwas, das es geben müsste. */ missing: boolean }>;
  /** Stellt den Raum hin, unsichtbar. Jeder Schritt nennt, was er getan hat. Ohne `files` nur aus Graukästen. */
  build(room: string, files: T | undefined): Iterator<string, void>;
  /** Übersetzt alles, was der Raum zum Zeichnen braucht */
  warm(room: string, turn: () => Promise<void>): Promise<void>;
  /** Nimmt den Raum weg, auch einen halb gebauten */
  free(room: string): void;
  /** Sind die fehlenden Dateien jetzt da? */
  complete(room: string): Promise<boolean>;
};
export type RoomHostDeps<T> = {
  work: RoomWork<T>;
  /** Raum vom Start, er ist schon bereit */
  first: string;
  /** Fehlt ihm eine Datei? Dann kommt sie nach wie bei jedem anderen Raum. */
  lacking?: boolean;
  /** Alle anderen Räume, der nächste zuerst (residency.ts) */
  rings(from: string): string[][];
  /** Was zu sehen ist oder gleich zu sehen sein wird */
  pinned(): readonly string[];
  budget: Budget;
  /** Belegter Grafikspeicher (MB) */
  megabytes(): number;
  /** Wartet auf das Ende des nächsten Bildes, länger, solange nichts stocken darf */
  turn(): Promise<void>;
  /** So lange (ms) darf ein Bild auf den Aufbau warten */
  slice?(): number;
  delay?(ms: number): Promise<void>;
};
export type RoomHost = {
  phase(room: string): RoomPhase;
  /** Der Raum lässt sich ohne Stocken zeigen. */
  ready(room: string): boolean;
  /** Jemand steht vor seiner Tür: Dieser Raum kommt vor allen anderen. Erfüllt, sobald er bereit ist. */
  want(room: string): Promise<void>;
  /** Man ist angekommen. Ab hier zählt der Abstand neu. */
  settle(active: string): void;
  /** Eine Tür kann sich geöffnet oder geschlossen haben: Die Reihenfolge der Räume, die noch kommen, zählt neu. Was läuft, läuft weiter. */
  reorder(): void;
  /** Weitere Räume warten, bis `work` fertig ist. Nur ein gewünschter wartet nicht. */
  after(work: Promise<unknown>): void;
  /** Erfüllt, wenn gerade nichts mehr zu tun ist */
  readonly done: Promise<void>;
};

/** So oft und in diesem Abstand (ms) sieht ein Raum mit Lücken nach, ob seine Dateien doch noch kommen. */
const MEND = [5_000, 20_000, 60_000];
const sleep = (ms: number) => new Promise<void>((go) => setTimeout(go, ms));

export function createRoomHost<T>({ work, first, lacking = false, rings, pinned, budget, megabytes, turn, slice = () => 4, delay = sleep }: RoomHostDeps<T>): RoomHost {
  type Job = { stop: AbortController; ended: Promise<void> };
  const phases = new Map<string, RoomPhase>([[first, "ready"]]), jobs = new Map<string, Job>(), sizes = new Map<string, number>(), seen = new Map([[first, 1]]), sleepers = new Set<() => void>();
  let wanted: string | undefined, held = 0, visits = 1, settled = first, around = rings(first), looping: Promise<void> | undefined;
  const phase = (room: string) => phases.get(room) ?? "empty", ready = (room: string) => phase(room) === "ready";
  const wake = () => { for (const go of sleepers) go(); sleepers.clear(); };
  const blocked = (room: string | undefined) => (wanted === undefined ? held > 0 : wanted !== room);
  /** Nächste Gelegenheit für `room`, ohne Angabe für alles andere. Wer abgebrochen ist, ruht nicht länger: Der gewünschte Raum wartet auf sein Ende. */
  const gate = async (room?: string, signal?: AbortSignal) => { const rests = () => blocked(room) && !signal?.aborted; do { while (rests()) await new Promise<void>((go) => sleepers.add(go)); await turn(); } while (rests()); };

  const plan = () => planRooms({
    pinned: [...new Set([...pinned(), ...(wanted === undefined ? [] : [wanted])])], rings: around,
    resident: [...phases.keys()].map((id) => ({ id, megabytes: sizes.get(id) ?? 0 })), lastSeen: (id) => seen.get(id) ?? 0, size: (id) => sizes.get(id),
  }, limit());
  /** Gezählt wird, was wirklich belegt ist. Bildkette, Figuren und Türen gehören keinem Raum, also bleibt ihnen der Rest der Grenze. */
  const limit = (): Budget => { const rooms = [...phases.keys()].reduce((sum, id) => sum + (sizes.get(id) ?? 0), 0); return { ...budget, megabytes: budget.megabytes - Math.max(0, megabytes() - rooms) }; };
  const free = (room: string) => { phases.delete(room); work.free(room); };
  /** Gibt her, was zu viel ist. Immer zwischen zwei Bildern und nie mitten in einer Portion eines Raums, der noch kommt. */
  const tidy = async (room?: string, signal?: AbortSignal) => {
    for (const id of plan().drop) {
      const job = jobs.get(id);
      if (job) { job.stop.abort(new Error(`„${id}“ wird nicht mehr gebraucht`)); wake(); await job.ended; continue; }
      await gate(room, signal);
      if (ready(id) && plan().drop.includes(id)) free(id);
    }
  };

  const build = async (room: string, files: T | undefined, next: () => Promise<void>) => {
    const steps = work.build(room, files);
    try {
      for (let over = false; !over;) {
        await next();
        for (const end = performance.now() + slice(); !over && performance.now() < end;) {
          const start = performance.now(), step = steps.next();
          over = step.done === true;
          performance.measure(`raum ${room}: ${step.value ?? "fertig"}`, { start });
        }
      }
    } catch (e) { steps.return?.(); work.free(room); throw e; }
  };
  /** Zweimal mit frischen Dateien, zuletzt nur aus Graukästen. `true`, wenn etwas fehlt */
  const raise = async (room: string, signal: AbortSignal, next: () => Promise<void>): Promise<boolean> => {
    for (let left = 2; ; left--) {
      phases.set(room, "loading");
      const got = left ? await work.load(room, signal) : undefined;
      signal.throwIfAborted();
      phases.set(room, "building");
      try { await build(room, got?.files, next); return got?.missing ?? false; } catch (e) {
        if (signal.aborted || !left) throw e;
        console.error(`stage.build-failed: „${room}“ ${left > 1 ? "wird noch einmal gebaut" : "steht nur aus Graukästen"}: ${String(e)}`);
      }
    }
  };
  const bring = async (room: string, signal: AbortSignal) => {
    const next = async () => { await gate(room, signal); signal.throwIfAborted(); };
    await tidy(room, signal);
    signal.throwIfAborted();
    const before = megabytes(), missing = await raise(room, signal, next);
    phases.set(room, "warming");
    // Lieber stockt der Raum beim ersten Zeigen, als dass der Wechsel dorthin nie beginnt und man im alten Raum festsitzt.
    try { await work.warm(room, next); } catch (e) { if (signal.aborted) { free(room); throw e; } console.error(`warmup.failed: „${room}“ kann beim ersten Betreten stocken: ${String(e)}`); }
    sizes.set(room, Math.max(1, megabytes() - before));
    phases.set(room, "ready");
    if (missing) void mend(room);
  };
  const start = (room: string): Promise<void> => {
    const known = jobs.get(room);
    if (known || ready(room)) return known?.ended ?? Promise.resolve();
    const stop = new AbortController();
    phases.set(room, "loading");
    const over = () => { jobs.delete(room); if (!ready(room)) phases.delete(room); if (wanted === room && (ready(room) || !stop.signal.aborted)) wanted = undefined; wake(); };
    const ended = bring(room, stop.signal).catch((e: unknown) => { if (!stop.signal.aborted) console.error(`stage.failed: „${room}“ lässt sich nicht aufbauen: ${String(e)}`); }).finally(over);
    jobs.set(room, { stop, ended });
    return ended;
  };
  const broken = new Set<string>();
  const loop = async () => {
    for (;;) {
      await Promise.all([...jobs.values()].map((j) => j.ended));
      await tidy();
      const room = plan().load.find((id) => !broken.has(id));
      if (room === undefined) return;
      await start(room);
      if (!phases.has(room)) broken.add(room); // abgebrochen oder gescheitert: erst nach dem nächsten Wechsel wieder
    }
  };
  const go = () => { looping ??= loop().finally(() => { looping = undefined; }); };
  /** Holt nach, was beim Laden fehlte, und baut den Raum neu, sobald ihn niemand sieht. */
  async function mend(room: string) {
    console.warn(`stage.degraded: In „${room}“ fehlen Dateien, dort stehen Graukästen oder das Licht ist nicht gebacken`);
    for (const ms of MEND) {
      await delay(ms);
      if (!ready(room)) return;
      if (!(await work.complete(room))) continue;
      do await gate(); while (pinned().includes(room));
      if (ready(room)) { free(room); go(); }
      return;
    }
  }
  go();
  if (lacking) void mend(first);
  return {
    phase, ready,
    async want(room) {
      if (ready(room)) return;
      wanted = room;
      wake();
      while (!ready(room) && wanted === room) await start(room);
    },
    settle(active) { seen.set(active, ++visits); settled = active; around = rings(active); broken.clear(); go(); },
    reorder() { around = rings(settled); },
    after(other) { const over = () => { held--; wake(); }; held++; other.then(over, over); },
    get done() { return (async () => { while (looping ?? jobs.size) await Promise.all([looping, ...[...jobs.values()].map((j) => j.ended)]); })(); },
  };
}

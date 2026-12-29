// Phasen, Federn, Teile und Signale ohne Browser. Dieselbe Zeit muss mit 30, 60 und unregelmäßigen Bildern dasselbe ergeben.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Group, type Object3D } from "three";
import type { Room } from "@engine/core/schema/index.ts";
import { createDriveTarget } from "./applyDrives.ts";
import { createRoomDrives, type PhaseHit, type RoomDrives } from "./drives.ts";
import { createFlywheel, createSpring } from "./flywheel.ts";
import { flickerAt, sampleKeys } from "./motions.ts";
import { composeRooms } from "./room3d.ts";
import { checkRoom } from "./roomChecks.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p: string) => JSON.parse(fs.readFileSync(`${root}${p}`, "utf8"));
const near = (a: number, b: number, eps = 1e-9, what = "") => assert.ok(Math.abs(a - b) <= eps, `${what} ${a} statt ${b}`);
const TURN = 2 * Math.PI;

/** Bildabstände in Sekunden, die zusammen genau `total` ergeben. */
const steps: Record<string, (total: number) => number[]> = {
  "30 Bilder/s": (total) => Array<number>(Math.round(total * 30)).fill(1 / 30),
  "60 Bilder/s": (total) => Array<number>(Math.round(total * 60)).fill(1 / 60),
  unregelmäßig(total) {
    const out: number[] = [];
    let [sum, x] = [0, 1];
    for (;;) {
      x = (x * 16807) % 2147483647; // fester Zufall, der Test bleibt wiederholbar
      const dt = 0.002 + (x / 2147483647) ** 3 * 0.25;
      if (sum + dt >= total) return [...out, total - sum];
      out.push(dt);
      sum += dt;
    }
  },
};

function build(room: string, fragment: object, onHit?: (h: PhaseHit) => void) {
  const def = read(`content3d/rooms/${room}/room.json`) as Room;
  const { rooms, issues } = composeRooms({ [`world3d/${room}/base.json`]: read(`world3d/${room}/base.json`), [`world3d/${room}/test.json`]: { schemaVersion: 1, ...fragment } });
  const composed = rooms.get(room)!;
  assert.deepEqual([...issues, ...checkRoom(composed, def)].filter((i) => i.level === "error"), []);
  return createRoomDrives(composed.room, def, onHit);
}
const flags = (...names: string[]) => ({ flags: new Set(names), inventory: new Map<string, number>() });

const WERK = {
  phases: { werk: { part: "zahnrad-gross", rpm: 5, upSec: 3.5, downSec: 5 } },
  motions: {
    gross: { type: "spin", node: "pivot:gross", rpm: -5, phase: "werk" },
    klein: { type: "geared", node: "pivot:klein", from: "gross", ratio: -2 },
  },
  parts: {
    "zahnrad-gross": { drives: [{ do: "motion", motion: "gross" }] }, "zahnrad-gross-steht": { drives: [], pair: "zahnrad-gross" },
    "zahnrad-klein": { drives: [{ do: "motion", motion: "klein" }] }, "zahnrad-klein-steht": { drives: [], pair: "zahnrad-klein" },
  },
};

test("FA-E-31: Schwungrad: Drehzahl gleicht sich nach dem Anlauf aus, der Winkel folgt der Fläche darunter", () => {
  const w = createFlywheel(5, 3.5, 5);
  w.set(true, 1);
  near(w.level(1), 0);
  near(w.level(1 + 1.75), 0.5);
  near(w.level(4.5), 1);
  near(w.turns(4.5), (5 / 60) * 1.75);
  near(w.turns(61), (5 / 60) * (60 - 1.75));
});

test("FA-E-31: Schwungrad: der Auslauf endet bei Drehzahl 0 und der Winkel bleibt stehen, auch nach einem Abbruch im Anlauf", () => {
  const w = createFlywheel(5, 3.5, 5);
  w.set(true, 0);
  w.set(false, 10);
  near(w.level(12.5), 0.5);
  assert.equal(w.level(15), 0);
  near(w.turns(15), (5 / 60) * (10 - 1.75 + 2.5));
  assert.equal(w.turns(1000), w.turns(15));
  // Halb angelaufen: Der Auslauf dauert nur halb so lang, und es gibt keinen Sprung.
  w.set(true, 1000);
  w.set(false, 1001.75);
  near(w.level(1001.75), 0.5);
  assert.ok(w.level(1004.2) > 0);
  assert.equal(w.level(1004.25), 0);
});

for (const [rate, frames] of Object.entries(steps)) {
  test(`FA-E-31: Übersetzung −2 bleibt über 10 Minuten exakt, ${rate}`, () => {
    const drives = build("maschinenraum", WERK);
    drives.sync(flags(), { snap: true });
    drives.sync(flags("maschinenraum.laeuft"));
    for (const dt of frames(600)) {
      drives.update(dt);
      const [big, small] = [drives.offsets.get("pivot:gross")!.rz, drives.offsets.get("pivot:klein")!.rz];
      const miss = (small + 2 * big) / TURN;
      near(miss, Math.round(miss), 1e-9, "Zahnversatz in Umdrehungen");
    }
    near(drives.time, 600, 1e-8);
    near(drives.turns("gross"), -(5 / 60) * (600 - 1.75), 1e-8);
    assert.equal(drives.turns("klein"), -2 * drives.turns("gross"));
    // Anhalten: ausrollen, dann Ruhe.
    drives.sync(flags());
    for (const dt of frames(6)) drives.update(dt);
    assert.equal(drives.phase("werk").level, 0);
    near(drives.turns("gross"), -(5 / 60) * (600 - 1.75 + 2.5), 1e-8);
  });
}

/** Unabhängige Gegenrechnung: x'' = −ω²(x − Ziel) − 2ζω·x' in sehr kleinen Schritten (Runge-Kutta). */
function integrate(hz: number, damping: number, seconds: number, target = 1, [x, v]: [number, number] = [0, 0]): [number, number] {
  const w = TURN * hz;
  const f = (x: number, v: number) => [v, -w * w * (x - target) - 2 * damping * w * v] as const;
  const n = 20000;
  const h = seconds / n;
  for (let i = 0; i < n; i++) {
    const a = f(x, v), b = f(x + (h / 2) * a[0], v + (h / 2) * a[1]), c = f(x + (h / 2) * b[0], v + (h / 2) * b[1]), d = f(x + h * c[0], v + h * c[1]);
    x += (h / 6) * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
    v += (h / 6) * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
  }
  return [x, v];
}

test("FA-E-31: Feder: Formel stimmt mit schrittweiser Rechnung überein, schwach, kritisch und stark gedämpft", () => {
  for (const damping of [0.35, 1, 1.6]) for (const t of [0.05, 0.2, 0.7]) {
    const s = createSpring(3, damping);
    s.set(1, 0);
    const half = integrate(3, damping, t);
    near(s.value(t), half[0], 1e-6, `Dämpfung ${damping}, t ${t}:`);
    // Zweimal umkehren mit Schwung: Die Feder nimmt ihre Geschwindigkeit jedes Mal mit.
    const back = integrate(3, damping, 0.1, 0, half);
    s.set(0, t);
    near(s.value(t + 0.1), back[0], 1e-6, `Dämpfung ${damping}, umgekehrt bei ${t}:`);
    s.set(1, t + 0.1);
    near(s.value(t + 0.2), integrate(3, damping, 0.1, 1, back)[0], 1e-6, `Dämpfung ${damping}, zweimal umgekehrt:`);
  }
});

test("FA-E-31: Feder: Umkehren mitten im Lauf und Verzögerung hängen nicht von der Bildrate ab", () => {
  const results = Object.values(steps).map((frames) => {
    const s = createSpring(3, 0.35, 0.11);
    let t = 0;
    const run = (seconds: number) => { for (const dt of frames(seconds)) s.value((t += dt)); };
    s.set(1, t);
    run(0.4);
    s.set(0, t);
    run(0.5);
    return s.value(t);
  });
  for (const r of results) near(r, results[0]!, 1e-9);
  const late = createSpring(3, 0.35, 0.11);
  late.set(1, 0);
  assert.equal(late.value(0.1), 0);
  assert.ok(late.value(0.13) > 0);
  // Vor Ablauf der Verzögerung zurückgenommen: Es passiert nichts.
  const taken = createSpring(3, 0.35, 0.11);
  taken.set(1, 0);
  taken.set(0, 0.05);
  assert.equal(taken.value(5), 0);
});

test("FA-E-31: Feder: die Klappe federt nach und kommt zur Ruhe, kritisch gedämpft nicht", () => {
  const peak = (damping: number) => {
    const s = createSpring(3, damping);
    s.set(1, 0);
    return Math.max(...Array.from({ length: 300 }, (_, i) => s.value(i / 100)));
  };
  assert.ok(peak(0.35) > 1.2);
  assert.ok(peak(1) <= 1);
  const s = createSpring(3, 0.35);
  s.set(1, 0);
  near(s.value(10), 1, 1e-9);
});

const LEVER = {
  motions: { "hebel-a": { type: "pose", node: "pivot:hebel-a", a: { rx: -28 }, b: { rx: 28 }, hz: 7, damping: 0.6 } },
  parts: { "hebel-a-oben": { drives: [{ do: "pose", motion: "hebel-a" }] }, "hebel-a-unten": { drives: [], pair: "hebel-a-oben" } },
};
const deg = (rad: number) => (rad * 180) / Math.PI;

test("FA-E-31: Paare schalten: ein Hebel, zwei Teile, hin und zurück", () => {
  const drives = build("maschinenraum", LEVER);
  const angle = () => deg(drives.offsets.get("pivot:hebel-a")!.rx);
  drives.sync(flags(), { snap: true });
  near(angle(), -28);
  drives.sync(flags("maschinenraum.hebel-a"));
  near(angle(), -28, 1e-9, "kein Sprung beim Umlegen:");
  drives.update(0.05);
  assert.ok(angle() > -28 && angle() < 28);
  drives.update(2);
  near(angle(), 28, 1e-6);
  drives.sync(flags());
  drives.update(2);
  near(angle(), -28, 1e-6);
});

test("FA-E-31: Nach dem Betreten steht alles sofort richtig (snap)", () => {
  const drives = build("maschinenraum", { ...WERK, motions: { ...WERK.motions, ...LEVER.motions }, parts: { ...WERK.parts, ...LEVER.parts } });
  drives.sync(flags("maschinenraum.laeuft", "maschinenraum.hebel-a"), { snap: true });
  assert.equal(drives.phase("werk").level, 1);
  near(deg(drives.offsets.get("pivot:hebel-a")!.rx), 28);
});

const PRESSE = {
  phases: { presse: { part: "presse-laeuft", rpm: 37.5, upSec: 1, downSec: 1 } },
  motions: {
    schief: { type: "pose", node: "pivot:stempel", a: { rz: 6 }, b: {}, hz: 2, damping: 1 },
    hub: { type: "cycle", node: "pivot:stempel", phase: "presse", channel: "y", keys: [[0, 0], [0.28, -0.36, "in"], [0.375, -0.36], [0.8125, 0, "out"]] },
  },
  parts: { "presse-laeuft": { drives: [{ do: "pose", motion: "schief" }, { do: "motion", motion: "hub" }] }, funken: { drives: [{ do: "emit", emitter: "funken" }] } },
  emitters: { funken: { effect: "sparks", node: "emit:funken", rate: 0, phase: "presse", burst: { at: 0.28, count: 30 } } },
  sounds: { funken: { sound: "schlag", gain: 1, phase: "presse", at: [0.28] } },
};

for (const [rate, frames] of Object.entries(steps)) {
  test(`FA-E-31: phaseHit kommt genau einmal je Schlag, der Stempel sitzt dabei unten, ${rate}`, () => {
    const hits: PhaseHit[] = [];
    const drives = build("werkstatt", PRESSE, (h) => { hits.push(h); if (h.key.startsWith("sounds")) assert.ok(drives.offsets.get("pivot:stempel")!.y < -0.2); });
    drives.sync(flags(), { snap: true });
    for (const dt of frames(5)) drives.update(dt);
    assert.equal(hits.length, 0, "ohne Reparatur kein Schlag");
    drives.sync(flags("werkstatt.presse-repariert"));
    for (const dt of frames(600)) drives.update(dt);
    const expected = Math.floor((600 - 0.5) / 1.6 - 0.28) + 1;
    assert.equal(hits.filter((h) => h.key === "emitters.funken" && h.phase === "presse").length, expected);
    assert.equal(hits.filter((h) => h.key === "sounds.funken").length, expected);
  });
}

test("FA-E-31: Mehrere Bewegungen am selben Knoten addieren sich", () => {
  const drives = build("werkstatt", PRESSE);
  drives.sync(flags(), { snap: true });
  near(deg(drives.offsets.get("pivot:stempel")!.rz), 6);
  drives.sync(flags("werkstatt.presse-repariert"), { snap: true });
  drives.update(0.28 * 1.6);
  near(drives.offsets.get("pivot:stempel")!.y, -0.36, 1e-9);
  near(drives.offsets.get("pivot:stempel")!.rz, 0, 1e-9);
});

test("FA-E-31: Kurven folgen den Keyframes der Engine: Ease gilt für den Weg zum Punkt hin, danach bleibt der letzte Wert", () => {
  const keys = [[0, 0], [0.5, 1, "in"], [0.6, 1], [0.9, 0, "out"]] as Parameters<typeof sampleKeys>[0];
  near(sampleKeys(keys, 0.25), 0.25);
  near(sampleKeys(keys, 0.55), 1);
  near(sampleKeys(keys, 0.75), 0.25);
  near(sampleKeys(keys, 0.95), 0);
});

test("FA-E-31: Eine Lampe geht mit dem Leuchten ihres Teils an und flackert mit ihm, ohne Leuchten in 0,3 s", () => {
  const drives = build("maschinenraum", {
    parts: { "lampe-und": { drives: [{ do: "glow", node: "part:wendel", on: 4, off: 0, ms: 200, offMs: 400, flicker: { hz: 2, depth: 0.5 } }, { do: "light", light: "lampe-und" }] } },
    signals: { gelaufen: { when: { flag: "maschinenraum.gelaufen" }, drives: [{ do: "light", light: "blank" }] } },
  });
  drives.sync(flags(), { snap: true });
  assert.deepEqual(["lampe-und", "blank", "sonne"].map((n) => drives.lightLevel(n)), [0, 0, 1], "was kein Drive nennt, steht auf 1");
  drives.sync(flags("maschinenraum.hebel-a", "maschinenraum.hebel-b", "maschinenraum.gelaufen"));
  drives.update(0.1);
  near(drives.lightLevel("lampe-und"), drives.glow.get("part:wendel")! / 4);
  assert.ok(drives.lightLevel("blank") > 0.2 && drives.lightLevel("blank") < 0.3, "nach einem Drittel der Blende");
  const seen = Array.from({ length: 20 }, () => { drives.update(0.1); near(drives.lightLevel("lampe-und"), drives.glow.get("part:wendel")! / 4); return drives.lightLevel("lampe-und"); });
  assert.ok(Math.max(...seen) - Math.min(...seen) > 0.2, "flackert"); assert.equal(drives.lightLevel("blank"), 1);
});

test("FA-E-31: Eine Lampe mit eigener Rampe folgt nicht dem Leuchten ihres Teils", () => {
  const drives = build("maschinenraum", { signals: { gelaufen: { when: { flag: "maschinenraum.gelaufen" }, drives: [{ do: "light", light: "saal", ms: 1000, offMs: 500 }, { do: "light", light: "blank" }] } } });
  drives.sync(flags(), { snap: true });
  drives.sync(flags("maschinenraum.gelaufen"));
  drives.update(0.4);
  assert.equal(drives.lightLevel("blank"), 1);
  assert.ok(drives.lightLevel("saal") > 0.2 && drives.lightLevel("saal") < 0.6, `nach 0,4 von 1 s: ${drives.lightLevel("saal")}`);
  drives.update(0.6); near(drives.lightLevel("saal"), 1);
  drives.sync(flags()); drives.update(0.5); near(drives.lightLevel("saal"), 0);
});

test("FA-E-33: `fading` steht an, solange eine Lampe oder ein Leuchten auf- oder abblendet, bei Flackern, Puls und anderen Rampen nicht", () => {
  const drives = build("maschinenraum", {
    signals: {
      glut: { when: { flag: "maschinenraum.hebel-a" }, drives: [{ do: "glow", node: "part:wendel", on: 4, off: 1, ms: 350, offMs: 750, flicker: { hz: 2, depth: 0.5 }, pulse: { hz: 1, depth: 0.5 } }] },
      lampe: { when: { flag: "maschinenraum.gelaufen" }, drives: [{ do: "light", light: "saal", ms: 950 }] },
      weg: { when: { flag: "maschinenraum.hebel-b" }, drives: [{ do: "show", node: "part:wendel", fadeMs: 1000 }] },
    },
  });
  const over = (n: number) => Array.from({ length: n }, () => { drives.update(0.1); return Number(drives.fading); }).join("");
  drives.sync(flags(), { snap: true }); assert.equal(over(5), "00000", "nichts schaltet");
  drives.sync(flags("maschinenraum.hebel-a")); assert.equal(over(10), "1110000000", "Leuchten geht an, danach flackert und pulst es nur");
  drives.sync(flags("maschinenraum.gelaufen")); assert.equal(over(12), "111111111000", "Leuchten geht aus, Lampe geht an");
  drives.sync(flags("maschinenraum.gelaufen", "maschinenraum.hebel-b")); assert.equal(over(5), "00000", "ein Teil blendet ein, kein Licht");
  drives.sync(flags(), { arrive: true }); assert.equal(over(3), "000", "ans Ziel gestellt");
});

test("FA-E-31: Zeigen, Leuchten, Signale und Kanäle folgen dem Spielstand", () => {
  const drives = build("maschinenraum", {
    parts: {
      "lampe-und": { drives: [{ do: "glow", node: "part:wendel", on: 4, off: 0.5, ms: 200, offMs: 400 }, { do: "light", light: "lampe-und" }] },
      "siegel-im-schacht": { drives: [{ do: "show", node: "part:siegel", fadeMs: 100 }] },
    },
    signals: { gelaufen: { when: { flag: "maschinenraum.gelaufen" }, drives: [{ do: "sound", sound: "klappe" }] } },
  });
  drives.sync(flags(), { snap: true });
  assert.equal(drives.glow.get("part:wendel"), 0.5);
  assert.equal(drives.shown.get("part:siegel"), 0);
  assert.equal(drives.isOn("lights", "lampe-und"), false);
  assert.equal(drives.isOn("lights", "sonne"), true, "was kein Drive nennt, ist immer an");
  drives.sync(flags("maschinenraum.hebel-a", "maschinenraum.hebel-b", "maschinenraum.gelaufen"));
  assert.equal(drives.isOn("lights", "lampe-und"), true);
  assert.equal(drives.isOn("sounds", "klappe"), true);
  drives.update(0.1);
  near(drives.glow.get("part:wendel")!, 2.25);
  assert.equal(drives.shown.get("part:siegel"), 1);
  drives.sync(flags());
  drives.update(0.15);
  assert.ok(drives.glow.get("part:wendel")! > 0.5, "verlischt langsamer, als es angeht: halb hell braucht es 0,2 s");
  drives.update(0.05);
  near(drives.glow.get("part:wendel")!, 0.5);
});

test("FA-E-31: Phase ohne Teil: von einem Signal getrieben läuft sie nur mit ihm, sonst immer", () => {
  const phases = { flug: { rpm: 60, upSec: 0, downSec: 0 } };
  const motions = { kreis: { type: "spin", node: "pivot:vogel", rpm: 60, phase: "flug" } };
  const free = build("werkstatt", { phases, motions });
  free.sync(flags(), { snap: true });
  free.update(1);
  near(free.turns("kreis"), 1);
  const bound = build("werkstatt", { phases, motions, signals: { vogelflug: { when: { flag: "werkstatt.vogel-fliegt" }, drives: [{ do: "motion", motion: "kreis" }] } } });
  bound.sync(flags(), { snap: true });
  bound.update(1);
  assert.equal(bound.turns("kreis"), 0);
  bound.sync(flags("werkstatt.vogel-fliegt"));
  bound.update(1);
  near(bound.turns("kreis"), 1);
});

test("FA-E-31: Flackern bleibt zwischen 1 − depth und 1", () => {
  const values = Array.from({ length: 2000 }, (_, i) => flickerAt({ hz: 7, depth: 0.4 }, i / 60));
  assert.ok(Math.min(...values) >= 0.6 && Math.max(...values) <= 1);
  assert.ok(Math.max(...values) - Math.min(...values) > 0.25);
});

test("FA-E-31: Phasen, Federn und Antriebe laden weder three noch React", () => {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const [, spec] of fs.readFileSync(`${root}src/world/${file}`, "utf8").matchAll(/from "([^"]+)"/g)) {
      assert.ok(!/^(three|react)/.test(spec!), `${file} importiert ${spec}`);
      if (spec!.startsWith("./")) visit(spec!.slice(2));
    }
  };
  visit("drives.ts");
  assert.ok(seen.has("flywheel.ts"));
});

test("FA-E-45: `covers`: Hinter der ersten Kulisse, die voll steht, ist keine sichtbar, und nie fehlt eine", () => {
  const names = ["part:a", "part:b", "part:c", "part:d"], nodes = new Map<string, Object3D>(names.map((n) => [n, new Group()])), shown = new Map<string, number>();
  const move = createDriveTarget({ offsets: new Map(), glow: new Map(), shown } as unknown as RoomDrives, (n) => nodes.get(n), { kulisse: names });
  const seen = (...levels: (number | undefined)[]) => {
    shown.clear();
    levels.forEach((l, i) => { if (l !== undefined) shown.set(names[i]!, l); });
    move();
    return names.filter((n) => nodes.get(n)?.visible).map((n) => n.at(-1)).join("");
  };
  assert.equal(seen(1, 1, 1, 1), "a", "alle voll");
  assert.equal(seen(0.5, 1, 1, 1), "ab", "geht die vordere, steht die nächste schon da");
  assert.equal(seen(0.5, 0.2, 1, 1), "abc", "zwei gehen zugleich");
  assert.equal(seen(0, 0, 1, 1), "c");
  assert.equal(seen(0, 0, 0, 1), "d");
  assert.equal(seen(0, 0.3, 0.9, 1), "bcd", "auf dem Rückweg ebenso");
  assert.equal(seen(1, 1, 0.9, 1), "a");
  assert.equal(seen(0, 0, 0, undefined), "d", "was kein Antrieb nennt, steht immer");
  assert.equal(seen(1, undefined, undefined, undefined), "a", "und verschwindet hinter einer vollen");
  assert.equal(seen(0, undefined, undefined, undefined), "b", "und kommt wieder");
  nodes.delete("part:a");
  assert.equal(seen(1, 1, 1, 1), "b", "was es im Raum nicht gibt, verdeckt nichts");
});

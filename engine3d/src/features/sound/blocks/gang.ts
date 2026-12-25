// Klänge des Korridors: der lange Gang, die Akademie hinter den Türen, der Mopp des Hausmeisters und die Nacht vor den Fenstern.
// Die Züge des Mopps dauern so lange wie im Clip `wischen-ruhig` (assets-src/domus-lignum-hausmeister/wischen.ts).
import { bandNoise, between, clamp01, filter, mix, modes, puff, shape, thud, type Rng, type Take } from "../dsp.ts";
import { click, creak, hit, type Brush } from "./hits.ts";
import { wide } from "./journey.ts";
import { bed, drop, loop } from "./loops.ts";
import type { BlockSet } from "./types.ts";

/** Dauer der drei Züge in Sekunden: hin, weit zurück, in die Ruhe */
export const STROKES = { "mopp-zug-kurz": 0.9, "mopp-zug-lang": 1.2, "mopp-kehrt": 1 } as const;

/** Nasse Fransen auf Stein. Am schnellsten in der Mitte des Zugs, am Ende klatscht der Rest um. */
function stroke(b: Brush, seconds: number, force: number): void {
  const { r, rng, add, pick } = b, n = Math.round(seconds * r), pace = (s: number) => Math.sin(Math.PI * clamp01(s / seconds)) ** 1.3;
  add(filter(shape(bandNoise(n, r, rng, [420, 1900]), r, pace), r, "low", 2400), 0, 0.3 * force);
  add(shape(bandNoise(n, r, rng, [130, 460]), r, pace), 0, 0.9 * force);
  // Jede Franse schleift und hakt für sich, sonst klänge es nach Rauschen statt nach Stoff.
  for (let i = 0; i < 70 * seconds; i++) { const s = seconds * rng(); add(puff(r, rng, 0.05, [380, pick(1100, 3000)], 0.004, pick(0.005, 0.012)), s, pick(0.15, 0.6) * pace(s) * force); }
  for (let i = 0; i < 18; i++) add(drop(r, pick(340, 1300), pick(0.004, 0.013)), seconds * pick(0.1, 0.95), pick(0.03, 0.15) * force);
  for (let i = 0; i < 4; i++) add(puff(r, rng, 0.07, [320, 2300], 0.004, 0.014), seconds * pick(0.86, 0.98), 0.24 * force);
}

/** Jemand spricht zwei Türen weiter: Silben und Tonfall, kein Wort */
function murmur({ rate, rng }: Take, seconds: number, pitch: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * rate)), beats = Math.ceil(seconds * 4.4) + 1, syllables = Array.from({ length: beats }, () => (rng() < 0.24 ? 0 : between(rng, 0.4, 1)));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const s = i / rate, k = s * 4.4, open = syllables[Math.floor(k)]! * Math.sin(Math.PI * (k % 1)) ** 0.7;
    phase += (pitch * (1.1 - (0.22 * s) / seconds + 0.05 * Math.sin(s * 5.3))) / rate;
    const p = 2 * Math.PI * phase;
    out[i] = Math.min(1, s / 0.1, (seconds - s) / 0.2) * open * (Math.sin(p) + 0.7 * Math.sin(2 * p) + 0.5 * Math.sin(3 * p) + 0.22 * Math.sin(4 * p));
  }
  return out;
}
const walker = (t: Take, out: Float32Array, from: number, count: number, gain: number) => {
  for (let i = 0; i < count; i++) mix(out, t.rate, thud(t.rate, 150, between(t.rng, 74, 90), 0.03), from + i * between(t.rng, 0.5, 0.54), gain * Math.sin((Math.PI * (i + 1)) / (count + 1)), true);
};
/** Steinerne Gänge dazwischen: viele späte Rückwürfe verwischen alles zu einem Raum. */
function smear(t: Take, x: Float32Array): Float32Array {
  const dry = x.slice();
  for (let i = 0; i < 14; i++) mix(x, t.rate, dry, 0.04 + (i / 14) ** 1.4 * 1.3 + between(t.rng, 0, 0.03), 0.75 * Math.exp(-i / 5) * (t.rng() < 0.5 ? -1 : 1), true);
  return filter(x, t.rate, "low", 620, 0.707, true);
}
const pane = (rate: number, rng: Rng) => modes(rate, [[between(rng, 820, 1100), 0.5, 0.012], [between(rng, 2100, 2700), 0.25, 0.007]]);

export const CORRIDOR: BlockSet = {
  "raumton-gang": wide("Langer steinerner Gang: tiefe Luft, die von Ende zu Ende steht", 17, 0.012, (t, out, right) => {
    bed(t, out, [42, 170], 1, 1, 0.35, right * 0.2); bed(t, out, [150, 420], 0.18, 2, 0.6, 0.3 - right * 0.2); bed(t, out, [900, 2400], 0.03, 3, 0.7, right * 0.4);
  }),
  "akademie-fern": wide("Die Akademie bei der Arbeit, weit hinter Türen: Schritte, ein Stuhl, Stimmen ohne Worte", 31, 0.01, (t, out, right) => {
    const near = right ? 0.55 : 1, far = 1.55 - near;
    walker(t, out, 1.5, 11, 0.9 * near); walker(t, out, 13.4, 8, 0.7 * far); walker(t, out, 22.6, 12, 0.6 * near);
    for (const [at, seconds, pitch, gain] of [[4.2, 2.6, 118, 0.3], [7.3, 1.5, 176, 0.24], [9.2, 2.1, 121, 0.26], [18.1, 1.9, 164, 0.22], [20.4, 2.8, 109, 0.28], [27.5, 1.7, 182, 0.2]] as const) mix(out, t.rate, murmur(t, seconds, pitch), at, gain * (pitch > 150 ? far : near), true);
    for (const [at, gain] of [[11.6, 1.1], [25.9, 0.8]] as const) { mix(out, t.rate, thud(t.rate, 120, 52, 0.09), at, gain * near, true); mix(out, t.rate, thud(t.rate, 210, 120, 0.03), at + 0.06, 0.4 * gain * near, true); }
    smear(t, out);
    bed(t, out, [60, 240], 0.05, 1, 0.4, right * 0.3);
  }, 12000),
  "nacht-am-fenster": wide("Nacht hinter Glas: Wind streicht am Haus entlang, eine Scheibe zittert, ganz ferne Grillen", 27, 0.012, (t, out, right) => {
    bed(t, out, [50, 230], 1, 2, 0.6, right * 0.14); bed(t, out, [230, 560], 0.26, 3, 0.85, 0.2 + right * 0.12); bed(t, out, [620, 760], 0.06, 5, 0.95, 0.5 - right * 0.1);
    for (const at of [6.3, 6.42, 6.5, 19.8, 19.95]) mix(out, t.rate, pane(t.rate, t.rng), at, between(t.rng, 0.1, 0.2), true);
    // Links zwei, rechts eine Grille, jede mit eigenem Abstand
    for (const [i, at] of [0.9, 2.6, 6.7, 8, 12.4, 13.2, 17.1, 21.9, 23.3].entries()) for (let k = 0; k < 3 + (i % 3); k++) mix(out, t.rate, modes(t.rate, [[3500 + (i % 3) * 170, 1, 0.012]]), at + k * 0.052, right === i % 2 ? 0.02 : 0.008, true);
  }),

  "mopp-zug-kurz": hit("Nasser Mopp auf Stein: kurzer Zug zur Seite", STROKES["mopp-zug-kurz"] + 0.2, 0.15, (b) => stroke(b, STROKES["mopp-zug-kurz"], 0.9), 4),
  "mopp-zug-lang": hit("Nasser Mopp auf Stein: weiter Zug zurück", STROKES["mopp-zug-lang"] + 0.2, 0.18, (b) => stroke(b, STROKES["mopp-zug-lang"], 1), 4),
  "mopp-kehrt": hit("Der Mopp kommt zur Ruhe, der Stiel steht auf", STROKES["mopp-kehrt"] + 0.3, 0.12, (b) => {
    stroke(b, STROKES["mopp-kehrt"], 0.7);
    b.add(modes(b.r, [[b.pick(300, 330), 0.5, 0.03], [b.pick(690, 760), 0.25, 0.015]]), 1, 0.5); b.add(thud(b.r, 160, 95, 0.025), 1, 0.45);
  }, 3),
  "tropfen-eimer": hit("Ein Tropfen fällt in den Eimer", 0.4, 0.1, (b) => {
    b.add(drop(b.r, b.pick(520, 700), 0.022), 0, 0.8); b.add(drop(b.r, b.pick(900, 1200), 0.012), b.pick(0.05, 0.09), 0.35); b.add(modes(b.r, [[b.pick(240, 260), 0.4, 0.05]]), 0.002, 0.25);
  }, 4),
  "buch-wechselt": hit("Schweres Buch geht von Hand zu Hand: Leder, dann blättern Seiten", 1.6, 0.14, (b) => {
    b.add(puff(b.r, b.rng, 0.4, [250, 1500], 0.09, 0.07), 0, 0.5); b.add(thud(b.r, 150, 84, 0.04), 0.3, 0.7); creak(b, 0.34, 0.62, 520, 0.12, () => 0.02);
    for (let i = 0; i < 6; i++) b.add(puff(b.r, b.rng, 0.16, [1300, b.pick(4500, 8000)], 0.02, 0.022), 0.62 + i * b.pick(0.07, 0.1), b.pick(0.12, 0.26));
    b.add(thud(b.r, 190, 110, 0.025), 1.32, 0.35);
  }),

  "lampe-brennt": loop("Öllampe: Die Flamme steht ruhig im Glas", 9, 0.006, (t, out) => {
    bed(t, out, [110, 480], 1, 7, 0.35); bed(t, out, [1500, 3600], 0.07, 4, 0.6);
    for (const at of [2.2, 5.9, 6.05]) mix(out, t.rate, puff(t.rate, t.rng, 0.02, [1400, 5200], 0.0004, 0.0025), at, 0.45, true);
  }),
  "lampe-geht-aus": hit("Öllampe: Rädchen dreht den Docht herunter, die Flamme zieht sich zurück", 2.1, 0.07, (b) => {
    for (let i = 0; i < 5; i++) click(b, 0.02 + i * 0.09, 0.5, b.pick(1900, 2200), 0.005);
    b.add(shape(bandNoise(Math.round(1.7 * b.r), b.r, b.rng, [260, 1700]), b.r, (s) => Math.min(1, s / 0.15) * clamp01((1.7 - s) / 1.4) ** 2 * (0.8 + 0.2 * Math.sin(s * 55))), 0.3, 0.5);
  }),
  "balken-setzt-sich": hit("Altes Haus bei Nacht: Ein Balken setzt sich", 1.1, 0.07, (b) => {
    creak(b, 0, b.pick(0.35, 0.6), b.pick(165, 215), 0.5, (x) => 0.03 + 0.05 * x); b.add(thud(b.r, 130, b.pick(62, 78), 0.05), b.pick(0.6, 0.75), 0.7);
  }, 3),
};

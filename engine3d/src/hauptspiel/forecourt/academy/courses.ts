// Musterkarte der Akademie, sieben Lagen zu 12,8 m, kachelbar, 2,5 cm je Punkt: Quader, Ziegel,
// Schiefer, Kupferblech, Fels, dazu Holz und Gusseisen für Zaun und Laternen, die zehnmal feiner aufliegen (craft.ts).
// Rot und Grün Neigung quer und nach oben, Blau Ton (0,5 ist unverändert), Alpha wie frei der Punkt liegt (0 tief in der Fuge).
// Die Karte wird mit der Entfernung von selbst glatt, deshalb flimmert nichts.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from "three/webgpu";
import { addNoise, dice, field, type Field } from "../soil/fields.ts";
import { LAYER } from "./skin.ts";

export const TILE = 12.8;
const SIZE = 512, CELL = TILE / SIZE;
type Sheet = { /** Höhe (m) */ high: Field; tone: Field; /** 0 Fuge, 1 frei */ open: Float32Array };
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const blank = (): Sheet => ({ high: field(SIZE, SIZE, CELL, true), tone: field(SIZE, SIZE, CELL, true), open: new Float32Array(SIZE * SIZE).fill(1) });

/** Teilt die Kachel in ungleiche Stücke zwischen `least` und `most` Metern. Die Summe geht genau auf. */
export function cuts(least: number, most: number, roll: () => number): number[] {
  const out: number[] = [];
  let sum = 0;
  while (sum < TILE) { const w = least + (most - least) * roll(); out.push(w); sum += w; }
  let at = 0;
  return out.map((w) => { const from = at; at += (w / sum) * TILE; return from; });
}
type Bond = { rows: readonly number[]; /** Breite der Steine */ wide: readonly [number, number]; joint: number; /** Streuung von Ton, Vorsprung (m) und Neigung */ tone: number; proud: number; lean: number; /** Schiefer: jede Reihe liegt auf der darunter */ lap?: number };
/** Mauert eine Lage: Reihe für Reihe ungleiche Steine, jeder mit eigenem Ton, etwas vor oder zurück und leicht gekippt */
function lay({ rows, wide, joint, tone, proud, lean, lap = 0 }: Bond, roll: () => number): Sheet {
  const sheet = blank();
  rows.forEach((from, r) => {
    const to = rows[r + 1] ?? TILE, shift = roll() * TILE, starts = cuts(wide[0], wide[1], roll), stones = starts.map(() => ({ tone: tone * (roll() * 2 - 1), out: proud * roll(), a: lean * (roll() - 0.5), b: lean * (roll() - 0.5) }));
    const spots = Array.from({ length: SIZE }, (_, i) => { const x = ((i + 0.5) * CELL + shift) % TILE, s = starts.findLastIndex((v) => v <= x), left = x - starts[s]!, right = (starts[s + 1] ?? TILE) - x; return { s, off: (left - right) / 2, near: Math.min(left, right) }; });
    for (let j = Math.ceil(from / CELL - 0.5); (j + 0.5) * CELL < to && j < SIZE; j++) {
      const y = (j + 0.5) * CELL, low = y - from, high = to - y;
      spots.forEach(({ s, off, near }, i) => {
        const stone = stones[s]!, edge = clamp(Math.min(near, lap ? Infinity : Math.min(low, high)) / joint), round = edge * (2 - edge), at = j * SIZE + i;
        sheet.high.v[at] = round * joint * 0.6 + stone.out + stone.a * off + stone.b * (low - high) / 2 + lap * (high / (to - from));
        sheet.tone.v[at] = stone.tone;
        sheet.open[at] = lap ? clamp(high / 0.16 + 0.1) * (0.6 + 0.4 * edge) : 0.25 + 0.75 * round;
      });
    }
  });
  return sheet;
}
const rough = (sheet: Sheet, hills: readonly (readonly [number, number])[], tone: number) => { for (const [n, amount] of hills) { addNoise(sheet.high, n, n, amount, n + 3); addNoise(sheet.tone, n, n, tone, n + 9); } return sheet; };

const quader = () => rough(lay({ rows: cuts(0.42, 0.86, dice(21)), wide: [0.75, 2.1], joint: 0.09, tone: 0.3, proud: 0.05, lean: 0.09 }, dice(22)), [[23, 0.012], [71, 0.008]], 0.09);
/** Ziegel, dazwischen alle paar Meter ein Band aus hellerem Stein */
function ziegel(): Sheet {
  const sheet = rough(lay({ rows: cuts(0.27, 0.31, dice(31)), wide: [0.5, 0.66], joint: 0.05, tone: 0.34, proud: 0.025, lean: 0.05 }, dice(32)), [[17, 0.012], [61, 0.006]], 0.12);
  for (let j = 0; j < SIZE; j++) if ((j * CELL + 1.7) % (TILE / 3) < 0.4) for (let i = 0; i < SIZE; i++) sheet.tone.v[j * SIZE + i]! += 0.35;
  return sheet;
}
const schiefer = () => rough(lay({ rows: Array.from({ length: 24 }, (_, i) => (i * TILE) / 24), wide: [0.36, 0.7], joint: 0.05, tone: 0.32, proud: 0.03, lean: 0.12, lap: 0.13 }, dice(41)), [[13, 0.02], [47, 0.007]], 0.08);
/** Kupfer in Bahnen: stehende Falze, darin versetzte Quernähte. Der Ton läuft in Schlieren herab. */
function kupfer(): Sheet {
  const sheet = blank(), roll = dice(51), lanes = Array.from({ length: 10 }, () => ({ shift: roll() * TILE, tone: 0.14 * (roll() - 0.5), tones: [0, 1, 2, 3].map(() => 0.24 * (roll() - 0.5)) }));
  for (let i = 0; i < SIZE; i++) {
    const x = (i + 0.5) * CELL, lane = Math.floor(x / (TILE / 10)), inside = (x % (TILE / 10)) - TILE / 20, fold = Math.max(0, 1 - (TILE / 20 - Math.abs(inside)) / 0.09), { shift, tone, tones } = lanes[lane]!;
    for (let j = 0; j < SIZE; j++) {
      const y = ((j + 0.5) * CELL + shift) % TILE, part = Math.floor(y / (TILE / 4)), seam = Math.max(0, 1 - Math.min(y % (TILE / 4), TILE / 4 - (y % (TILE / 4))) / 0.07), at = j * SIZE + i;
      sheet.high.v[at] = 0.07 * fold + 0.025 * seam - 0.03 * (inside / 0.64) ** 2;
      sheet.tone.v[at] = tone + tones[part]! - 0.25 * seam;
      sheet.open[at] = 1 - 0.55 * seam;
    }
  }
  addNoise(sheet.tone, 37, 3, 0.2, 5); addNoise(sheet.tone, 90, 7, 0.12, 6); addNoise(sheet.high, 9, 9, 0.03, 7);
  return sheet;
}
/** Zerlegt die Kachel in ungleiche Bruchstücke, `nx` × `ny`: jedes gekippt und mit eigenem Ton, dazwischen Klüfte. `bend` (m) verbiegt die Kanten. */
function shatter({ high, tone, open }: Sheet, nx: number, ny: number, { deep, lean, shade, crack, dark }: { deep: number; lean: number; shade: number; /** Breite der Kluft, Anteil am Stück */ crack: number; dark: number }, bend: Field, seed: number): void {
  const roll = dice(seed), w = TILE / nx, h = TILE / ny, bits = Array.from({ length: nx * ny }, () => ({ x: 0.1 + 0.8 * roll(), y: 0.1 + 0.8 * roll(), a: lean * (roll() * 2 - 1), b: lean * (roll() * 1.4 - 1), out: deep * roll(), tone: shade * (roll() * 2 - 1) }));
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const at = j * SIZE + i, x = (i + 0.5) * CELL + bend.v[at]!, y = (j + 0.5) * CELL + 0.6 * bend.v[at]!, cx = Math.floor(x / w), cy = Math.floor(y / h);
    let best = Infinity, second = Infinity, bit = bits[0]!, ox = 0, oy = 0;
    for (let n = -1; n <= 1; n++) for (let m = -1; m <= 1; m++) {
      const b = bits[((cy + n + ny) % ny) * nx + ((cx + m + nx) % nx)]!, dx = x - (cx + m + b.x) * w, dy = y - (cy + n + b.y) * h, d = Math.sqrt((dx / w) ** 2 + (dy / h) ** 2);
      if (d < best) { second = best; best = d; bit = b; ox = dx; oy = dy; } else if (d < second) second = d;
    }
    const gap = clamp((second - best) / crack);
    high.v[at]! += bit.out + bit.a * ox + bit.b * oy - deep * 0.8 * (1 - gap) ** 2; tone.v[at]! += bit.tone; open[at]! *= 1 - dark * (1 - gap);
  }
}
/** Fels: breite Bänke, darin kleinere Bruchstücke */
function fels(): Sheet {
  const sheet = blank(), bend = field(SIZE, SIZE, CELL, true);
  addNoise(bend, 11, 11, 0.3, 61); addNoise(bend, 37, 37, 0.1, 62);
  shatter(sheet, 5, 6, { deep: 0.2, lean: 0.55, shade: 0.16, crack: 0.05, dark: 0.35 }, bend, 63);
  shatter(sheet, 19, 19, { deep: 0.04, lean: 0.3, shade: 0.13, crack: 0.07, dark: 0.1 }, bend, 64);
  return rough(sheet, [[53, 0.03], [128, 0.014]], 0.08);
}

/** Verwittertes Holz, die Faser läuft nach oben: Maserung, helle Adern und lange Risse */
function holz(): Sheet {
  const sheet = blank(), { high, tone, open } = sheet, rift = field(SIZE, SIZE, CELL, true), bend = field(SIZE, SIZE, CELL, true);
  for (const [nx, ny, amount] of [[29, 2, 0.1], [71, 4, 0.08], [160, 9, 0.04]] as const) { addNoise(high, nx, ny, amount, nx); addNoise(tone, nx, ny, amount * 3, nx + 1); }
  addNoise(rift, 19, 3, 1, 71); addNoise(bend, 5, 6, 1, 72);
  for (let i = 0; i < SIZE * SIZE; i++) { const crack = clamp(1 - Math.abs(rift.v[i]!) / 0.09) * clamp(bend.v[i]! * 3); high.v[i]! -= 0.2 * crack; open[i] = 1 - 0.8 * crack; tone.v[i]! += 0.12 * bend.v[i]! - 0.4 * crack; }
  return sheet;
}
/** Gusseisen: glatt mit feinem Gießkorn, alle 32 cm am Pfosten ein schmaler Wulst. `open` ist hier der Rost: 1 blank, 0 zerfressen, er sitzt vor allem unter den Wülsten */
function eisen(): Sheet {
  const sheet = blank(), { high, tone, open } = sheet, spread = field(SIZE, SIZE, CELL, true), gap = TILE / 4;
  for (const [n, amount] of [[9, 0.6], [23, 0.45], [67, 0.3]] as const) addNoise(spread, n, n, amount, n + 80);
  for (const [n, amount] of [[29, 0.02], [190, 0.006]] as const) { addNoise(high, n, n, amount, n); addNoise(tone, n, n, amount * 8, n + 1); }
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const at = j * SIZE + i, y = ((j + 0.5) * CELL) % gap, bead = Math.max(0, 1 - Math.abs(y - gap / 2) / 0.26), below = clamp(1 - Math.abs(y - gap / 2 + 0.42) / 0.4), rust = spread.v[at]! + 0.4 * below;
    open[at] = clamp(1.02 - rust); high.v[at]! += 0.3 * bead * (2 - bead) + 0.02 * clamp(rust * 2 - 1.2); tone.v[at]! += 0.6 * bead - 0.6 * below * (1 - bead);
  }
  return sheet;
}

function write({ high, tone, open }: Sheet, data: Uint8Array): void {
  const { v } = high, byte = (x: number) => Math.round(clamp(x) * 255), tilt = (a: number, b: number) => byte(0.5 - (v[a]! - v[b]!) / (4 * CELL));
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const at = j * SIZE + i, line = j * SIZE;
    data[at * 4] = tilt(line + ((i + 1) % SIZE), line + ((i + SIZE - 1) % SIZE)); data[at * 4 + 1] = tilt(((j + 1) % SIZE) * SIZE + i, ((j + SIZE - 1) % SIZE) * SIZE + i);
    data[at * 4 + 2] = byte(0.5 + tone.v[at]! / 2); data[at * 4 + 3] = byte(open[at]!);
  }
}
export function* courseMap(): Generator<string, DataArrayTexture> {
  const bytes = SIZE * SIZE * 4, sheets = { quader, ziegel, schiefer, kupfer, fels, holz, eisen }, names = Object.keys(LAYER) as (keyof typeof LAYER)[], data = new Uint8Array(bytes * names.length);
  for (const name of names) {
    const sheet = sheets[name]();
    yield "Mauerwerk";
    write(sheet, data.subarray(bytes * LAYER[name], bytes * (LAYER[name] + 1)));
    yield "Mauerwerk";
  }
  const map = new DataArrayTexture(data, SIZE, SIZE, names.length);
  map.format = RGBAFormat;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
  return map;
}

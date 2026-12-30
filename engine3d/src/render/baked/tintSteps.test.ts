// Beweis gegen Streifen: Licht, das in den blassen Farben der `vorlage` gebacken ist, geht durch den echten Codec und wird dann in jede
// Farbwelt umgerechnet, die ein Spiel zeigt. Verglichen wird mit derselben Farbe ohne Codec, ungerundet, wie sie bei voller Belichtung im Bild stünde.
// Der Verlauf ändert nur die Helligkeit. Wechselt auch der Farbton (Abpraller), springen Nachbarn bis 3,7 von 255. Das kommt vom Codec: Ohne Umfärben sind es 3,6.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../../tools/lib/games.mjs";
import { loadGame } from "../../world/loadGame.ts";
import { composePalettes, factorOf, linearOf, type Rgb } from "../../world/palettes.ts";
import { packLight, unpackLight } from "./codec.ts";
import { LIGHT_VERSION, LIGHT_WIDTH, packDirection, packRgb9e5, sections, unpackRgb9e5, type LightHeader } from "./lightFile.ts";

/** Höchstens so viel von 255 (sRGB) je Kanal: Abstand zum Sollwert, und wie viel er sich von einem Nachbarn zum nächsten ändert */
const LIMIT = 2;
/** Diese Rollen stehen in der Lichtdatei. `dunst` rechnet nur in Echtzeit, `lampe` und `glas` ändern nur die Stärke. */
const BAKED = ["sonne", "himmel", "nacht", "schatten"] as const;
const ROWS = 256, COUNT = LIGHT_WIDTH * ROWS, HEAD: LightHeader = { version: LIGHT_VERSION, room: "verlauf", hashes: {}, layers: ["ruhe"], base: 1, count: COUNT, height: ROWS, map: { size: 1, small: 1, corners: 0 }, probes: { min: [0, 0, 0], count: [1, 1, 1], spacing: 1 }, doors: [], entries: [], words: 0 };
const AT = sections(HEAD), COLOR = AT.data.color[0], DIRECTION = AT.data.direction[0];
HEAD.words = AT.end;

const shown = (linear: number) => 255 * (linear <= 0.0031308 ? linear * 12.92 : 1.055 * Math.min(1, linear) ** (1 / 2.4) - 0.055);
type Steps = { off: number[]; jump: number[] };

/** Glatter Verlauf von fast schwarz bis zum hellsten Wert, den der Bildschirm nach dem Umrechnen zeigt. Jede Zeile liegt etwas daneben, so trifft der Verlauf jede Stufe des Codecs. */
function stepsOf(home: Rgb, factor: Rgb): Steps {
  const brightest = Math.max(...home.map((v, c) => v * factor[c]!)), words = new Uint32Array(HEAD.words);
  const light = (i: number, c: number) => home[c]! * (i % LIGHT_WIDTH + Math.floor(i / LIGHT_WIDTH) / ROWS) / LIGHT_WIDTH / brightest;
  for (let i = 0; i < COUNT; i++) { words[COLOR + i] = packRgb9e5(light(i, 0), light(i, 1), light(i, 2)); words[DIRECTION + i] = packDirection(0, 0, 0, 1); }
  const read = unpackLight(HEAD, packLight(HEAD, words)), off = [0, 0, 0], jump = [0, 0, 0], last = [0, 0, 0];
  for (let i = 0; i < COUNT; i++) unpackRgb9e5(read[COLOR + i]!).forEach((v, c) => {
    const wrong = shown(v * factor[c]!) - shown(light(i, c) * factor[c]!);
    off[c] = Math.max(off[c]!, Math.abs(wrong));
    if (i % LIGHT_WIDTH) jump[c] = Math.max(jump[c]!, Math.abs(wrong - last[c]!));
    last[c] = wrong;
  });
  return { off, jump };
}
const tell = ({ off, jump }: Steps) => `Abstand ${off.map((v) => v.toFixed(2)).join(" ")}, Sprung ${jump.map((v) => v.toFixed(2)).join(" ")}`;
const smooth = ({ off, jump }: Steps) => Math.max(...off, ...jump) <= LIMIT;

const { palettes, rules } = composePalettes(loadGame(GAMES.kapitel1).world.files), pale = palettes.get("vorlage")!, seen = [...new Set(rules.map((r) => r.palette))];

test("FA-E-55: Blass gebackenes Licht zeigt nach dem Umfärben in jede Farbwelt keine Stufen, höchstens 2 von 255 je Kanal", () => {
  assert.ok(seen.includes("nigredo") && seen.includes("albedo"), seen.join());
  const rough = seen.flatMap((name) => BAKED.flatMap((role) => { const steps = stepsOf(pale.roles[role], factorOf(palettes.get(name)!, pale, role)); return smooth(steps) ? [] : [`${name}, ${role}: ${tell(steps)}`]; }));
  assert.deepEqual(rough, []);
});

test("FA-E-55: Kräftig gebackenes Orange zeigt nach Silber Stufen, dieselbe Messung findet sie", () => {
  const orange = linearOf("#ff8a48"), silver = palettes.get("albedo")!.roles.sonne, steps = stepsOf(orange, silver.map((v, c) => v / orange[c]!) as unknown as Rgb);
  assert.ok(steps.off[2]! > LIMIT && steps.jump[2]! > LIMIT, tell(steps));
});

for (const [chapter, game, name] of [[2, GAMES.kapitel2, "citrinitas"], [3, GAMES.kapitel3, "rubedo"]] as const) test(`FA-E-55: Auch in Kapitel ${chapter} zeigt blass gebackenes Licht keine Stufen, nur das Grundlicht springt etwas mehr, aber weniger als der Codec ohne Umfärben`, () => {
  const { palettes: all } = composePalettes(loadGame(game).world.files), of = (role: (typeof BAKED)[number]) => stepsOf(pale.roles[role], factorOf(all.get(name)!, pale, role));
  for (const role of ["sonne", "himmel", "nacht"] as const) assert.ok(smooth(of(role)), `${role}: ${tell(of(role))}`);
  // Ändert sich auch der Farbton, macht der Codec allein Sprünge bis 3,6 (oben)
  const base = of("schatten");
  assert.ok(Math.max(...base.off) <= LIMIT && Math.max(...base.jump) <= 2.5, tell(base));
});

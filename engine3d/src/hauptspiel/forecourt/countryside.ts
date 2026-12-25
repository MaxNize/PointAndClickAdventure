// Was im Tal zwischen Platz und Hügeln wächst. Die Gruppen sind von Hand gesetzt, wie auf einem Bild: Am Fenster des Gefährts zieht
// links ein Hof mit alten Bäumen vorbei, vor dem Incendium bleibt eine Lücke, rechts der Akademie steht ein lichter Hain.
import type { BufferGeometry } from "three/webgpu";
import { createInk, DAMP, hedge, plant, type Name } from "./foliage.ts";
import { heightAt, STONE, type V3 } from "./plan.ts";
import { below } from "./ridges.ts";
import { dice } from "./soil/fields.ts";

/** Art, x, z, Höhe (m) */
type Tree = readonly [Name, number, number, number];
const SET: readonly Tree[] = [
  // Links am Hof
  ["eiche", -88, -122, 9.4], ["linde", -58, -139, 8.6], ["birke", -54.5, -129, 7.2], ["pappel", -96, -150, 9.6], ["pappel", -93.5, -151, 10], ["pappel", -88.5, -152, 9.2], ["pappel", -87, -153, 9.8], ["pappel", -82, -151, 8.8],
  // Einzelne mit eigenem Umriss
  ["kiefer", -44, -108, 8.6], ["kiefer", -40.5, -112, 7.6], ["kahl", -55, -94, 6.2], ["eiche", -113, -112, 8.4], ["kiefer", -122, -128, 9.4], ["birke", -117, -121, 7], ["linde", -134, -140, 9.6],
  // Vor dem Incendium eine Lücke, daneben Rahmen
  ["eiche", -36, -121, 8.8], ["linde", -42, -128, 8.8], ["busch", -31, -117, 2.6], ["birke", -10.5, -112, 7.2], ["birke", -7.5, -116, 6.4], ["kiefer", -1.5, -126, 8.6], ["kiefer", 1.4, -130, 7.8], ["busch", -4, -119, 2.4],
  // Fuß der Akademie: niedriger, damit Tor und Fenster frei bleiben
  ["linde", 24, -126, 6.6], ["eiche", 31, -134, 7], ["birke", 27.5, -119, 5.4], ["busch", 36, -121, 2.6], ["eiche", 44, -131, 6.2], ["busch", 50, -126, 2.4], ["birke", 19, -139, 7.4],
  // Rechts, vor freiem Himmel
  ["eiche", 134, -74, 10.5], ["birke", 124, -82, 8], ["kiefer", 176, -92, 12.5], ["kiefer", 183, -99, 11], ["kiefer", 171, -101, 10], ["pappel", 93, -119, 11], ["pappel", 96.5, -117, 12.8], ["pappel", 99, -116, 10.6], ["pappel", 106.5, -112, 12.2], ["pappel", 109, -111, 9.4], ["pappel", 117, -106, 11.4], ["linde", 158, -110, 10.4], ["kahl", 118, -58, 7.6], ["eiche", 205, -96, 11.5], ["linde", 214, -104, 10.5],
];
const HEDGES: readonly (readonly [number, number, number, number, number])[] = [
  [-58, -84, -100, -98, 1.5], [-46, -122, -26, -150, 1.7], [-128, -150, -62, -168, 1.9], [-24, -128, 8, -138, 1.3], [-70, -215, 10, -196, 2], [16, -112, 58, -118, 1.4], [84, -88, 128, -66, 1.7], [162, -98, 214, -90, 1.8], [90, -132, 170, -128, 2],
];
/** Lockere Gruppen weiter hinten: Mitte, Zahl, Streuung */
const GROVES: readonly (readonly [number, number, number, number])[] = [[-150, -205, 7, 17], [-104, -196, 6, 14], [-62, -186, 6, 13], [-30, -205, 4, 12], [-2, -192, 5, 13], [26, -196, 4, 10], [128, -168, 7, 19], [196, -150, 7, 18], [230, -112, 6, 16]];
const MIX: readonly Name[] = ["linde", "eiche", "birke", "linde", "kiefer", "eiche", "pappel"];

/** Blattgröße nach Abstand: aus der Fahrt gesehen rund vier Bildpunkte, in der Spielvorgabe drei gerechnete */
const leafAt = (x: number, z: number) => Math.max(0.22, Math.hypot(x + 6, z - 6) * 0.0021);
const mistAt = (x: number, z: number) => Math.hypot(x, z) / 1500 - 0.05;
/** Sichtlinie vom Gespräch auf dem Platz zum Stein: Dort steht nichts Hohes. */
const veils = (x: number, z: number) => Math.abs(x - 3.9 - ((STONE.at[0] - 3.9) * (z - 9)) / (STONE.at[2] - 9)) < 5;

export function countryside(): BufferGeometry {
  const ink = createInk(), roll = dice(64);
  // Am Fuß der Akademie steht kein Gegenlicht und kaum Dunst, sonst leuchteten die Bäume vor ihren dunklen Mauern.
  /** Von x −200 bis 60 blickt das Zitat herüber. Dort endet jede Krone hinter dem Kamm. */
  const put = (name: Name, x: number, z: number, tall: number) => { const y = heightAt(x, z), at: V3 = [x, y, z], dark = x > 12 && x < 60; ink.shaded(dark); plant(ink, roll, name, at, x > 60 ? tall : Math.min(tall, below(z) - y - 0.1), leafAt(x, z), mistAt(x, z), dark ? 0.1 : z < -175 ? 0.2 : DAMP); };
  for (const tree of SET) put(...tree);
  for (const [x, z, many, wide] of GROVES) for (let i = 0; i < many; i++) { const a = i * 2.4 + roll(), r = wide * Math.sqrt((i + 0.3) / many), px = x + Math.cos(a) * r * 1.5, pz = z + Math.sin(a) * r * 0.7; if (!veils(px, pz)) put(MIX[Math.floor(roll() * MIX.length)]!, px, pz, 6.5 + 4.5 * roll()); }
  for (const [ax, az, bx, bz, tall] of HEDGES) { ink.shaded(ax > 12 && bx < 60); hedge(ink, roll, heightAt, [ax, az], [bx, bz], tall, leafAt((ax + bx) / 2, (az + bz) / 2), mistAt(ax, az) + 0.05); }
  return ink.done();
}

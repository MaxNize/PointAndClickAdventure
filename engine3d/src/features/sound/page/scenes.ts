// Abläufe für die Hörprobenseite: mehrere Klänge eines Raums in der Reihenfolge und im Takt des Spiels. Lautstärken und
// Takte kommen aus sounds.json, hier steht nur, was wann beginnt.
import type { Room3D } from "../../../world/schema.ts";
import type { RoomCues } from "../cues.ts";

type Start = { /** Schlüssel aus sounds.json */ key: string; /** Sekunden ab Klick */ at: number; /** Sekunden, die ein Klang mit Phase oder eine Schleife läuft */ until?: number };
export type Scene = { title: string; about: string; room: string; starts: Start[] };
const steps = (key: string, from: number, count: number): Start[] => Array.from({ length: count }, (_, i) => ({ key, at: from + i * 0.48 }));
const ring = (n: number, at: number, until: number): Start[] => [{ key: `rakete-${n}`, at, until }, { key: `feuerwerk-${n}`, at, until }];

export const SCENES: Scene[] = [
  { room: "foyer", title: "Rotunde: am Brunnen", about: "Brunnen mit Schwall im Takt der Strahlen, Fackeln, Schritte auf Stein, Hände waschen", starts: [{ key: "raumton", at: 0, until: 11 }, { key: "wasser", at: 0, until: 11 }, { key: "wasser-schwall", at: 0, until: 11 }, { key: "fackeln", at: 0, until: 11 }, ...steps("boden", 1, 8), { key: "hotspot-brunnen-use", at: 5.6 }, { key: "hotspot-tor-open", at: 8 }] },
  { room: "foyer", title: "Finale mit Funkenpulver", about: "Tor schwingt auf, Nachtluft, Hörner und Glocken, vier Raketen alle 2,2 s, Schlussakkord", starts: [{ key: "tor-schwingt", at: 0 }, { key: "tor-nachtluft", at: 1, until: 20 }, { key: "feierklang-gross", at: 4 }, ...[1, 2, 3, 4].flatMap((n) => ring(n, 4, 17)), { key: "jubeln", at: 16.5 }] },
  { room: "foyer", title: "Finale ohne Funkenpulver", about: "Tor, Wunderkerze, ein paar Glocken, Schlussakkord", starts: [{ key: "tor-schwingt", at: 0 }, { key: "tor-nachtluft", at: 1, until: 14 }, { key: "feierklang-klein", at: 3.5 }, { key: "wunderkerze", at: 3.5, until: 13 }, { key: "jubeln", at: 10 }] },
  { room: "galerie", title: "Galerie: Stille mit Uhr", about: "Keine Musik, nur Luft und eine ferne große Uhr. Schritte auf Fliesen, Hubert fegt, das Siegel", starts: [{ key: "raumton", at: 0, until: 13 }, { key: "standuhr-tick", at: 0, until: 13 }, { key: "standuhr-tack", at: 0, until: 13 }, ...steps("boden", 3, 8), { key: "fegen", at: 7.5 }, { key: "nehmen-siegel", at: 10 }] },
  { room: "buehne", title: "Bühne: das Stück", about: "Vorhang auf mit Zugkordel, Schritte auf den Brettern, Klack, Applaus aus dem Saal, Lio klatscht, Vorhang zu", starts: [{ key: "raumton", at: 0, until: 18 }, { key: "vorhang-auf", at: 0.5 }, { key: "kordel-auf", at: 0.5 }, ...steps("boden-erhoeht", 2.8, 6), { key: "scheinwerfer-an", at: 6.2 }, { key: "applaus", at: 8 }, { key: "klatschen", at: 9 }, { key: "vorhang-zu", at: 14 }, { key: "kordel-zu", at: 14 }, { key: "scheinwerfer-aus", at: 16.6 }] },
  { room: "maschinenraum", title: "Maschinenraum: Anfahren", about: "Hebel hoch und runter, Hauptschalter, danach Kolben und Dampfstöße im Takt des großen Rads (12 s je Umdrehung)", starts: [{ key: "raumton", at: 0, until: 30 }, { key: "kessel", at: 0, until: 30 }, { key: "hebel-a-oben", at: 0.8 }, { key: "hebel-c-unten", at: 2 }, { key: "schalter-an", at: 3.5 }, ...["zahnradwerk", "dampf", "kolben", "dampf-1", "dampf-2", "dampf-3"].map((key) => ({ key, at: 4, until: 29 }))] },
  { room: "maschinenraum", title: "Maschinenraum: Siegelschacht", about: "Riegel klickt sofort, Klappe fällt ab 0,12 s, danach das Siegel", starts: [{ key: "schacht-offen", at: 0.3 }, { key: "nehmen-siegel", at: 2.6 }] },
  { room: "werkstatt", title: "Werkstatt: Spender und Vogel", about: "Uhr, der Vogel zuckt alle vier Sekunden, zweimal kurbeln, dann ist die Tasche voll und die Kurbel sperrt", starts: [{ key: "raumton", at: 0, until: 13 }, ...["uhr-tick", "uhr-tack", "vogel-rast", "vogel-ruettelt"].map((key) => ({ key, at: 0, until: 13 })), { key: "hotspot-spender-use", at: 4.8 }, { key: "hotspot-spender-use", at: 7.4 }, { key: "hotspot-spender-use-voll", at: 10 }] },
];
export const sceneSeconds = (s: Scene) => Math.max(...s.starts.map((x) => x.until ?? x.at + 2));

export type Hit = { key: string; sound: string; gain: number; delay: number; /** Sekunden, die eine Schleife läuft */ loop?: number };
/** Alle Einsätze eines Ablaufs in Sekunden ab dem Klick. Unbekannte Schlüssel sind ein Fehler. */
export function hitsOf(scene: Scene, room: Pick<Room3D, "sounds" | "phases">, cues: RoomCues): Hit[] {
  return scene.starts.flatMap(({ key, at, until = at }): Hit[] => {
    const def = room.sounds[key];
    if (!def) throw new Error(`„${scene.title}“: „${key}“ steht nicht in world3d/${scene.room}/sounds.json`);
    const hit = { key, sound: def.sound, gain: def.gain };
    if (cues.loops.some((c) => c.key === key)) return [{ ...hit, delay: at, loop: until - at }];
    if (!def.at) return [{ ...hit, delay: at }];
    const turn = 60 / room.phases[def.phase!]!.rpm, out: Hit[] = [];
    for (const share of def.at) for (let s = at + share * turn; s < until; s += turn) out.push({ ...hit, delay: s });
    return out;
  });
}
/** Bausteine aus der zweiten Gruppe, auf der Seite als neu markiert */
export const NEW = new Set(["fackel", "plaetschern", "tor-schwingt", "standuhr-tick", "standuhr-tack", "zugkordel", "applaus-saal", "kurbel-sperrt", "vogel-rast", "vogel-ruettelt", "schalter-schlag", "hebel-rastet-oben", "hebel-rastet-unten", "schachtklappe", "kolben-kehrt", "auspuff", "feierklang", "feierklang-klein", "schlussakkord", "boden-fliese", "hall-kabinett"]);

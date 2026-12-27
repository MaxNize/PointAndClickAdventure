// Ton und Mitwirkende in der Handschrift des Menüs. Beim Ton ist die Linie selbst der Regler.
import { useSyncExternalStore } from "react";
import type { SoundStore } from "./types.ts";

export function SoundPanel({ sound }: { sound: SoundStore }) {
  const { volume, music, muted } = useSyncExternalStore(sound.subscribe, () => sound.values), percent = Math.round(volume * 100);
  return (
    <div className="menu__sound" role="group" aria-label="Ton">
      <input className="menu__volume" type="range" min={0} max={100} step={5} autoFocus value={percent} aria-label="Lautstärke" onChange={(e) => sound.set({ volume: Number(e.target.value) / 100, muted: false })} />
      <p>Lautstärke <output>{muted ? "stumm" : `${percent} %`}</output></p>
      <label><input type="checkbox" role="switch" checked={music} onChange={(e) => sound.set({ music: e.target.checked })} /><span>Musik</span></label>
      <label><input type="checkbox" role="switch" checked={muted} onChange={(e) => sound.set({ muted: e.target.checked })} /><span>Alles stumm</span></label>
    </div>
  );
}
/** Platzhalter, bis das Team seine Namen freigegeben hat */
const CREW = [["Geschichte und Welt", 2], ["Rätsel und Dialoge", 2], ["Engine und 3D-Welt", 2], ["Bild, Licht und Klang", 2], ["Prüfung und Abnahme", 2]] as const;
export const Credits = () => (
  <dl className="menu__crew" aria-label="Mitwirkende">
    {CREW.map(([what, count]) => <div key={what}><dt>{what}</dt>{Array.from({ length: count }, (_, i) => <dd key={i}>Name folgt</dd>)}</div>)}
  </dl>
);

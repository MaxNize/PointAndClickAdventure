// Ton und Mitwirkende in der Handschrift des Menüs. Beim Ton ist die Linie selbst der Regler.
import { useEffect, useSyncExternalStore } from "react";
import { soundBoard } from "../../features/sound/board.ts";
import type { SoundStore } from "../../world/gameExtras.ts";
import type { Credit } from "./credits.ts";
import { PROBE, SWITCHES } from "./sound.ts";

/** Hinter dem Titel ist alles still. Damit man hört, was man stellt, klingt beim Loslassen ein Ton aus dem Rezeptbuch. */
const probe = () => void soundBoard.play({ key: PROBE.block, gain: PROBE.gain, block: true });
export function SoundPanel({ sound }: { sound: SoundStore }) {
  const values = useSyncExternalStore(sound.subscribe, () => sound.values), percent = Math.round(values.volume * 100);
  useEffect(() => soundBoard.order([PROBE.block]), []);
  return (
    <div className="menu__sound" role="group" aria-label="Ton">
      <input className="menu__volume" type="range" min={0} max={100} step={5} autoFocus value={percent} aria-label="Lautstärke" data-testid="menu-volume" onChange={(e) => sound.set({ volume: Number(e.target.value) / 100, muted: false })} onPointerUp={probe} onKeyUp={(e) => { if (e.key.startsWith("Arrow")) probe(); }} />
      <p>Lautstärke <output>{values.muted ? "stumm" : `${percent} %`}</output></p>
      {SWITCHES.map(({ key, label }) => <label key={key}><input type="checkbox" role="switch" checked={values[key]} onChange={(e) => sound.set({ [key]: e.target.checked })} /><span>{label}</span></label>)}
    </div>
  );
}
export const Credits = ({ credits }: { credits: readonly Credit[] }) => (
  <dl className="menu__crew" aria-label="Mitwirkende">{credits.map(([what, names]) => <div key={what}><dt>{what}</dt>{names.map((name) => <dd key={name}>{name}</dd>)}</div>)}</dl>
);

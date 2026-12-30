// Leiste beim Brauen (FA-E-66): links die Flamme, daneben die Zutaten mit Ziffern. Dazu der Balken der schlichten Ansicht. Beide zeichnet
// Timing.tsx neu, sobald sich etwas davon ändert.
import type { Ref } from "react";
import type { OpenHeat } from "../../core/timing/types.ts";
import type { Ingredient } from "./brewing.ts";
import { PressButton } from "./PressButton.tsx";

type Props = { heat: OpenHeat; tray: readonly Ingredient[]; /** Gerade läuft eine Liste */ resting: boolean; drop(index: number, stamp: number): void; fire(by: 1 | -1, stamp: number): void };

export function Brew({ heat: { flame, flames }, tray, resting, drop, fire }: Props) {
  return (
    <div className="timing__brew">
      <div role="group" aria-label={`Flamme, Stufe ${flame + 1} von ${flames}`}>
        <PressButton sign="▼" data-fire={-1} resting={resting || flame === 0} press={(stamp) => fire(-1, stamp)}>Kleiner</PressButton>
        <PressButton sign="▲" data-fire={1} resting={resting || flame === flames - 1} press={(stamp) => fire(1, stamp)}>Größer</PressButton>
      </div>
      <div role="group" aria-label="Zutaten">
        {tray.map(({ item, name, gone, resting: off }, i) => (
          <PressButton key={item} sign={i + 1} data-call={item} data-gone={gone || undefined} resting={off} press={(stamp) => drop(i, stamp)}>{name}</PressButton>
        ))}
      </div>
    </div>
  );
}

/** Hitze als Strich, der gültige Bereich hell. Wo beide stehen, setzt `placeHeat` je Bild. */
export const HeatBar = ({ bar }: { bar: Ref<HTMLDivElement> }) => <div ref={bar} className="timing__heat" aria-hidden="true"><i /><b /></div>;

export function placeHeat({ style }: HTMLElement, { heat, max, band }: OpenHeat): void {
  const share = (value: number) => Math.min(1, Math.max(0, value / max)).toFixed(4);
  style.setProperty("--heat", share(heat));
  style.setProperty("--from", share(band.from));
  style.setProperty("--to", share(band.to));
}

/** Der Knopf gibt kurz nach, auch wenn der Druck von einer Taste oder dem Rad kam. */
export const flash = (panel: HTMLElement | null, knob: string) => panel?.querySelector(knob)?.animate([{ filter: "brightness(1.9)" }, { filter: "none" }], 300);

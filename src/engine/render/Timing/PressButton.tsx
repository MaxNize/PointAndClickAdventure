// Knopf der Zeitspiele (FA-E-63, FA-E-64, FA-E-66): Gezählt wird das Drücken, mit der Zeit des Ereignisses.
import type { ComponentProps, ReactNode } from "react";

type Props = Omit<ComponentProps<"button">, "onClick" | "onPointerDown" | "onMouseDown" | "children"> & {
  /** Zeichen der Taste, die dasselbe tut */ sign: string | number;
  /** Bewirkt gerade nichts */ resting: boolean;
  press(stamp: number): void; children: ReactNode;
};

export const PressButton = ({ sign, resting, press, children, ...rest }: Props) => (
  // Der Klick zählt nur ohne Zeiger, etwa aus einem Vorleseprogramm. Nach einem Mausklick bliebe sonst der Rahmen stehen und sähe wie ein Tipp aus.
  <button {...rest} type="button" aria-disabled={resting || undefined} onPointerDown={(e) => { if (e.button === 0) press(e.timeStamp); }}
    onMouseDown={(e) => e.preventDefault()} onClick={(e) => { if (e.detail === 0) press(e.timeStamp); }}>
    <kbd aria-hidden="true">{sign}</kbd>{children}
  </button>
);

// Error-Boundary für den Raum (NF-V-04): Eine Ausnahme beim Aufbau oder Einhängen des Raums zeigt den Fehlerraum
// statt eines weißen Bildschirms. Der Fehler ist damit behandelt und wird als Warnung mit Code gemeldet, nicht als
// Konsolenfehler (siehe `onCaughtError`).
import { Component, type ErrorInfo, type ReactNode } from "react";
import type { ContentError } from "../core/schema/index.ts";
import { ErrorRoom } from "./ErrorRoom.tsx";

const CODE = "render.room-failed";

type Props = {
  children: ReactNode;
  /** Datei, die im Fehlerraum genannt wird, z. B. die room.json des Raums */
  file?: string;
  /** Wechselt der Wert (z. B. die Raum-ID beim Raumwechsel), wird der Inhalt neu versucht. */
  resetKey?: string;
};
type State = { error?: ContentError; key?: string };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export class RoomBoundary extends Component<Props, State> {
  state: State = {};

  static getDerivedStateFromError(e: unknown): Partial<State> {
    return { error: { code: CODE, file: "", message: messageOf(e) } };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.key ? null : { key: props.resetKey, error: undefined };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return <ErrorRoom error={{ ...error, file: this.props.file ?? "(Darstellung)" }} />;
  }
}

/** Für `createRoot`: Von einer Error-Boundary gefangene Fehler sind behandelt und erscheinen als Warnung. */
export function onCaughtError(error: unknown, info: ErrorInfo): void {
  console.warn(`${CODE}: ${messageOf(error)}`, info.componentStack ?? "");
}

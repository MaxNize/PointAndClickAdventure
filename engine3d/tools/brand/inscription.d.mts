/** `rings`: äußere Umrisse gegen die Uhr, Löcher mit ihr. `flanks`: Vielecke mit der Tiefe des Schnitts als dritter Zahl */
export function inscription(text: string): { width: number; height: number; rings: [number, number][][]; flanks: [number, number, number][][] };

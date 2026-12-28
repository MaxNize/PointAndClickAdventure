/** Der äußerste Buchstabe leuchtet bei diesem Ladestand auf, der mittlere gleich am Anfang. */
const LAST = 0.94, FIRST = 0.02;
/** Ladestand, ab dem ein Buchstabe leuchtet. `at`: seine Mitte im Namen, 0 bis 1 */
export const litFrom = (at: number): number => FIRST + (LAST - FIRST) * Math.min(1, Math.abs(at - 0.5) / 0.45);

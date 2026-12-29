// Bretter, die gerade als Dinge in einem Raum stehen (FA-E-62). Die Oberfläche zeigt für sie keine Papierstreifen.
const shown = new Set<string>();
export const isOnTable = (board: string): boolean => shown.has(board);
/** Rückgabe: Es ist wieder weg. */
export function putOnTable(board: string): () => void {
  shown.add(board);
  return () => { shown.delete(board); };
}

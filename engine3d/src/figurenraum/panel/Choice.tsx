// Eine Reihe Knöpfe, von denen einer gilt.
type Props<T extends string> = { label: string; value: T; options: readonly (readonly [T, string])[]; disabled?: boolean; onPick(value: T): void };

export function Choice<T extends string>({ label, value, options, disabled = false, onPick }: Props<T>) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([id, name]) => <button type="button" key={id} aria-pressed={id === value} disabled={disabled} onClick={() => onPick(id)} data-choice={id}>{name}</button>)}
    </div>
  );
}

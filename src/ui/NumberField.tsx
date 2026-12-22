import { useState } from 'react';

interface Props {
  label: string;
  value: number;
  step?: number;
  min?: number;
  onChange: (value: number) => void;
}

/** Keeps unfinished text such as "-" while the user types, and shows the real value otherwise. */
export function NumberField({ label, value, step = 1, min, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="field">
      {label}
      <input
        type="number"
        step={step}
        min={min}
        value={draft ?? value}
        onChange={({ target }) => {
          setDraft(target.value);
          const number = target.valueAsNumber;
          if (Number.isFinite(number) && (min === undefined || number >= min)) onChange(number);
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
}

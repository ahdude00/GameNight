import { useEffect, useState } from 'preact/hooks';

/** Yarım kalan yazı veya çizim telefonda saklanır; sayfa kapansa da geri gelir. */
export function useDraft<T>(key: string, initial: T): [T, (value: T) => void, () => void] {
  const name = `gn.draft.${key}`;
  const load = (): T => {
    try { return JSON.parse(localStorage.getItem(name) ?? 'null') ?? initial; } catch { return initial; }
  };
  const [value, setValue] = useState<T>(load);
  useEffect(() => setValue(load()), [name]);
  return [
    value,
    (next) => { setValue(next); localStorage.setItem(name, JSON.stringify(next)); },
    () => { setValue(initial); localStorage.removeItem(name); },
  ];
}

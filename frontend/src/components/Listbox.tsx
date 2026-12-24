import { useId, useState, type HTMLAttributes, type ReactNode } from 'react';

/**
 * A long list as one tab stop. Arrow keys move through it, Enter or Space picks, a pointer works as usual.
 * The caller lays the options out and spreads option(i) on each.
 */
export function Listbox<T>(p: {
  label: string;
  items: T[];
  /** Index of the picked item, -1 for none. */
  picked: number;
  /** The pointer or the arrow keys are on this item now, or on none. */
  onLook: (item?: T) => void;
  onPick: (item: T) => void;
  className?: string;
  children: (option: (i: number) => HTMLAttributes<HTMLElement>) => ReactNode;
}) {
  const id = useId();
  const [at, setAt] = useState(-1);
  const here = at < 0 ? p.picked : at;

  function move(to: number) {
    const i = Math.max(0, Math.min(p.items.length - 1, to));
    setAt(i);
    p.onLook(p.items[i]);
    document.getElementById(`${id}${i}`)?.scrollIntoView({ block: 'nearest' });
  }
  const keys: Record<string, () => void> = {
    ArrowDown: () => move(here + 1),
    ArrowUp: () => move(here - 1),
    Home: () => move(0),
    End: () => move(p.items.length - 1),
    Enter: () => here >= 0 && p.onPick(p.items[here]),
    ' ': () => here >= 0 && p.onPick(p.items[here]),
  };

  return (
    <div
      role="listbox"
      tabIndex={0}
      aria-label={p.label}
      aria-activedescendant={at >= 0 ? `${id}${at}` : undefined}
      className={p.className}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && move(here)}
      onBlur={() => {
        setAt(-1);
        p.onLook();
      }}
      onKeyDown={(e) => {
        if (!keys[e.key]) return;
        e.preventDefault();
        keys[e.key]();
      }}
    >
      {p.children((i) => ({
        id: `${id}${i}`,
        role: 'option',
        'aria-selected': i === p.picked,
        ...(i === at && { 'data-at': '' }),
        onPointerEnter: () => p.onLook(p.items[i]),
        onPointerLeave: () => p.onLook(),
        onClick: () => p.onPick(p.items[i]),
      }))}
    </div>
  );
}

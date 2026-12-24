import { useLayoutEffect, useRef } from 'react';

/** Rows marked data-slide="<id>" slide to their new place when the order changes, so the eye can follow a new ranking. */
export function useSlide<T extends HTMLElement>(order: string) {
  const list = useRef<T>(null);
  const last = useRef({ order, tops: new Map<string, number>() });

  useLayoutEffect(() => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('[data-slide]') ?? [])];
    const tops = new Map(rows.map((row) => [row.dataset.slide!, row.offsetTop]));
    if (last.current.order !== order && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const row of rows) {
        const before = last.current.tops.get(row.dataset.slide!);
        if (before === undefined) continue;
        // A row that is still on its way starts from where it is seen now.
        const moving = new DOMMatrixReadOnly(getComputedStyle(row).transform).m42;
        const from = before + moving - row.offsetTop;
        if (Math.abs(from) > 1)
          row.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], {
            duration: 240,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          });
      }
    }
    last.current = { order, tops };
  });

  return list;
}

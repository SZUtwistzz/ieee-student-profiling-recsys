import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { TagCatalogItem } from '../types';
import { cx } from './ui';

/**
 * A text field that searches the tag catalog. Arrow keys walk through the matches, Enter picks, Esc closes the list.
 * The note beside each tag says what the user should know before picking it.
 */
export function TagPicker(p: {
  control: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true };
  tags: TagCatalogItem[];
  picked?: TagCatalogItem;
  onPick: (tag: TagCatalogItem) => void;
  note: (tag: TagCatalogItem) => ReactNode;
  placeholder?: string;
}) {
  const list = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string>();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const wanted = (text ?? '').trim().toLowerCase();
  const found = useMemo(
    () => p.tags.filter((t) => !wanted || [t.tag_name, t.category_name, t.tag_code, t.description].some((s) => s?.toLowerCase().includes(wanted))),
    [p.tags, wanted]
  );

  const show = () => {
    if (open) return;
    setOpen(true);
    setAt(Math.max(0, found.findIndex((t) => t.tag_id === p.picked?.tag_id)));
  };
  const close = () => {
    setOpen(false);
    setText(undefined);
  };
  const pick = (tag?: TagCatalogItem) => {
    if (!tag) return;
    close();
    p.onPick(tag);
  };
  const move = (to: number) => {
    setAt(Math.max(0, Math.min(found.length - 1, to)));
    document.getElementById(`${list}${to}`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="relative">
      <input
        {...p.control}
        ref={input}
        className="field"
        role="combobox"
        aria-expanded={open}
        aria-controls={list}
        aria-autocomplete="list"
        aria-activedescendant={open && found[at] ? `${list}${at}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={p.placeholder ?? '输入名称搜索'}
        value={text ?? p.picked?.tag_name ?? ''}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setAt(0);
        }}
        onClick={() => {
          show();
          input.current?.select();
        }}
        onBlur={close}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) show();
            else move(at + (e.key === 'ArrowDown' ? 1 : -1));
          } else if (e.key === 'Enter' && open) {
            e.preventDefault();
            pick(found[at]);
          } else if (e.key === 'Escape' && open) {
            // Only the list closes, not the dialog around it.
            e.preventDefault();
            e.stopPropagation();
            close();
          }
        }}
      />
      {open && (
        <ul
          id={list}
          role="listbox"
          aria-label="标签"
          className="absolute inset-x-0 top-full z-10 mt-1 max-h-72 overflow-y-auto rounded border border-line-2 bg-white py-1 shadow-float"
          onPointerDown={(e) => e.preventDefault()}
        >
          {found.map((t, i) => (
            <li
              key={t.tag_id}
              id={`${list}${i}`}
              role="option"
              aria-selected={t.tag_id === p.picked?.tag_id}
              className={cx('flex min-h-[--hit] cursor-pointer items-center justify-between gap-3 px-3 py-1', i === at && 'bg-linen')}
              onPointerMove={() => i !== at && setAt(i)}
              onClick={() => pick(t)}
            >
              <span>
                {t.tag_name}
                <span className="ml-2 text-12 text-ink-3">{t.category_name.replace('标签', '')}</span>
              </span>
              <span className="shrink-0 text-13 text-ink-2">{p.note(t)}</span>
            </li>
          ))}
          {!found.length && <li className="px-3 py-2 text-ink-2">没有叫这个名字的标签，换个词试试</li>}
        </ul>
      )}
    </div>
  );
}

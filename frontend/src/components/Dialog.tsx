import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button, cx, Problem } from './ui';

/**
 * A native modal <dialog>. The browser keeps the focus inside, closes on Esc, makes the page behind inert
 * and gives the focus back to the button that opened it. Being in the top layer, no parent can clip it.
 */
function Modal(p: { kind: 'drawer' | 'confirm'; labelledBy: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector('h2')!.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={p.kind}
      aria-labelledby={p.labelledBy}
      onClose={() => ref.current && !ref.current.open && p.onClose()}
      onPointerDown={(e) => (pressedOutside.current = e.target === ref.current)}
      onClick={(e) => pressedOutside.current && e.target === ref.current && ref.current.close()}
    >
      {p.children}
    </dialog>
  );
}

export function Drawer(p: {
  title: ReactNode;
  note?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  /** Nothing inside takes the focus, so the scroll area itself does. */
  textOnly?: boolean;
  children: ReactNode;
}) {
  const title = useId();
  return (
    <Modal kind="drawer" labelledBy={title} onClose={p.onClose}>
      <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 md:px-7">
        <div className="min-w-0">
          <h2 id={title} tabIndex={-1} className="text-20">
            {p.title}
          </h2>
          {p.note && <p className="text-13 text-ink-2">{p.note}</p>}
        </div>
        <Button look="quiet" aria-label="关闭" className="-mr-2 shrink-0" onClick={p.onClose}>
          <X size={20} strokeWidth={1.5} />
        </Button>
      </header>
      <div tabIndex={p.textOnly ? 0 : undefined} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 -outline-offset-2 md:px-7">
        {p.children}
      </div>
      {p.footer && <footer className="border-t border-line px-5 py-3 md:px-7">{p.footer}</footer>}
    </Modal>
  );
}

export function Confirm(p: {
  title: string;
  action: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const title = useId();
  return (
    <Modal kind="confirm" labelledBy={title} onClose={p.onClose}>
      <div className="p-6">
        <h2 id={title} tabIndex={-1} className="text-20">
          {p.title}
        </h2>
        <div className="mt-2 space-y-2 text-ink-2">{p.children}</div>
        {p.error && (
          <div className="mt-3">
            <Problem>{p.error}</Problem>
          </div>
        )}
        <div className={cx('mt-5 flex flex-wrap justify-end gap-2')}>
          <Button onClick={p.onClose}>取消</Button>
          <Button look="main" busy={p.busy} onClick={p.onConfirm}>
            {p.action}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

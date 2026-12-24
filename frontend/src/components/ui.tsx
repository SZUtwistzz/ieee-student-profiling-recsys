import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { because } from '../api';
import { go, takeArrival } from '../lib/address';
import { TAG_STATUS } from '../lib/labels';
import type { ReviewStatus } from '../types';

export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

/** The page title. The browser tab shows the page name, and after a move to this page the title takes the focus. */
export function Title({ page, compact, children }: { page: string; compact?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (takeArrival()) ref.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    document.title = `${page}｜学生画像与科研推荐`;
  }, [page]);
  return (
    <h1 ref={ref} tabIndex={-1} className={cx('text-28', !compact && 'md:text-40')}>
      {children ?? page}
    </h1>
  );
}

/** A part of a page under a hairline. The title says what the numbers say, the last line where they come from. */
export function Section(p: { id?: string; title: ReactNode; action?: ReactNode; source?: ReactNode; children: ReactNode }) {
  const own = useId();
  return (
    <section id={p.id} aria-labelledby={own} className="mt-12 scroll-mt-4 border-t border-line-2 pt-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h2 id={own} className="text-20">
          {p.title}
        </h2>
        {p.action}
      </div>
      {p.children}
      {p.source && <p className="source mt-3">{p.source}</p>}
    </section>
  );
}

/** A computed sentence that breaks after a comma, never inside a word. */
export const Say = ({ children }: { children: string }) => (
  <>
    {children.split(/(?<=，)/).map((clause, i) => (
      <span key={i} className="inline-block">
        {clause}
      </span>
    ))}
  </>
);

// Written out in full, because Tailwind only keeps the class names that it finds in the source.
const LOOK = { main: 'btn-main', quiet: 'btn-quiet' };
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOK; busy?: boolean; done?: boolean };
/** A button that is busy or done keeps its place and the focus. It only stops reacting, and nothing else on the page is locked. */
export function Button({ look, busy, done, className, onClick, ...rest }: ButtonProps) {
  const still = busy || done;
  return (
    <button
      type="button"
      {...rest}
      aria-busy={busy || undefined}
      aria-disabled={still || undefined}
      onClick={still ? (e) => e.preventDefault() : onClick}
      className={cx('btn', done ? 'btn-done' : look && LOOK[look], className)}
    />
  );
}

/** A real link: it can be copied and opened in a new tab. A plain click stays in the app. */
export function Link({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return (
    <a
      {...rest}
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(to);
      }}
    />
  );
}

export function Choices<T extends string | number>(p: {
  label: string;
  showLabel?: boolean;
  options: { value: T; label: ReactNode }[];
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <div className="choices" role="group" aria-label={p.label}>
      {p.showLabel && <span className="mr-1 text-body text-ink-2">{p.label}</span>}
      {p.options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === p.value} onClick={() => p.onPick(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch(p: { label: string; on: boolean; busy?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-label={p.label}
      aria-checked={p.on}
      aria-busy={p.busy || undefined}
      onClick={() => p.busy || p.onChange(!p.on)}
    />
  );
}

export function Field(p: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: (control: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode;
}) {
  const id = useId();
  const note = p.error ?? p.hint;
  return (
    <div>
      <label htmlFor={id} className="label">
        {p.label}
      </label>
      {p.children({
        id,
        'aria-describedby': note ? `${id}-note` : undefined,
        'aria-invalid': p.error ? true : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cx('mt-1 text-13', p.error ? 'text-bad' : 'text-ink-3')}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Shows what a form still needs and puts the focus on the first field to change. */
export function pointOut(form: HTMLFormElement, show: () => void) {
  flushSync(show);
  form.querySelector<HTMLElement>('[aria-invalid]')?.focus();
}

export function TagState({ status }: { status: ReviewStatus }) {
  const { label, mark } = TAG_STATUS[status];
  return (
    <span className="marked">
      <i className={cx('bead', mark)} />
      {label}
    </span>
  );
}

/** Runs one write at a time and keeps what came back, or why it failed. */
export function useAction<A extends unknown[], R>(work: (...args: A) => Promise<R>) {
  const [state, setState] = useState<{ busy: boolean; result?: R; error?: string }>({ busy: false });
  const running = useRef(false);
  async function run(...args: A): Promise<R | undefined> {
    if (running.current) return;
    running.current = true;
    setState((s) => ({ ...s, busy: true, error: undefined }));
    try {
      const result = await work(...args);
      setState({ busy: false, result });
      return result;
    } catch (e) {
      setState((s) => ({ ...s, busy: false, error: because(e) }));
    } finally {
      running.current = false;
    }
  }
  return { ...state, run };
}

/** What the database reported after a write: which routine ran and how long it took. */
export const Receipt = ({ children }: { children: ReactNode }) => (
  <p role="status" className="border-l-2 border-mark pl-3 text-13 text-ink-2">
    {children}
  </p>
);
export const Code = ({ children }: { children: ReactNode }) => (
  <code className="break-words font-mono text-12 text-ink">{children}</code>
);
export const Problem = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="border-l-2 border-bad pl-3 text-13 text-bad">
    {children}
  </p>
);

/** Stands where an answer should be when it did not come. */
export function Failed({ what, why, retry }: { what: string; why: string; retry: () => void }) {
  return (
    <div role="alert" className="border-l-2 border-bad pl-4">
      <p>
        {what}没有读出来，{why}。
      </p>
      <Button className="mt-2" onClick={retry}>
        重试
      </Button>
    </div>
  );
}

/** Nothing here yet, and what to do about it. */
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="py-6">
    <p className="font-serif text-20">{title}</p>
    {children && <div className="mt-1 text-ink-2">{children}</div>}
  </div>
);

/** Holds the space of what is loading, in the same shape. Screen readers hear one sentence. */
export const Bones = ({ children }: { children: ReactNode }) => (
  <div role="status">
    <span className="sr-only">正在读取</span>
    <div aria-hidden>{children}</div>
  </div>
);
export const BoneRows = ({ rows, height }: { rows: number; height: number }) => (
  <>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center gap-6 border-b border-line" style={{ height }}>
        <div className="bone h-4 w-1/3" />
        <div className="bone ml-auto h-4 w-24" />
      </div>
    ))}
  </>
);

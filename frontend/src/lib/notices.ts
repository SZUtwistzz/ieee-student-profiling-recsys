import { useSyncExternalStore } from 'react';

/** Short messages at the edge of the screen. A failure stays until it is closed, the rest leave by themselves. */
export interface Notice {
  id: number;
  text: string;
  bad: boolean;
}
let notices: Notice[] = [];
let count = 0;
const listeners = new Set<() => void>();
function put(next: Notice[]) {
  notices = next;
  listeners.forEach((notify) => notify());
}

export const closeNotice = (id: number) => put(notices.filter((n) => n.id !== id));
export function notify(text: string, bad = false) {
  const id = ++count;
  // The same failure twice in a row is one message.
  put([...notices.filter((n) => n.text !== text), { id, text, bad }].slice(-3));
  if (!bad) window.setTimeout(() => closeNotice(id), 5000);
}

export const useNotices = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => notices
  );

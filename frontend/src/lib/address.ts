import { useMemo, useSyncExternalStore } from 'react';

/**
 * The address bar holds where the user is: the page in the path, filters and the open detail in the query.
 * Refresh, back and a copied link all come back to the same view.
 */
const CHANGED = 'addresschange';
const read = () => location.pathname + location.search;
function subscribe(notify: () => void) {
  window.addEventListener('popstate', notify);
  window.addEventListener(CHANGED, notify);
  return () => {
    window.removeEventListener('popstate', notify);
    window.removeEventListener(CHANGED, notify);
  };
}

type How = 'push' | 'replace';
function write(url: string, how: How, state: unknown) {
  history[how === 'push' ? 'pushState' : 'replaceState'](state, '', url);
  window.dispatchEvent(new Event(CHANGED));
}

export type Query = Record<string, string | number | null | undefined>;
/** Empty values leave the query. */
function withQuery(patch: Query): string {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === undefined || value === '') url.searchParams.delete(key);
    else url.searchParams.set(key, String(value));
  }
  return url.pathname + url.search;
}

/** "replace" is for changes that should not become a step for the back button. */
export function setQuery(patch: Query, how: How = 'push') {
  const to = withQuery(patch);
  if (to !== read()) write(to, how, how === 'replace' ? history.state : null);
}

/** Opens a detail over the page. Back closes it, and a second detail takes the place of the first. */
export function openOver(patch: Query) {
  const to = withQuery(patch);
  if (to !== read()) write(to, history.state?.over ? 'replace' : 'push', { over: true });
}
/** Goes back to the page under the detail. After a copied link there is none to go back to, so the detail is taken off. */
export function closeOver(...keys: string[]) {
  if (history.state?.over) history.back();
  else setQuery(Object.fromEntries(keys.map((key) => [key, null])), 'replace');
}

let arriving = false;
/** The next page title to appear takes the focus, as it would after a normal page load. */
export const arrive = () => void (arriving = true);
export function takeArrival(): boolean {
  const now = arriving;
  arriving = false;
  return now;
}

/** Opens another page of the app. */
export function go(to: string, how: How = 'push') {
  if (to === read()) return;
  if (how === 'push') {
    arrive();
    window.scrollTo(0, 0);
  }
  write(to, how, null);
}

export function useAddress() {
  const at = useSyncExternalStore(subscribe, read);
  return useMemo(() => {
    const url = new URL(at, location.origin);
    return { path: url.pathname, query: url.searchParams };
  }, [at]);
}

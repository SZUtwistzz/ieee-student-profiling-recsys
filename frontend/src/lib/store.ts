import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { apiRequest, because } from '../api';

/**
 * One copy of every GET answer, shared by all pages, keyed by path.
 * After a write, refresh() reloads only the answers that the write changed.
 */
interface Entry {
  data?: unknown;
  error?: string;
}
const entries = new Map<string, Entry>();
const latest = new Map<string, symbol>();
const inUse = new Map<string, number>();
const listeners = new Set<() => void>();

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};
function put(path: string, entry: Entry) {
  entries.set(path, entry);
  listeners.forEach((notify) => notify());
}

export async function load(path: string): Promise<void> {
  const ticket = Symbol();
  latest.set(path, ticket);
  if (!entries.has(path)) entries.set(path, {});
  try {
    const data = await apiRequest<unknown>(path);
    if (latest.get(path) === ticket) put(path, { data });
  } catch (e) {
    // What was on screen stays there. The page decides whether to show the error beside it or instead of it.
    if (latest.get(path) === ticket) put(path, { data: entries.get(path)?.data, error: because(e) });
  }
}

/**
 * Reads again what a write has changed. A path that ends with / stands for everything under it.
 * An answer that no page shows right now is dropped and read when it is needed.
 */
export function refresh(...changed: string[]): Promise<unknown> {
  const stale = [...entries.keys()].filter((path) => changed.some((c) => (c.endsWith('/') ? path.startsWith(c) : path === c)));
  return Promise.all(
    stale.map((path) => {
      if (inUse.get(path)) return load(path);
      entries.delete(path);
      latest.delete(path);
    })
  );
}

/** Changes a stored answer in place, for updates shown before the server confirms them. */
export function patch<T>(path: string, change: (data: T) => T) {
  const entry = entries.get(path);
  if (entry?.data !== undefined) put(path, { data: change(entry.data as T) });
}

/** The stored answer as it is right now, for a write that has waited its turn. */
export const peek = <T>(path: string) => entries.get(path)?.data as T | undefined;

/** Why the last attempt to read this answer failed. What is stored is then older than that. */
export const failure = (path: string) => entries.get(path)?.error;

/** Nothing of one account may be left for the next. What the page shows by now is asked for again. */
export function forget() {
  entries.clear();
  latest.clear();
  inUse.forEach((uses, path) => uses > 0 && void load(path));
}

function useWatched(paths: string[], keep = true) {
  const key = paths.join('\n');
  useEffect(() => {
    const mine = key ? key.split('\n') : [];
    for (const path of mine) {
      inUse.set(path, (inUse.get(path) ?? 0) + 1);
      if (!entries.has(path)) void load(path);
    }
    return () => {
      mine.forEach((path) => inUse.set(path, inUse.get(path)! - 1));
      // One tick later, because StrictMode takes every component off once and puts it straight back.
      if (!keep) setTimeout(() => mine.forEach((path) => inUse.get(path) || entries.delete(path)));
    };
  }, [key, keep]);
}

export interface Answer<T> {
  data: T | undefined;
  error: string | undefined;
  retry: () => void;
}

/** With keep = false the answer is thrown away when the page stops showing it and asked for again the next time. */
export function useApi<T>(path: string | null, keep = true): Answer<T> {
  useWatched(path ? [path] : [], keep);
  const entry = useSyncExternalStore(subscribe, () => (path ? entries.get(path) : undefined));
  const retry = useCallback(() => void (path && load(path)), [path]);
  return { data: entry?.data as T | undefined, error: entry?.error, retry };
}

const listCache = new Map<string, { parts: (Entry | undefined)[]; answer: { data?: unknown[]; error?: string } }>();
/** Several answers of the same shape, handed over once all of them are here. */
export function useApis<T>(paths: string[]): Answer<T[]> {
  useWatched(paths);
  const key = paths.join('\n');
  const { data, error } = useSyncExternalStore(subscribe, () => {
    const parts = paths.map((p) => entries.get(p));
    const known = listCache.get(key);
    if (known && known.parts.every((p, i) => p === parts[i])) return known.answer;
    const answer = {
      data: parts.every((p) => p?.data !== undefined) ? parts.map((p) => p!.data) : undefined,
      error: parts.find((p) => p?.error)?.error,
    };
    listCache.set(key, { parts, answer });
    return answer;
  });
  const retry = useCallback(() => {
    key.split('\n').forEach((p) => entries.get(p)?.error && void load(p));
  }, [key]);
  return { data: data as T[] | undefined, error, retry };
}

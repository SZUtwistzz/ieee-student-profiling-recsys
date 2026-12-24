import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { because, getToken, send as sendRequest } from '../api';
import type { RecommendationItem } from '../types';

export type FeedbackAction = 'IMPRESSION' | 'CLICK' | 'RATE' | 'BOOKMARK' | 'APPLY' | 'DISMISS';
export type Decision = Exclude<FeedbackAction, 'IMPRESSION' | 'CLICK'>;
export type RecState = 'NEW' | 'RATED' | 'BOOKMARKED' | 'APPLIED' | 'DISMISSED';

/**
 * trg_rec_feedback_after_insert overwrites rec_result.latest_action with every new event, and
 * fn_check_privacy_access reads BOOKMARK/APPLY from it to decide which mentors count as matched.
 * A weaker event sent after a decision would erase that decision, so each state only lets these through.
 */
const ALLOWED: Record<RecState, readonly FeedbackAction[]> = {
  NEW: ['IMPRESSION', 'CLICK', 'RATE', 'BOOKMARK', 'APPLY', 'DISMISS'],
  RATED: ['BOOKMARK', 'APPLY', 'DISMISS'],
  BOOKMARKED: ['APPLY', 'DISMISS'],
  APPLIED: [],
  DISMISSED: ['BOOKMARK', 'APPLY'],
};
const AFTER: Record<Decision, RecState> = {
  RATE: 'RATED',
  BOOKMARK: 'BOOKMARKED',
  APPLY: 'APPLIED',
  DISMISS: 'DISMISSED',
};

export function recState(rec: RecommendationItem): RecState {
  if (rec.is_dismissed) return 'DISMISSED';
  if (rec.latest_action === 'APPLY') return 'APPLIED';
  if (rec.latest_action === 'BOOKMARK') return 'BOOKMARKED';
  if (rec.latest_action === 'RATE') return 'RATED';
  return 'NEW';
}

export function canSend(state: RecState, action: FeedbackAction): boolean {
  return ALLOWED[state].includes(action);
}

/** The log has no way to take an event back, so a decision waits this long before it is written. */
export const UNDO_MS = 5000;

/** The student may have decided in another window or on another device. No event relies on a list older than this. */
const FRESH_MS = 1000;

interface OpenView {
  recId: number;
  visibleMs: number;
  visibleSince: number | null;
}
interface Extra {
  rating?: number;
  dwell?: number;
}
interface Held extends Extra {
  action: Decision;
  timer: number;
}

async function post(rec: RecommendationItem, action: FeedbackAction, extra: Extra, token: string | null) {
  const res = await sendRequest<{ updated_recommendation: RecommendationItem | null }>(
    'POST',
    '/api/recommendations/feedback',
    {
      rec_id: rec.rec_id,
      target_type: rec.target_type,
      target_id: rec.target_id,
      action_type: action,
      rating_value: extra.rating ?? null,
      dwell_seconds: extra.dwell ?? null,
    },
    { keepalive: true, headers: { Authorization: `Bearer ${token}` } }
  );
  return res.updated_recommendation;
}

function dwellSeconds(view: OpenView): number {
  const running = view.visibleSince === null ? 0 : Date.now() - view.visibleSince;
  return Math.round((view.visibleMs + running) / 1000);
}

interface Listeners {
  /** Reads the list again. */
  reload: () => Promise<unknown>;
  /** One event was written and the database returned the row as it is now. */
  onUpdated: (rec: RecommendationItem) => void;
  /** A decision was written. It also changed the order of the other recommendations. */
  onDecided: (rec: RecommendationItem, action: Decision) => void;
  onFailed: (rec: RecommendationItem, action: Decision, why: string) => void;
}

/** Logs what the student really saw, read and decided: at most one impression and one click per target per visit. */
export function useRecFeedback(recs: RecommendationItem[], listeners: Listeners) {
  // A decision may still be waiting when the student signs out. It is theirs, so it keeps their token.
  const token = useRef(getToken()).current;
  const latest = useRef(new Map<number, RecommendationItem>());
  const tell = useRef(listeners);
  useEffect(() => {
    latest.current = new Map(recs.map((r) => [r.rec_id, r]));
    tell.current = listeners;
  });

  const seen = useRef(new Set<number>());
  const clicked = useRef(new Set<number>());
  const view = useRef<OpenView | null>(null);

  // One request at a time: a late impression must not land after, and overwrite, the bookmark that followed it.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const readAt = useRef(0);
  const readAgain = useCallback(async () => {
    if (Date.now() - readAt.current < FRESH_MS) return;
    await tell.current.reload();
    readAt.current = Date.now();
  }, []);
  const send = useCallback((recId: number, action: FeedbackAction, extra: Extra = {}) => {
    const job = queue.current.then(async () => {
      await readAgain();
      const rec = latest.current.get(recId);
      if (!rec || !canSend(recState(rec), action)) return;
      const updated = await post(rec, action, extra, token);
      if (updated) {
        latest.current.set(recId, updated);
        tell.current.onUpdated(updated);
      }
    });
    queue.current = job.catch(() => undefined);
    return job;
  }, [token, readAgain]);

  /** Shows what was decided elsewhere. Events that follow wait for it. */
  const catchUp = useCallback(() => {
    queue.current = queue.current.then(readAgain);
  }, [readAgain]);
  useEffect(() => {
    window.addEventListener('focus', catchUp);
    return () => window.removeEventListener('focus', catchUp);
  }, [catchUp]);

  const recordSeen = useCallback(
    (recId: number) => {
      if (seen.current.has(recId)) return;
      seen.current.add(recId);
      send(recId, 'IMPRESSION').catch(() => seen.current.delete(recId));
    },
    [send]
  );

  const recordClick = useCallback(
    (recId: number, dwell: number) => {
      if (clicked.current.has(recId)) return;
      clicked.current.add(recId);
      send(recId, 'CLICK', { dwell }).catch(() => clicked.current.delete(recId));
    },
    [send]
  );

  const closeView = useCallback(() => {
    if (!view.current) return;
    recordClick(view.current.recId, dwellSeconds(view.current));
    view.current = null;
  }, [recordClick]);

  const openView = useCallback(
    (recId: number) => {
      closeView();
      catchUp();
      recordSeen(recId);
      view.current = { recId, visibleMs: 0, visibleSince: Date.now() };
    },
    [closeView, catchUp, recordSeen]
  );

  // Decisions that are on screen but not written yet.
  const held = useRef(new Map<number, Held>());
  const [waiting, setWaiting] = useState<ReadonlyMap<number, Decision>>(new Map());
  const show = useCallback(
    () => setWaiting(new Map([...held.current].map(([recId, { action }]) => [recId, action]))),
    []
  );
  const [sending, setSending] = useState<ReadonlyMap<number, Decision>>(new Map());

  const write = useCallback(
    async (recId: number, action: Decision, extra: Extra) => {
      const rec = latest.current.get(recId);
      setSending((now) => new Map(now).set(recId, action));
      try {
        await send(recId, action, extra);
        if (rec) tell.current.onDecided(latest.current.get(recId) ?? rec, action);
      } catch (e) {
        if (rec) tell.current.onFailed(rec, action, because(e));
      } finally {
        // An application sent right after a bookmark has taken its place here, and stays.
        setSending((now) => new Map([...now].filter(([id, sent]) => id !== recId || sent !== action)));
      }
    },
    [send]
  );

  const commit = useCallback(
    (recId: number) => {
      const decision = held.current.get(recId);
      if (!decision) return;
      window.clearTimeout(decision.timer);
      held.current.delete(recId);
      // Marked as sending in the same update that ends the wait, so the row never flashes back to its old state.
      const done = write(recId, decision.action, decision);
      show();
      return done;
    },
    [write, show]
  );

  const undo = useCallback(
    (recId: number) => {
      window.clearTimeout(held.current.get(recId)?.timer);
      held.current.delete(recId);
      show();
    },
    [show]
  );

  const decide = useCallback(
    (recId: number, action: Decision, rating?: number) => {
      recordSeen(recId);
      const open = view.current?.recId === recId ? view.current : null;
      const dwell = open ? dwellSeconds(open) : undefined;
      if (dwell !== undefined) recordClick(recId, dwell);
      if (action === 'APPLY') {
        // Confirmed in a dialog, so it is written at once, after a bookmark that is still waiting.
        void commit(recId);
        return write(recId, action, { dwell });
      }
      window.clearTimeout(held.current.get(recId)?.timer);
      held.current.set(recId, { action, rating, dwell, timer: window.setTimeout(() => commit(recId), UNDO_MS) });
      show();
    },
    [recordSeen, recordClick, commit, write, show]
  );

  // Leaving for another page of the app ends the wait: write now, in order.
  useEffect(
    () => () => {
      closeView();
      held.current.forEach((_, recId) => void commit(recId));
    },
    [closeView, commit]
  );

  // Closing the browser tab leaves no time to wait for answers, so each target gets one last event, all at once.
  const leave = useCallback(() => {
    const last = new Map<number, [FeedbackAction, Extra]>();
    const open = view.current;
    if (open && !clicked.current.has(open.recId)) last.set(open.recId, ['CLICK', { dwell: dwellSeconds(open) }]);
    held.current.forEach((d, recId) => {
      window.clearTimeout(d.timer);
      last.set(recId, [d.action, d]);
    });
    last.forEach(([action, extra], recId) => {
      const rec = latest.current.get(recId);
      if (rec && canSend(recState(rec), action)) void post(rec, action, extra, token).catch(() => undefined);
    });
    view.current = null;
    held.current.clear();
  }, [token]);

  useEffect(() => {
    // Dwell only counts while this browser tab is in front.
    const onVisibility = () => {
      const v = view.current;
      if (!v) return;
      if (document.visibilityState === 'hidden' && v.visibleSince !== null) {
        v.visibleMs += Date.now() - v.visibleSince;
        v.visibleSince = null;
      } else if (document.visibilityState === 'visible' && v.visibleSince === null) {
        v.visibleSince = Date.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leave);
    };
  }, [leave]);

  /** What the student should see now: the decision that waits or is on its way, otherwise what is stored. */
  const stateOf = useCallback(
    (rec: RecommendationItem): RecState => {
      const decision = waiting.get(rec.rec_id) ?? sending.get(rec.rec_id);
      return decision ? AFTER[decision] : recState(rec);
    },
    [waiting, sending]
  );

  return { recordSeen, openView, closeView, decide, undo, stateOf, waiting, sending };
}
export type RecFeedback = ReturnType<typeof useRecFeedback>;

/** An impression is a row at least half visible for one second. Pass a new listKey when the rows change. */
export function useSeenRows(listRef: RefObject<HTMLElement>, listKey: string, onSeen: (recId: number) => void) {
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const timers = new Map<Element, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          window.clearTimeout(timers.get(target));
          if (!isIntersecting) continue;
          const recId = Number((target as HTMLElement).dataset.recId);
          timers.set(
            target,
            window.setTimeout(() => {
              if (document.visibilityState === 'visible') onSeen(recId);
            }, 1000)
          );
        }
      },
      { threshold: 0.5 }
    );
    list.querySelectorAll('[data-rec-id]').forEach((row) => observer.observe(row));
    return () => {
      observer.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [listRef, listKey, onSeen]);
}

import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { apiRequest } from '../api';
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

export function recState(rec: RecommendationItem): RecState {
  if (rec.is_dismissed) return 'DISMISSED';
  if (rec.latest_action === 'APPLY') return 'APPLIED';
  if (rec.latest_action === 'BOOKMARK') return 'BOOKMARKED';
  if (rec.latest_action === 'RATE') return 'RATED';
  return 'NEW';
}

export function canSend(rec: RecommendationItem, action: FeedbackAction): boolean {
  return ALLOWED[recState(rec)].includes(action);
}

interface OpenView {
  recId: number;
  visibleMs: number;
  visibleSince: number | null;
}

function dwellSeconds(view: OpenView): number {
  const running = view.visibleSince === null ? 0 : Date.now() - view.visibleSince;
  return Math.round((view.visibleMs + running) / 1000);
}

/** Logs what the student really saw, read and decided: at most one impression and one click per target per visit. */
export function useRecFeedback(
  recs: RecommendationItem[],
  onUpdated: (rec: RecommendationItem) => void
) {
  const latest = useRef(new Map<number, RecommendationItem>());
  useEffect(() => {
    latest.current = new Map(recs.map((r) => [r.rec_id, r]));
  }, [recs]);

  const seen = useRef(new Set<number>());
  const clicked = useRef(new Set<number>());
  const view = useRef<OpenView | null>(null);

  // One request at a time: a late impression must not land after, and overwrite, the bookmark that followed it.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const send = useCallback(
    (recId: number, action: FeedbackAction, extra: { rating?: number; dwell?: number } = {}) => {
      const job = queue.current.then(async () => {
        const rec = latest.current.get(recId);
        if (!rec || !canSend(rec, action)) return;
        const res = await apiRequest<{ updated_recommendation: RecommendationItem | null }>(
          '/api/recommendations/feedback',
          {
            method: 'POST',
            keepalive: true,
            body: JSON.stringify({
              rec_id: rec.rec_id,
              target_type: rec.target_type,
              target_id: rec.target_id,
              action_type: action,
              rating_value: extra.rating ?? null,
              dwell_seconds: extra.dwell ?? null,
            }),
          }
        );
        if (res.updated_recommendation) {
          latest.current.set(recId, res.updated_recommendation);
          onUpdated(res.updated_recommendation);
        }
      });
      queue.current = job.catch(() => undefined);
      return job;
    },
    [onUpdated]
  );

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

  const openView = useCallback(
    (recId: number) => {
      recordSeen(recId);
      view.current = { recId, visibleMs: 0, visibleSince: Date.now() };
    },
    [recordSeen]
  );

  const closeView = useCallback(() => {
    if (!view.current) return;
    recordClick(view.current.recId, dwellSeconds(view.current));
    view.current = null;
  }, [recordClick]);

  const decide = useCallback(
    (recId: number, action: Decision, rating?: number) => {
      recordSeen(recId);
      const open = view.current?.recId === recId ? view.current : null;
      const dwell = open ? dwellSeconds(open) : undefined;
      if (dwell !== undefined) recordClick(recId, dwell);
      return send(recId, action, { rating, dwell });
    },
    [recordSeen, recordClick, send]
  );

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
    window.addEventListener('pagehide', closeView);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', closeView);
    };
  }, [closeView]);

  return { recordSeen, openView, closeView, decide };
}

/** An impression is a card at least half visible for one second. Pass a new listKey when the cards change. */
export function useSeenCards(
  listRef: RefObject<HTMLElement>,
  listKey: string,
  onSeen: (recId: number) => void
) {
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
    list.querySelectorAll('[data-rec-id]').forEach((card) => observer.observe(card));
    return () => {
      observer.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [listRef, listKey, onSeen]);
}

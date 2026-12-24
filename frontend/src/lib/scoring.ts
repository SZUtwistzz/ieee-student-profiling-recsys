import type { RecommendationItem, ScoringRule, WideProfile } from '../types';

type SubScore = 'tag_match_score' | 'academic_fit_score' | 'research_comp_score' | 'feedback_pref_score';
export type Weight = 'w_tag_match' | 'w_academic_fit' | 'w_research_comp' | 'w_feedback_pref';
export const PARTS: { score: SubScore; weight: Weight; label: string; short: string }[] = [
  { score: 'tag_match_score', weight: 'w_tag_match', label: '标签契合', short: '标签' },
  { score: 'academic_fit_score', weight: 'w_academic_fit', label: '学业适配', short: '学业' },
  { score: 'research_comp_score', weight: 'w_research_comp', label: '科研竞赛', short: '科研竞赛' },
  { score: 'feedback_pref_score', weight: 'w_feedback_pref', label: '历史偏好', short: '偏好' },
];

/** The composite index in sp_refresh_student_profile_wide. */
export const ABILITIES = [
  { score: 'academic_radar_score', records: 'course_count', label: '学业', weight: 0.3 },
  { score: 'skill_radar_score', records: 'approved_tag_count', label: '技能', weight: 0.25 },
  { score: 'competition_radar_score', records: 'competition_count', label: '竞赛', weight: 0.2 },
  { score: 'research_radar_score', records: 'research_project_count', label: '科研', weight: 0.25 },
] as const satisfies readonly { score: keyof WideProfile; records: keyof WideProfile; label: string; weight: number }[];

/**
 * Splits a weighted total into its parts, to two decimals, so that the parts shown add up to the total shown.
 * Weights have three decimals and scores two, so every product is a whole number of 1/100000 and nothing drifts.
 */
export function breakDown(terms: { weight: number; score: number }[]): { total: number; parts: number[] } {
  const exact = terms.map((t) => Math.round(t.weight * 1000) * Math.round(t.score * 100));
  const total = Math.round(exact.reduce((a, b) => a + b, 0) / 1000);
  const cents = exact.map((e) => Math.floor(e / 1000));
  const byRemainder = exact.map((e, i) => ({ i, rest: e % 1000 })).sort((a, b) => b.rest - a.rest);
  for (let left = total - cents.reduce((a, b) => a + b, 0), k = 0; left > 0; left--, k++) cents[byRemainder[k].i]++;
  return { total: total / 100, parts: cents.map((c) => c / 100) };
}

export const scoreOf = (rec: RecommendationItem, rule: Pick<ScoringRule, Weight>) =>
  breakDown(PARTS.map((p) => ({ weight: rule[p.weight], score: rec[p.score] })));

/** Every opportunity named in these lists once, with the tags it asks for. Each student is scored against all of them. */
export function opportunities(recs: RecommendationItem[]) {
  const found = new Map<string, { rec: RecommendationItem; req: string[] }>();
  for (const rec of recs) {
    const key = targetKey(rec.target_type, rec.target_id);
    if (!found.has(key)) found.set(key, { rec, req: [...rec.matched_tags_json, ...rec.missing_tags_json] });
  }
  return found;
}
export const targetKey = (kind: string, id: number) => `${kind}-${id}`;

/** How many opportunities ask for each tag. */
export function demandOf(recs: RecommendationItem[]): Map<string, number> {
  const count = new Map<string, number>();
  for (const { req } of opportunities(recs).values()) for (const name of req) count.set(name, (count.get(name) ?? 0) + 1);
  return count;
}

export interface Ranked {
  rec: RecommendationItem;
  total: number;
  rank: number;
}
/** What sp_compute_recommendations would store with these weights: same total, same order. */
export function rankWith(recs: RecommendationItem[], rule: Pick<ScoringRule, Weight>): Ranked[] {
  return recs
    .map((rec) => ({ rec, total: scoreOf(rec, rule).total, rank: 0 }))
    .sort((a, b) => a.rec.is_dismissed - b.rec.is_dismissed || b.total - a.total || a.rec.target_id - b.rec.target_id)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

/**
 * Sets one weight and lets the others share what is left in the proportions they had at the start of the move,
 * so four whole percentages always add up to 100 and moving back restores the old values.
 */
export function shareOut(start: number[], moved: number, value: number): number[] {
  const others = start.map((w, i) => (i === moved ? 0 : w));
  const had = others.reduce((a, b) => a + b, 0);
  const left = 100 - value;
  const exact = others.map((w, i) => (i === moved ? value : had ? (w / had) * left : left / (start.length - 1)));
  const whole = exact.map(Math.floor);
  const byRemainder = exact.map((e, i) => ({ i, rest: e - whole[i] })).sort((a, b) => b.rest - a.rest);
  for (let missing = 100 - whole.reduce((a, b) => a + b, 0), k = 0; missing > 0; missing--, k++) whole[byRemainder[k].i]++;
  return whole;
}

import type { MentorBrief, PrivacyPolicy, RecommendationItem, ResearchRecord } from '../types';

export type AllowField = 'allow_gpa_grades' | 'allow_skill_tags' | 'allow_competition' | 'allow_research' | 'allow_contact';
export const MODULES: { code: string; field: AllowField; label: string }[] = [
  { code: 'GPA_GRADES', field: 'allow_gpa_grades', label: '成绩与 GPA' },
  { code: 'SKILL_TAGS', field: 'allow_skill_tags', label: '能力标签' },
  { code: 'COMPETITION', field: 'allow_competition', label: '竞赛经历' },
  { code: 'RESEARCH', field: 'allow_research', label: '科研经历' },
  { code: 'CONTACT', field: 'allow_contact', label: '联系方式' },
];
/** Names the parts in a stored list such as "GPA_GRADES,CONTACT". BASIC is always visible, so it is left out. */
export function moduleNames(codes: string | string[]): string {
  const list = typeof codes === 'string' ? codes.split(',') : codes;
  return MODULES.filter((m) => list.includes(m.code))
    .map((m) => m.label)
    .join('、');
}

export const AUDIENCE: Record<PrivacyPolicy['audience_type'], string> = {
  SPECIFIC_MENTOR: '指定导师',
  MATCHED_MENTORS: '已匹配导师',
  ALL_MENTORS: '全部导师',
  PEERS: '同班同学',
};
const ORDER = ['SPECIFIC_MENTOR', 'MATCHED_MENTORS', 'ALL_MENTORS'];

/** fn_check_privacy_access counts a mentor as matched after a shared project, a top-two rank, a bookmark or an application. */
export function isMatched(mentor: MentorBrief, recs: RecommendationItem[], research: ResearchRecord[]): boolean {
  return (
    research.some((r) => r.mentor_name === mentor.full_name) ||
    recs.some(
      (r) =>
        r.target_type === 'MENTOR' &&
        r.target_id === mentor.mentor_id &&
        (r.rank_no <= 2 || r.latest_action === 'BOOKMARK' || r.latest_action === 'APPLY')
    )
  );
}

export function inForce(policy: PrivacyPolicy, now: string): boolean {
  return Boolean(policy.is_active) && policy.valid_from <= now && policy.valid_until >= now;
}
/** The one policy that decides what this mentor sees, chosen the way fn_check_privacy_access chooses it. */
export function governing(policies: PrivacyPolicy[], mentor: MentorBrief, matched: boolean, now: string) {
  return policies
    .filter(
      (p) =>
        inForce(p, now) &&
        (p.audience_type === 'ALL_MENTORS' ||
          (p.audience_type === 'MATCHED_MENTORS' && matched) ||
          (p.audience_type === 'SPECIFIC_MENTOR' && p.specific_mentor_id === mentor.mentor_id))
    )
    .sort(
      (a, b) =>
        ORDER.indexOf(a.audience_type) - ORDER.indexOf(b.audience_type) || b.updated_at.localeCompare(a.updated_at)
    )[0];
}

/** Names what a policy lets its audience see. Empty when there is no policy or it opens nothing. */
export const seenModules = (policy?: PrivacyPolicy) =>
  MODULES.filter((m) => policy?.[m.field])
    .map((m) => m.label)
    .join('、');

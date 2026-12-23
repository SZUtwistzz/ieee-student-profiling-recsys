// PROTOTYPE. Loads what the admin endpoints return and turns it into the numbers all three variants show.
import type { ProfileSnapshot, RecommendationItem, ScoringRule, TagCatalogItem, WideProfile } from '../src/types';

export type Kind = RecommendationItem['target_type'];
export const KINDS: Kind[] = ['MENTOR', 'PROJECT', 'COMPETITION'];
export const KIND_LABEL: Record<Kind, string> = { MENTOR: '导师', PROJECT: '课题', COMPETITION: '竞赛' };

export interface TermScore {
  termId: number;
  term: string;
  value: number;
}
export interface Student {
  id: number;
  name: string;
  track: string;
  grade: number;
  gpa: number;
  overall: number;
  academic: number;
  skill: number;
  /** null means there is no record behind the score, which the API reports as 0. */
  competition: number | null;
  research: number | null;
  tags: string[];
  pending: string[];
  dirty: boolean;
  terms: TermScore[];
  recs: Map<string, RecommendationItem>;
}
export interface Target {
  key: string;
  kind: Kind;
  name: string;
  subtitle: string;
  req: string[];
  seen: number;
  opened: number;
  saved: number;
  applied: number;
}
export interface Pending {
  id: number;
  studentId: number;
  studentName: string;
  tag: string;
  level: number;
  evidence: string;
}
export interface Visit {
  id: number;
  studentId: number;
  studentName: string;
  viewer: string;
  shown: string[];
  hidden: string[];
  at: string;
}
export interface Board {
  students: Student[];
  targets: Target[];
  tags: { name: string; category: string }[];
  pending: Pending[];
  visits: Visit[];
  /** The log endpoint returns the latest 60 at most, so with a full page the count is not a total. */
  visitsCut: boolean;
  /** Student ids whose stored profile differs from the live view. */
  mismatched: Set<number>;
  usage: { seen: number; opened: number; saved: number; applied: number; dismissed: number; rated: number };
  weights: Map<Kind, ScoringRule>;
  refreshedAt: string;
}

const OWN_TOKEN = 'prototype_admin_token';
export class NeedsAdmin extends Error {}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const token = sessionStorage.getItem(OWN_TOKEN) ?? localStorage.getItem('ieee_recsys_token') ?? '';
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 || res.status === 403) throw new NeedsAdmin();
  if (!res.ok) throw new Error(`${path} 返回了 ${res.status}`);
  return res.json();
}

/** The login page's demo admin. Kept in sessionStorage so whoever is signed in to the app stays signed in. */
export async function signInAsAdmin() {
  const { access_token } = await call<{ access_token: string }>('/api/auth/login', {
    username: 'admin',
    password: 'Ieee2026!',
  });
  sessionStorage.setItem(OWN_TOKEN, access_token);
}

const SEASON: Record<string, string> = { SPRING: '春', SUMMER: '夏', FALL: '秋' };
const termName = (code: string) => code.replace(/^(\d{4})-(\w+)$/, (_, y, s) => `${y} ${SEASON[s] ?? s}`);
const targetKey = (kind: string, id: number) => `${kind}:${id}`;

/** One score per term. A term can hold several snapshots, so the latest one stands for it. */
function perTerm(snapshots: ProfileSnapshot[]): TermScore[] {
  const last = new Map<number, ProfileSnapshot>();
  for (const s of [...snapshots].sort((a, b) => a.snapshot_id - b.snapshot_id)) last.set(s.term_id, s);
  return [...last.values()]
    .sort((a, b) => a.term_id - b.term_id)
    .map((s) => ({ termId: s.term_id, term: termName(s.term_code), value: s.overall_index_score }));
}

export async function loadBoard(): Promise<Board> {
  const [{ students: wide }, reviews, funnel, observatory, access, catalog] = await Promise.all([
    call<{ students: WideProfile[] }>('/api/profiles/students'),
    call<{ pending: any[] }>('/api/tags/reviews/pending'),
    call<{ summary: any; funnel: any[] }>('/api/recommendations/funnel'),
    call<{ wide_vs_realtime: any[] }>('/api/observatory/summary'),
    call<{ access_logs: any[] }>('/api/privacy/access-logs'),
    call<{ tags: TagCatalogItem[] }>('/api/tags/catalog'),
  ]);
  const detail = await Promise.all(
    wide.map((s) =>
      Promise.all([
        call<{ recommendations: RecommendationItem[]; active_rules: ScoringRule[] }>(
          `/api/recommendations/student/${s.student_id}`
        ),
        call<{ snapshots: ProfileSnapshot[] }>(`/api/profiles/snapshots/${s.student_id}`),
      ])
    )
  );

  const pending: Pending[] = reviews.pending.map((p) => ({
    id: p.student_tag_id,
    studentId: p.student_id,
    studentName: p.student_name,
    tag: p.tag_name,
    level: p.proficiency,
    evidence: p.evidence_text,
  }));

  const students = wide.map(
    (s, i): Student => ({
      id: s.student_id,
      name: s.full_name,
      track: s.major_track.split('与')[0],
      grade: s.grade_year,
      gpa: s.gpa!,
      overall: s.overall_index_score,
      academic: s.academic_radar_score!,
      skill: s.skill_radar_score!,
      competition: s.competition_count ? s.competition_radar_score : null,
      research: s.research_project_count ? s.research_radar_score : null,
      tags: s.approved_tags_json.map((t) => t.tag_name),
      pending: pending.filter((p) => p.studentId === s.student_id).map((p) => p.tag),
      dirty: Boolean(s.is_dirty),
      terms: perTerm(detail[i][1].snapshots),
      recs: new Map(detail[i][0].recommendations.map((r) => [targetKey(r.target_type, r.target_id), r])),
    })
  );

  const used = new Map(funnel.funnel.map((f) => [targetKey(f.target_type, f.target_id), f]));
  // Every student is scored against every opportunity, so one student's list already covers all of them.
  const targets = detail[0][0].recommendations
    .map((r): Target => {
      const key = targetKey(r.target_type, r.target_id);
      const u = used.get(key);
      return {
        key,
        kind: r.target_type,
        name: r.target_name,
        subtitle: r.target_subtitle,
        req: [...r.matched_tags_json, ...r.missing_tags_json],
        seen: u?.impression_cnt ?? 0,
        opened: u?.click_cnt ?? 0,
        saved: u?.bookmark_cnt ?? 0,
        applied: u?.apply_cnt ?? 0,
      };
    })
    .sort((a, b) => a.key.localeCompare(b.key, 'en', { numeric: true }))
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));

  return {
    students: students.sort((a, b) => b.overall - a.overall),
    targets,
    tags: catalog.tags.map((t) => ({ name: t.tag_name, category: t.category_name.replace('标签', '') })),
    pending,
    visits: access.access_logs.map((v) => ({
      id: v.access_log_id,
      studentId: v.student_id,
      studentName: v.student_name,
      viewer: v.viewer_name.replace(/\(.*\)/, '').trim(),
      shown: v.accessed_modules.split(',').filter(Boolean),
      hidden: v.denied_modules.split(',').filter(Boolean),
      at: v.accessed_at.slice(0, 16),
    })),
    visitsCut: access.access_logs.length >= 60,
    mismatched: new Set(
      observatory.wide_vs_realtime
        .filter((r) => r.wide_gpa !== r.realtime_gpa || r.wide_approved_tags !== r.realtime_approved_tags)
        .map((r) => r.student_id)
    ),
    usage: {
      seen: funnel.summary.impressions ?? 0,
      opened: funnel.summary.clicks ?? 0,
      saved: funnel.summary.bookmarks ?? 0,
      applied: funnel.summary.applies ?? 0,
      dismissed: funnel.summary.dismisses ?? 0,
      rated: funnel.funnel.reduce((n, f) => n + f.rating_cnt, 0),
    },
    weights: new Map(detail[0][0].active_rules.map((r) => [r.target_type, r])),
    refreshedAt: last(wide.map((s) => s.last_refreshed_at).sort())?.slice(0, 16) ?? '',
  };
}

// ---------- metrics ----------

export interface Filter {
  track: string;
  grade: number;
  gpa: number;
}
export const filterStudents = (students: Student[], f: Filter) =>
  students.filter((s) => (!f.track || s.track === f.track) && (!f.grade || s.grade === f.grade) && s.gpa >= f.gpa);

export interface TagRow {
  name: string;
  category: string;
  need: Target[];
  have: Student[];
  waiting: Student[];
  needShare: number;
  haveShare: number;
  /** Share of opportunities that ask for the tag minus share of students who hold it. */
  gap: number;
}
export function tagRows(board: Board, students: Student[]): TagRow[] {
  return board.tags
    .map(({ name, category }) => {
      const need = board.targets.filter((t) => t.req.includes(name));
      const have = students.filter((s) => s.tags.includes(name));
      const needShare = need.length / board.targets.length;
      const haveShare = students.length ? have.length / students.length : 0;
      const waiting = students.filter((s) => s.pending.includes(name));
      return { name, category, need, have, waiting, needShare, haveShare, gap: needShare - haveShare };
    })
    .sort((a, b) => b.gap - a.gap || b.need.length - a.need.length);
}

export const last = <T,>(xs: T[]): T | undefined => xs[xs.length - 1];
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Growth is only comparable within one group of people: those who share the same, longest run of terms. */
export function growth(students: Student[]) {
  const termIds = [...new Set(students.flatMap((s) => s.terms.map((t) => t.termId)))].sort((a, b) => a - b);
  const terms = termIds.map((id) => {
    const here = students.flatMap((s) => s.terms.filter((t) => t.termId === id));
    return { id, name: here[0].term, n: here.length, mean: mean(here.map((t) => t.value)) };
  });
  const groups = new Map<string, Student[]>();
  for (const s of students) {
    const key = s.terms.map((t) => t.termId).join();
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const cohort =
    [...groups.values()]
      .filter(([s]) => s.terms.length > 1)
      .sort((a, b) => b[0].terms.length - a[0].terms.length || b.length - a.length)[0] ?? [];
  const run = cohort[0]?.terms.map((_, i) => mean(cohort.map((s) => s.terms[i].value))) ?? [];
  return { terms, cohort, run };
}

/** Best live recommendation of a student, or best student for an opportunity. */
export const bestTarget = (s: Student, targets: Target[]) =>
  targets
    .filter((t) => !s.recs.get(t.key)!.is_dismissed)
    .reduce((a, b) => (s.recs.get(b.key)!.total_score > s.recs.get(a.key)!.total_score ? b : a));
export const bestStudent = (t: Target, students: Student[]) =>
  students.length
    ? students.reduce((a, b) => (b.recs.get(t.key)!.total_score > a.recs.get(t.key)!.total_score ? b : a))
    : undefined;

/** Pending tags, the ones that would close the widest gap first. */
export function reviewQueue(board: Board, students: Student[], rows: TagRow[]) {
  const row = new Map(rows.map((r) => [r.name, r]));
  return board.pending
    .filter((p) => students.some((s) => s.id === p.studentId))
    .map((p) => ({ ...p, row: row.get(p.tag)! }))
    .sort((a, b) => b.row.gap - a.row.gap || b.row.need.length - a.row.need.length);
}

// ---------- sentences, all computed ----------

/** One decimal, rounded the way MySQL rounds a DECIMAL. toFixed alone turns 78.85 into 78.8. */
export const f1 = (n: number) => ((Math.sign(n) * Math.round(Math.abs(n) * 10 + 1e-9)) / 10).toFixed(1);

export function gapTitle(rows: TagRow[], opportunities: number, students: number) {
  const [top] = rows;
  if (top.gap <= 0) return `这 ${students} 名学生具备每个标签的比例，都不低于机会的要求`;
  const have = top.have.length ? `只有 ${top.have.length} 名具备` : '还没有人具备';
  return `${opportunities} 个科研机会里有 ${top.need.length} 个要求${top.name}，${students} 名学生里${have}`;
}
export function spreadTitle(students: Student[]) {
  if (students.length === 1) return `${students[0].name}的综合指数是 ${f1(students[0].overall)}`;
  const grades = [...new Set(students.map((s) => s.grade))].sort();
  const range = (g: number) => students.filter((s) => s.grade === g).map((s) => s.overall);
  if (grades.length === 2) {
    const [older, younger] = grades.map(range);
    if (Math.min(...older) > Math.max(...younger))
      return `${grades[0]} 级 ${older.length} 人的综合指数都高于 ${grades[1]} 级，最低 ${f1(Math.min(...older))}，${grades[1]} 级最高 ${f1(Math.max(...younger))}`;
  }
  const all = students.map((s) => s.overall);
  return `${students.length} 名学生的综合指数从 ${f1(Math.min(...all))} 到 ${f1(Math.max(...all))}`;
}
export function growthTitle({ cohort, run }: ReturnType<typeof growth>) {
  if (!cohort.length) return '每人最多只有一期快照，还看不出变化';
  const [from, to] = [run[0], last(run)!];
  const who = cohort.length === 1 ? cohort[0].name : `同样 ${cohort.length} 名学生`;
  return `${who}的综合指数，${cohort.length === 1 ? '' : '平均'}从 ${f1(from)} ${to >= from ? '升' : '降'}到 ${f1(to)}`;
}
export const usageTitle = (u: Board['usage']) => `推荐被看到 ${u.seen} 次，收到 ${u.applied} 次申请`;
export function todoTitle(pending: number, dirty: number) {
  const tags = pending ? `${pending} 个标签等审核` : '没有标签等审核';
  return `${tags}，${dirty ? `${dirty} 份画像待刷新` : '画像都是最新的'}`;
}
export function trustTitle(students: Student[], mismatched: Set<number>) {
  const bad = students.filter((s) => mismatched.has(s.id)).length;
  return bad ? `${bad} 份画像和实时视图对不上` : `${students.length} 份画像都和实时视图一致`;
}
export function visitTitle(visits: Visit[], cut: boolean) {
  if (!visits.length) return cut ? '最近没有人查看这些画像' : '还没有人查看过画像';
  const hidden = visits.filter((v) => v.hidden.length).length;
  return `画像${cut ? '最近' : ''}被查看 ${visits.length} 次，${hidden ? `${hidden} 次隐藏了部分内容` : '内容全部可见'}`;
}

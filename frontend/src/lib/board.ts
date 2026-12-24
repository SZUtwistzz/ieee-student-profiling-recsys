import { useMemo } from 'react';
import type {
  AccessLog,
  Funnel,
  Observatory,
  PendingTag,
  ProfileSnapshot,
  RecommendationItem,
  ReviewLog,
  ScoringRule,
  TagCatalogItem,
  TargetType,
  WideProfile,
} from '../types';
import { f1, last, personName, sum, termName } from './format';
import { needsReview } from './labels';
import { PATH } from './paths';
import { opportunities, targetKey } from './scoring';
import { useApi, useApis } from './store';

/** The order of the opportunities on the board. */
export const COLUMN: TargetType[] = ['MENTOR', 'PROJECT', 'COMPETITION'];

export interface TermScore {
  termId: number;
  term: string;
  value: number;
}
export interface Student {
  id: number;
  no: string;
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
  /** Tags that wait for a review. */
  waiting: string[];
  dirty: boolean;
  version: number;
  refreshedAt: string;
  /** One score per term, oldest first. */
  terms: TermScore[];
  recs: Map<string, RecommendationItem>;
}
export interface Target {
  key: string;
  kind: TargetType;
  name: string;
  req: string[];
}
export interface Board {
  students: Student[];
  targets: Target[];
  tags: { name: string; category: string }[];
  weights: Map<TargetType, ScoringRule>;
  refreshedAt: string;
}

/** A term can hold several snapshots, so the latest one stands for it. */
function perTerm(snapshots: ProfileSnapshot[]): TermScore[] {
  const latest = new Map<number, ProfileSnapshot>();
  for (const s of [...snapshots].sort((a, b) => a.snapshot_id - b.snapshot_id)) latest.set(s.term_id, s);
  return [...latest.values()]
    .sort((a, b) => a.term_id - b.term_id)
    .map((s) => ({ termId: s.term_id, term: termName(s.term_code), value: s.overall_index_score }));
}

interface RecAnswer {
  recommendations: RecommendationItem[];
  active_rules: ScoringRule[];
}

/**
 * Reads what the board shows. The picture needs the students, their recommendations and the tag catalog.
 * Everything else arrives on its own and can fail on its own.
 */
export function useBoard() {
  const wide = useApi<{ students: WideProfile[] }>(PATH.students);
  const ids = useMemo(() => wide.data?.students.map((s) => s.student_id) ?? [], [wide.data]);
  const recs = useApis<RecAnswer>(ids.map(PATH.recommendations));
  const catalog = useApi<{ tags: TagCatalogItem[] }>(PATH.catalog);

  const shots = useApis<{ snapshots: ProfileSnapshot[] }>(ids.map(PATH.snapshots));
  const reviews = useApi<{ pending: PendingTag[]; history: ReviewLog[] }>(PATH.reviews);
  const funnel = useApi<Funnel>(PATH.funnel);
  const observatory = useApi<Observatory>(PATH.observatory);
  const visits = useApi<{ access_logs: AccessLog[] }>(PATH.visits);

  const board = useMemo((): Board | undefined => {
    if (!wide.data || !recs.data || recs.data.length !== wide.data.students.length || !catalog.data) return;
    const all = recs.data;
    const students = wide.data.students.map(
      (s, i): Student => ({
        id: s.student_id,
        no: s.student_no,
        name: s.full_name,
        track: s.major_track.split('与')[0],
        grade: s.grade_year,
        // Only mentors get masked values. This list is read by the administrator.
        gpa: s.gpa!,
        overall: s.overall_index_score!,
        academic: s.academic_radar_score!,
        skill: s.skill_radar_score!,
        competition: s.competition_count ? s.competition_radar_score : null,
        research: s.research_project_count ? s.research_radar_score : null,
        tags: s.approved_tags_json.map((t) => t.tag_name),
        waiting: (reviews.data?.pending ?? []).filter((p) => needsReview(p) && p.student_id === s.student_id).map((p) => p.tag_name),
        dirty: Boolean(s.is_dirty),
        version: s.version_no,
        refreshedAt: s.last_refreshed_at,
        terms: perTerm(shots.data?.[i]?.snapshots ?? []),
        recs: new Map(all[i].recommendations.map((r) => [targetKey(r.target_type, r.target_id), r])),
      })
    );
    const targets = [...opportunities(all.flatMap((r) => r.recommendations))]
      .map(([key, { rec, req }]): Target & { id: number } => ({ id: rec.target_id, key, kind: rec.target_type, name: rec.target_name, req }))
      .sort((a, b) => COLUMN.indexOf(a.kind) - COLUMN.indexOf(b.kind) || a.id - b.id);
    return {
      students: students.sort((a, b) => b.overall - a.overall),
      targets,
      tags: catalog.data.tags.map((t) => ({ name: t.tag_name, category: t.category_name })),
      weights: new Map(all[0]?.active_rules.map((r) => [r.target_type, r])),
      refreshedAt: last(students.map((s) => s.refreshedAt).sort()) ?? '',
    };
  }, [wide.data, recs.data, catalog.data, reviews.data, shots.data]);

  return {
    board,
    error: wide.error ?? recs.error ?? catalog.error,
    retry: () => [wide, recs, catalog].forEach((a) => a.error && a.retry()),
    shots,
    reviews,
    funnel,
    observatory,
    visits,
  };
}

// ---------- numbers ----------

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
      const waiting = students.filter((s) => s.waiting.includes(name));
      const needShare = need.length / Math.max(1, board.targets.length);
      const haveShare = have.length / students.length;
      return { name, category, need, have, waiting, needShare, haveShare, gap: needShare - haveShare };
    })
    .sort((a, b) => b.gap - a.gap || b.need.length - a.need.length);
}

const mean = (xs: number[]) => sum(xs) / xs.length;
/** Growth is only comparable within one group of people: those who share the same, longest run of terms. */
export function cohortGrowth(students: Student[]) {
  const groups = new Map<string, Student[]>();
  for (const s of students) {
    const run = s.terms.map((t) => t.termId).join();
    groups.set(run, [...(groups.get(run) ?? []), s]);
  }
  const cohort =
    [...groups.values()]
      .filter(([s]) => s.terms.length > 1)
      .sort((a, b) => b[0].terms.length - a[0].terms.length || b.length - a.length)[0] ?? [];
  return { cohort, run: cohort[0]?.terms.map((_, i) => mean(cohort.map((s) => s.terms[i].value))) ?? [] };
}

/** The first of the highest. A student who was never scored has no match with anything. */
function best<T>(items: T[], rec: (item: T) => RecommendationItem | undefined): T | undefined {
  let top: T | undefined;
  for (const item of items) if (rec(item) && (!top || rec(item)!.total_score > rec(top)!.total_score)) top = item;
  return top;
}
/** The best live recommendation of a student, and the best student for an opportunity. */
export const bestTarget = (s: Student, targets: Target[]) =>
  best(targets, (t) => (s.recs.get(t.key)?.is_dismissed ? undefined : s.recs.get(t.key)));
export const bestStudent = (t: Target, students: Student[]) => best(students, (s) => s.recs.get(t.key));

/** Waiting tags in the order of the picture, so the one that would close the widest gap comes first. */
export function reviewOrder(pending: PendingTag[], rows: TagRow[]) {
  return rows.flatMap((row) =>
    pending
      .filter((p) => p.tag_name === row.name && row.waiting.some((s) => s.id === p.student_id))
      .map((p) => ({ ...p, row }))
  );
}

// ---------- sentences, all computed ----------

export function gapTitle(rows: TagRow[]) {
  const [top] = rows;
  if (top.gap <= 0) return '每个标签具备的比例，都不低于机会的要求';
  const have = top.have.length ? `只有 ${top.have.length} 名学生具备` : '还没有学生具备';
  return `缺口最大的是${top.name}，${top.need.length} 个机会要求，${have}`;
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
export function growthTitle({ cohort, run }: ReturnType<typeof cohortGrowth>) {
  if (!cohort.length) return '每人最多一期快照，还看不出变化';
  const [from, to] = [run[0], last(run)!];
  const who = cohort.length === 1 ? `${cohort[0].name}的综合指数，` : `同样 ${cohort.length} 名学生的综合指数，平均`;
  return `${who}从 ${f1(from)} ${to >= from ? '升' : '降'}到 ${f1(to)}`;
}
export function todoTitle(waiting: number, dirty: number) {
  return `${waiting ? `${waiting} 个标签等审核` : '没有标签等审核'}，${dirty ? `${dirty} 份画像待刷新` : '画像都是最新的'}`;
}

export type WideCheck = Observatory['wide_vs_realtime'][number];
export const agrees = (r: WideCheck) => r.wide_gpa === r.realtime_gpa && r.wide_approved_tags === r.realtime_approved_tags;
export function trustTitle(checks: WideCheck[]) {
  const off = checks.filter((r) => !agrees(r)).length;
  return off ? `${off} 份画像和实时视图对不上` : `${checks.length} 份画像都和实时视图一致`;
}

/** The administrator's log holds the latest 60 rows at most, so a full page is not a total. */
export const LOG_LIMIT = 60;
export function visitTitle(visits: AccessLog[], cut: boolean) {
  if (!visits.length) return cut ? '最近没有人查看这些画像' : '还没有人查看过这些画像';
  const masked = visits.filter((v) => v.denied_modules).length;
  return `画像${cut ? '最近' : ''}被查看 ${visits.length} 次，${masked ? `${masked} 次隐藏了部分内容` : '内容全部可见'}`;
}
export const viewer = (v: AccessLog) => personName(v.viewer_name);

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Drawer } from '../../components/Dialog';
import { ProfileDrawer } from '../../components/ProfileDrawer';
import { Rod } from '../../components/Score';
import { Bones, BoneRows, Button, Choices, cx, Empty, Failed, Say, Title } from '../../components/ui';
import { closeOver, openOver, setQuery, useAddress } from '../../lib/address';
import { f1, f2, pct } from '../../lib/format';
import { PATH } from '../../lib/paths';
import { useApi } from '../../lib/store';
import { useRoomy } from '../../lib/useMedia';
import type { Candidate, ListedStudent, MentorOverview, ScoringRule } from '../../types';

const PAGE = '候选学生';
const MOST = 3;

/** A candidate without anything that the student keeps from this mentor. null reads as 未开放. */
interface Person {
  id: number;
  name: string;
  about: string;
  total: number;
  tags: string[] | null;
  scores: (number | null)[];
  gpa: number | null;
  action?: string;
}
const ACTION: Record<string, string> = { APPLY: '已申请', BOOKMARK: '已收藏你' };

/**
 * The candidate list carries the sub-scores of every student. Each one is worked out from a part of the profile,
 * so a hidden part could be read back from its score. The permissions come with the student list.
 */
function open(c: Candidate, may: ListedStudent | undefined): Person {
  const see = (...parts: (keyof ListedStudent)[]) => parts.every((part) => may?.[part]);
  const tags = see('can_view_tags');
  return {
    id: c.student_id,
    name: c.full_name,
    about: `${c.major_track}，${c.grade_year} 级`,
    total: c.total_score,
    tags: tags ? c.matched_tags_json : null,
    scores: [tags ? c.tag_match_score : null, see('can_view_gpa') ? c.academic_fit_score : null, tags && see('can_view_research') ? c.research_comp_score : null],
    gpa: see('can_view_gpa') ? c.visible_gpa : null,
    action: ACTION[c.latest_action],
  };
}

export function Candidates() {
  const { query } = useAddress();
  const roomy = useRoomy();
  const overview = useApi<MentorOverview>(PATH.mentor);
  const list = useApi<{ students: ListedStudent[] }>(PATH.students);
  const rules = useApi<{ rules: ScoringRule[] }>(PATH.rules);
  const people = useMemo(() => {
    const may = new Map(list.data?.students.map((s) => [s.student_id, s]));
    return overview.data?.matched_candidates.map((c) => open(c, may.get(c.student_id))) ?? [];
  }, [overview.data, list.data]);
  const everyone = useMemo(() => [...(list.data?.students ?? [])].sort((a, b) => a.student_no.localeCompare(b.student_no)), [list.data]);

  const all = query.get('scope') === 'all';
  const asked = (query.get('compare') ?? '').split(',').map(Number);
  const picked = people.filter((p) => asked.includes(p.id)).slice(0, MOST);
  const compare = (ids: number[]) => setQuery({ compare: ids.join() }, 'replace');
  const opened = query.get('open');
  const reading = Number(opened);

  // Closing the drawer goes back to the address under it. Whoever was dropped in the drawer stays dropped.
  const comparing = opened === 'compare' && people.length > 0;
  const ids = picked.map((p) => p.id).join();
  const kept = useRef<string>();
  useEffect(() => {
    if (comparing) kept.current = ids;
    else if (kept.current !== undefined) {
      setQuery({ compare: kept.current }, 'replace');
      kept.current = undefined;
    }
  }, [comparing, ids]);

  const answers = [overview, list, rules];
  if (!overview.data || !list.data || !rules.data) {
    const error = answers.find((a) => a.error)?.error;
    return (
      <Page>
        <Title page={PAGE} />
        <div className="mt-8">
          {error ? (
            <Failed what="候选学生" why={error} retry={() => answers.forEach((a) => a.error && a.retry())} />
          ) : (
            <Bones>
              <BoneRows rows={9} height={66} />
            </Bones>
          )}
        </div>
      </Page>
    );
  }

  const { mentor, mentor_tags: needs } = overview.data;
  const rule = rules.data.rules.find((r) => r.target_type === 'MENTOR');
  const top = people.slice(0, MOST).map((p) => p.id);
  const comparison = (
    <Compare
      {...{ people: picked, needs, rule }}
      onDrop={(id) => {
        compare(picked.filter((p) => p.id !== id).map((p) => p.id));
        if (comparing && picked.length === 1) closeOver('open');
      }}
    />
  );
  return (
    <Page>
      <Title page={PAGE}>
        <Say>
          {all
            ? `班里 ${everyone.length} 名学生，${people.length} 名在你的候选名单里`
            : people.length
              ? `${people.length} 名候选学生，${people[0].name}和你的要求最接近`
              : '还没有候选学生'}
        </Say>
      </Title>
      <p className="mt-2 max-w-[820px] text-ink-2">
        {mentor.lab_name}，{mentor.research_direction}。名额 {mentor.max_mentee_quota} 人，已带 {mentor.current_mentee_count} 人，建议 GPA 不低于{' '}
        {f2(mentor.min_gpa_req)}。
      </p>
      <div className="mt-5">
        <Choices
          label="名单"
          value={all ? 'all' : 'matched'}
          onPick={(scope) => setQuery({ scope: scope === 'all' ? 'all' : null })}
          options={[
            { value: 'matched', label: '高匹配' },
            { value: 'all', label: '全部学生' },
          ]}
        />
      </div>

      {all ? (
        <Everyone students={everyone} people={people} />
      ) : (
        <div className="mt-4 grid items-start gap-x-12 lg:grid-cols-[minmax(0,1fr)_430px]">
          <div>
            {people.length ? (
              <>
                {!roomy && people.length > 1 && (
                  <div className="sticky top-0 z-10 flex min-h-[61px] items-center gap-2 border-b border-line-2 bg-paper py-2">
                    <span className="mr-auto text-13 text-ink-2">
                      {picked.length ? `已选 ${picked.length} 名${picked.length === 1 ? '，再选一名就能比较' : ''}` : `勾选 2 到 ${MOST} 名学生并排比较`}
                    </span>
                    {picked.length > 0 && (
                      <Button look="quiet" onClick={() => compare([])}>
                        清空
                      </Button>
                    )}
                    {picked.length !== 1 && (
                      <Button
                        look={picked.length ? 'main' : undefined}
                        onClick={() => {
                          if (!picked.length) compare(top);
                          openOver({ open: 'compare' });
                        }}
                      >
                        {picked.length ? '并排比较' : `比较前 ${top.length} 名`}
                      </Button>
                    )}
                  </div>
                )}
                <ol className={cx('border-line-2', roomy && 'border-t')}>
                  {people.map((p) => (
                    <Row
                      key={p.id}
                      {...{ p, needs }}
                      on={picked.includes(p)}
                      full={picked.length >= MOST}
                      onTick={(on) => compare(on ? [...picked.map((x) => x.id), p.id] : picked.filter((x) => x !== p).map((x) => x.id))}
                    />
                  ))}
                </ol>
                <p className="source mt-3">
                  来自 /api/mentor/overview（rec_result），最多 10 名，不含把你标为不感兴趣的学生。没有向你开放的部分不显示，权限来自
                  fn_check_privacy_access。
                </p>
              </>
            ) : (
              <Empty title="还没有学生进入候选">学生的推荐重算以后，匹配分最高的 10 名会出现在这里。</Empty>
            )}
          </div>
          {roomy && (
            <aside className="sticky top-7 max-h-[calc(100dvh-56px)] overflow-y-auto" aria-label="并排比较">
              <h2 tabIndex={-1} className="mb-2 text-20">
                <Say>{lead(picked, rule)}</Say>
              </h2>
              {picked.length ? comparison : <Start people={people} needs={needs} onTop={() => compare(top)} />}
            </aside>
          )}
        </div>
      )}

      {comparing && !roomy && picked.length > 0 && (
        <Drawer title={lead(picked, rule)} onClose={() => closeOver('open')}>
          {comparison}
        </Drawer>
      )}
      {reading > 0 && <ProfileDrawer id={reading} name={everyone.find((s) => s.student_id === reading)?.full_name} onClose={() => closeOver('open')} />}
    </Page>
  );
}

const Page = ({ children }: { children: ReactNode }) => <div className="mx-auto max-w-[1180px]">{children}</div>;

const Read = ({ id, name }: { id: number; name: string }) => (
  <button type="button" className="link min-h-[--hit] whitespace-nowrap text-13" onClick={() => openOver({ open: id })}>
    查看画像<span className="sr-only">，{name}</span>
  </button>
);

function hits(tags: string[] | null, needs: MentorOverview['mentor_tags']): string {
  if (!tags) return '能力标签未开放';
  if (!needs.length) return '';
  const missing = needs.filter((n) => !tags.includes(n.tag_name)).map((n) => n.tag_name);
  const hit = `命中 ${needs.length - missing.length}/${needs.length}`;
  // Naming the gap helps while it is small. After that the comparison shows it.
  return missing.length && missing.length <= 2 ? `${hit}，缺${missing.join('、')}` : hit;
}

function Row(r: { p: Person; needs: MentorOverview['mentor_tags']; on: boolean; full: boolean; onTick: (on: boolean) => void }) {
  const { p } = r;
  return (
    <li
      className={cx(
        'grid grid-cols-[var(--hit)_minmax(0,1fr)_3rem] items-center gap-x-2 border-b border-line py-2 transition-colors',
        'md:grid-cols-[var(--hit)_minmax(0,1fr)_9rem_3rem_4.5rem] md:gap-x-4',
        r.on && 'bg-linen'
      )}
    >
      <label className="grid min-h-[--hit] cursor-pointer place-items-center self-start">
        <input
          type="checkbox"
          className="tick"
          aria-label={`比较${p.name}`}
          title={!r.on && r.full ? `最多同时比较 ${MOST} 名` : undefined}
          checked={r.on}
          disabled={!r.on && r.full}
          onChange={(e) => r.onTick(e.target.checked)}
        />
      </label>
      <div className="min-w-0">
        <p>
          {p.name}
          {p.action && <span className="ml-3 text-13 text-clay-text">{p.action}</span>}
          <span className="block text-13 text-ink-2 md:ml-3 md:inline">{p.about}</span>
        </p>
        <p className="text-13 text-ink-2">{hits(p.tags, r.needs)}</p>
      </div>
      <span className="rod hidden md:block" aria-hidden>
        <i className={cx('bead', r.on && 'key')} style={{ left: `${p.total}%` }} />
      </span>
      <span className="self-start pt-0.5 text-right md:self-center md:pt-0">{f1(p.total)}</span>
      <span className="col-start-2 md:col-start-auto md:text-right">
        <Read id={p.id} name={p.name} />
      </span>
    </li>
  );
}

const SCORES = [
  { label: '标签契合', weight: 'w_tag_match' },
  { label: '学业适配', weight: 'w_academic_fit' },
  { label: '科研竞赛', weight: 'w_research_comp' },
] as const;

/** What sets the first two apart, as far as both have opened it. */
function lead(people: Person[], rule?: ScoringRule): string {
  if (!people.length) return '并排比较';
  if (people.length === 1) return `再选一名，就能和${people[0].name}比较`;
  const [a, b] = people;
  const gap = a.total - b.total;
  if (gap < 0.05) return `${a.name}和${b.name}同分`;
  const ahead = `${a.name}比${b.name}高 ${f1(gap)} 分`;
  if (!rule || [a, b].some((p) => p.scores.includes(null))) return ahead;
  const parts = SCORES.map((s, i) => ({ label: s.label, by: (a.scores[i]! - b.scores[i]!) * rule[s.weight] }));
  const most = parts.reduce((x, y) => (y.by > x.by ? y : x));
  return most.by > 0 ? `${ahead}，主要在${most.label}` : ahead;
}

function Compare(c: { people: Person[]; needs: MentorOverview['mentor_tags']; rule?: ScoringRule; onDrop: (id: number) => void }) {
  const cell = 'w-[22%] !pr-3 md:!pr-5';
  return (
    <>
      <table className="table">
        <thead>
          <tr>
            <td />
            {c.people.map((p) => (
              <th key={p.id} scope="col" className={cx(cell, '!py-0 !text-body !text-ink')}>
                <span className="flex items-center justify-between whitespace-nowrap">
                  {p.name}
                  <button
                    type="button"
                    aria-label={`不再比较${p.name}`}
                    className="relative -mr-2 grid min-h-[--hit] w-6 place-items-center text-ink-2 after:absolute after:-inset-x-2.5 after:inset-y-0 hover:text-ink md:-mr-3"
                    onClick={(e) => {
                      // This button is about to go. The title says what is compared now.
                      e.currentTarget.closest('aside, dialog')!.querySelector('h2')!.focus();
                      c.onDrop(p.id);
                    }}
                  >
                    <X size={14} strokeWidth={1.5} />
                  </button>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">匹配分</th>
            {c.people.map((p) => (
              <td key={p.id} className="font-serif text-20">
                {f1(p.total)}
              </td>
            ))}
          </tr>
          {SCORES.map((s, i) => (
            <tr key={s.label}>
              <th scope="row" className="!pr-2 md:whitespace-nowrap">
                {s.label} {c.rule && <span className="text-13 text-ink-3">{pct(c.rule[s.weight])}</span>}
              </th>
              {c.people.map((p) => (
                <td key={p.id} className={cell}>
                  <Rod value={p.scores[i]} />
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row">GPA</th>
            {c.people.map((p) => (
              <td key={p.id}>{p.gpa === null ? <span className="text-13 text-ink-3">未开放</span> : f2(p.gpa)}</td>
            ))}
          </tr>
          {c.needs.map((n) => (
            <tr key={n.tag_id} className="[&>*]:!py-1.5">
              <th scope="row" className="!pr-2 text-13">
                {n.tag_name} <span className="whitespace-nowrap text-ink-3">{n.required_proficiency} 级</span>
              </th>
              {c.people.map((p) => {
                const has = p.tags?.includes(n.tag_name);
                return (
                  <td key={p.id} className="text-13">
                    {p.tags === null ? (
                      <span className="text-ink-3">未开放</span>
                    ) : (
                      <span className={cx('marked', !has && 'text-ink-3')}>
                        <i className={cx('bead', !has && 'off')} />
                        {has ? '具备' : '没有'}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="source mt-3">
        匹配分是各项乘以权重再相加，还包含历史偏好{c.rule && `的 ${pct(c.rule.w_feedback_pref)}`}，这一项接口没有单独给出。标签后面是你要求的熟练度。
      </p>
    </>
  );
}

/** Before anyone is ticked: what the mentor asks for, and how many candidates have it. */
function Start({ people, needs, onTop }: { people: Person[]; needs: MentorOverview['mentor_tags']; onTop: () => void }) {
  return (
    <>
      <p className="text-ink-2">勾选 2 到 {MOST} 名学生，在这里并排看匹配分、三项得分和命中的标签。</p>
      {people.length >= 2 && (
        <Button className="mt-3" onClick={onTop}>
          比较前 {Math.min(MOST, people.length)} 名
        </Button>
      )}
      <h3 className="mt-7 border-b border-line-2 pb-1 text-body">{needs.length ? `你要求的 ${needs.length} 个标签` : '你还没有要求标签'}</h3>
      <ul>
        {needs.map((n) => (
          <li key={n.tag_id} className="flex justify-between gap-4 border-b border-line py-2">
            <span>
              {n.tag_name} <span className="whitespace-nowrap text-13 text-ink-3">{n.required_proficiency} 级</span>
            </span>
            <span className="shrink-0 text-13 text-ink-2">{people.filter((p) => p.tags?.includes(n.tag_name)).length} 名候选具备</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Everyone({ students, people }: { students: ListedStudent[]; people: Person[] }) {
  const total = new Map(people.map((p) => [p.id, p.total]));
  return (
    <>
      <table className="table table-cards mt-4">
        <thead>
          <tr>
            <th>学生</th>
            <th className="n">匹配分</th>
            <th>学业</th>
            <th>技能</th>
            <th>竞赛</th>
            <th>科研</th>
            <th className="n">GPA</th>
            <th className="n">标签</th>
            <th>
              <span className="sr-only">画像</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.student_id}>
              <th scope="row" data-title="">
                <span>
                  {s.full_name}
                  <span className="block text-12 text-ink-3 lg:whitespace-nowrap">
                    {s.major_track.split('与')[0]} {s.grade_year}，{s.student_no}
                  </span>
                </span>
              </th>
              <td className="n" data-label="匹配分">
                {total.has(s.student_id) ? f1(total.get(s.student_id)!) : <None>不在候选</None>}
              </td>
              <Ability label="学业" value={s.academic_radar_score} />
              <Ability label="技能" value={s.skill_radar_score} />
              <Ability label="竞赛" value={s.competition_radar_score} records={s.competition_count} />
              <Ability label="科研" value={s.research_radar_score} records={s.research_project_count} />
              <td className="n" data-label="GPA">
                {s.gpa === null ? <None>未开放</None> : f2(s.gpa)}
              </td>
              <td className="n" data-label="标签">
                {s.can_view_tags ? `${s.approved_tags_json.length} 个` : <None>未开放</None>}
              </td>
              <td className="self-end md:text-right">
                <Read id={s.student_id} name={s.full_name} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="source mt-3">来自 /api/profiles/students（student_profile_wide），按学号排列。学生没有向你开放的部分由后端隐去。</p>
    </>
  );
}
const None = ({ children }: { children: string }) => <span className="text-13 text-ink-3">{children}</span>;
const Ability = ({ label, value, records }: { label: string; value: number | null; records?: number | null }) => (
  <td data-label={label} className="md:w-[11%]">
    <Rod value={records === 0 ? null : value} none={records === 0 ? '无记录' : undefined} />
  </td>
);

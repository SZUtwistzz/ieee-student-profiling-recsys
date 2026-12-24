import { useMemo, useState, type ReactNode } from 'react';
import { send } from '../../api';
import { ProfileDrawer } from '../../components/ProfileDrawer';
import { Rod } from '../../components/Score';
import { SnapshotDialog, SnapshotReceipt, type Saved } from '../../components/SnapshotDialog';
import { Bones, BoneRows, Button, Choices, Code, cx, Empty, Failed, Link, Problem, Receipt, Say, Section, Title, useAction } from '../../components/ui';
import { closeOver, openOver, setQuery, useAddress } from '../../lib/address';
import {
  filterStudents,
  gapTitle,
  LOG_LIMIT,
  reviewOrder,
  spreadTitle,
  tagRows,
  todoTitle,
  trustTitle,
  useBoard,
  viewer,
  visitTitle,
  type Board as Data,
  type Filter,
  type Student,
  type TagRow,
} from '../../lib/board';
import { f1, f2, minute } from '../../lib/format';
import { PATH } from '../../lib/paths';
import { moduleNames } from '../../lib/privacy';
import { refresh, type Answer } from '../../lib/store';
import { useEscape } from '../../lib/useEscape';
import { useRoomy } from '../../lib/useMedia';
import type { AccessLog } from '../../types';
import { Abacus, focusOn, Note, type Sel } from './Abacus';

const PAGE = '供需图谱';

export function Board() {
  const { board, error, retry, ...extra } = useBoard();
  const { query } = useAddress();
  const filter: Filter = useMemo(
    () => ({ track: query.get('track') ?? '', grade: Number(query.get('grade')), gpa: Number(query.get('gpa')) }),
    [query]
  );
  const sel: Sel = useMemo(
    () => ({
      student: Number(query.get('student')) || undefined,
      target: query.get('target') ?? undefined,
      tag: query.get('tag') ?? undefined,
    }),
    [query]
  );
  const [look, setLook] = useState<Sel>({});
  const pick = (next: Sel) => setQuery({ student: next.student, target: next.target, tag: next.tag });

  useEscape(Boolean(sel.student || sel.target || sel.tag), () => pick({}));

  const students = useMemo(() => (board ? filterStudents(board.students, filter) : []), [board, filter]);
  const rows = useMemo(() => (board && students.length ? tagRows(board, students) : []), [board, students]);

  if (!board)
    return (
      <Page>
        {error ? (
          <>
            <Title page={PAGE} compact />
            <div className="mt-6">
              <Failed what="看板的数据" why={error} retry={retry} />
            </div>
          </>
        ) : (
          <Loading />
        )}
      </Page>
    );
  const missing = !board.students.length
    ? ['还没有学生', '画像写进 student_profile_wide 之后，这里会画出标签的供给和需求。']
    : !board.tags.length
      ? ['标签字典是空的', 'tag 表里有了标签，才能比较供给和需求。']
      : !board.targets.length && ['还没有算过推荐', '学生在「科研推荐」页点一次「重算推荐」，机会的要求就会出现在这里。'];
  if (missing)
    return (
      <Page>
        <Title page={PAGE} compact />
        <Empty title={missing[0]}>{missing[1]}</Empty>
      </Page>
    );

  const filters = <Filters {...{ board, filter, sel, pick, shown: students.length }} />;
  if (!students.length)
    return (
      <Page>
        <Title page={PAGE} compact>
          没有同时满足这些条件的学生
        </Title>
        <p className="mb-4 mt-2 text-ink-2">放宽方向、年级或 GPA，图谱会重新出现。</p>
        {filters}
      </Page>
    );

  const focus = focusOn(sel, look, board, students, rows);
  const open = Number(query.get('open'));
  return (
    <Page>
      <Title page={PAGE} compact>
        <Say>{gapTitle(rows)}</Say>
      </Title>
      <div className="note" aria-live="polite">
        <Note {...{ focus, board, students }} />
      </div>
      {filters}
      <div className="mt-1">
        <Abacus {...{ board, students, rows, focus, sel, pick }} look={setLook} usage={extra.funnel.data} />
      </div>
      <Facts {...{ students, rows, ...extra }} />
      <p className="source mt-1">
        要求来自 /api/recommendations/student/&#123;id&#125;（target_tag_req），具备来自 /api/profiles/students（student_profile_wide），互动次数来自
        /api/recommendations/funnel（rec_feedback_log），不受筛选影响。
      </p>
      <Class students={students} picked={sel.student} filtered={students.length < board.students.length} />
      <Visits answer={extra.visits} students={students} />
      {open > 0 && (
        <ProfileDrawer id={open} name={board.students.find((s) => s.id === open)?.name} onClose={() => closeOver('open')} />
      )}
    </Page>
  );
}

const Page = ({ children }: { children: ReactNode }) => <div className="mx-auto max-w-[1280px] lg:-mt-3">{children}</div>;

function Filters({ board, filter, sel, pick, shown }: { board: Data; filter: Filter; sel: Sel; pick: (next: Sel) => void; shown: number }) {
  const roomy = useRoomy();
  const everyone = board.students;
  const values = <T,>(of: (s: Student) => T) => [...new Set(everyone.map(of))];
  const low = Math.floor(Math.min(...everyone.map((s) => s.gpa)) * 20) / 20;
  const high = Math.ceil(Math.max(...everyone.map((s) => s.gpa)) * 20) / 20;
  const gpa = Math.max(filter.gpa, low);
  const active = Boolean(filter.track || filter.grade || filter.gpa);
  const count = active ? `${shown} / ${everyone.length} 名学生` : `全部 ${everyone.length} 名学生`;
  const clear = active && (
    <button type="button" className="link ml-3" onClick={() => setQuery({ track: null, grade: null, gpa: null })}>
      清除筛选
    </button>
  );

  const controls = (
    <>
      <Choices
        label="方向"
        showLabel
        value={filter.track}
        onPick={(track) => setQuery({ track })}
        options={['', ...values((s) => s.track)].map((v) => ({ value: v, label: v || '全部' }))}
      />
      <Choices
        label="年级"
        showLabel
        value={filter.grade}
        onPick={(grade) => setQuery({ grade: grade || null })}
        options={[0, ...values((s) => s.grade).sort()].map((v) => ({ value: v, label: v || '全部' }))}
      />
      <label className="flex items-center gap-3 text-ink-2">
        <span className="whitespace-nowrap">GPA 不低于</span>
        <input
          type="range"
          className="range !w-24"
          min={low}
          max={high}
          step={0.05}
          value={gpa}
          onChange={(e) => setQuery({ gpa: Number(e.target.value) > low ? e.target.value : null }, 'replace')}
        />
        <output className="text-ink">{f2(gpa)}</output>
      </label>
      <select
        aria-label="找标签"
        className="field !w-36 !bg-paper"
        value={sel.tag ?? ''}
        onChange={(e) => pick(e.target.value ? { tag: e.target.value } : {})}
      >
        <option value="">找标签</option>
        {[...new Set(board.tags.map((t) => t.category))].map((category) => (
          <optgroup key={category} label={category}>
            {board.tags
              .filter((t) => t.category === category)
              .map((t) => (
                <option key={t.name}>{t.name}</option>
              ))}
          </optgroup>
        ))}
      </select>
    </>
  );
  if (!roomy)
    return (
      <details className="border-y border-line">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between">
          <span className="text-clay-text underline underline-offset-4">筛选和找标签</span>
          <span className="text-13 text-ink-2">{count}</span>
        </summary>
        <div className="flex flex-col items-start gap-3 pb-4">
          {controls}
          {clear}
        </div>
      </details>
    );
  return (
    <div className="flex flex-wrap items-center gap-x-4 xl:gap-x-6">
      {controls}
      <span className="ml-auto text-13 text-ink-2">
        {count}
        {clear}
      </span>
    </div>
  );
}

type Extra = Omit<ReturnType<typeof useBoard>, 'board' | 'error' | 'retry'>;

/** Three answers under the picture: what to do, whether to trust it, who looked. */
function Facts({ students, rows, reviews, observatory, visits }: Extra & { students: Student[]; rows: TagRow[] }) {
  const ids = new Set(students.map((s) => s.id));
  const dirty = students.filter((s) => s.dirty).length;
  return (
    <div className="mt-2 grid gap-x-8 gap-y-4 border-t border-line-2 pt-1.5 md:grid-cols-3">
      <Fact what="待审标签" answer={reviews}>
        {({ pending }) => {
          const queue = reviewOrder(pending, rows);
          const [first] = queue;
          return [
            todoTitle(queue.length, dirty),
            first ? (
              <>
                先看{first.student_name}的{first.tag_name}，{first.row.need.length} 个机会要求它。
                <Link to={`/reviews?item=${first.student_tag_id}`} className="link">
                  去审核
                </Link>
              </>
            ) : dirty ? (
              <a href="#class" className="link">
                去刷新
              </a>
            ) : (
              '现在没有要处理的事。'
            ),
          ];
        }}
      </Fact>
      <Fact what="数据核对" answer={observatory}>
        {({ wide_vs_realtime }) => {
          const checks = wide_vs_realtime.filter((r) => ids.has(r.student_id));
          return [
            trustTitle(checks),
            <>
              最近刷新于 {minute(checks.map((r) => r.last_refreshed_at).sort().pop() ?? '')}。
              <Link to="/database#check" className="link">
                看核对结果
              </Link>
            </>,
          ];
        }}
      </Fact>
      <Fact what="访问记录" answer={visits}>
        {({ access_logs }) => {
          const seen = access_logs.filter((v) => ids.has(v.student_id));
          const masked = seen.find((v) => v.denied_modules);
          return [
            visitTitle(seen, access_logs.length >= LOG_LIMIT),
            <>
              {masked && `${viewer(masked)}查看${masked.student_name}时，${moduleNames(masked.denied_modules)}不可见。`}
              <a href="#visits" className="link">
                看记录
              </a>
            </>,
          ];
        }}
      </Fact>
    </div>
  );
}
function Fact<T>({ what, answer, children }: { what: string; answer: Answer<T>; children: (data: T) => [string, ReactNode] }) {
  if (!answer.data)
    return answer.error ? (
      <p className="text-13 text-ink-2">
        {what}没有读出来，{answer.error}。
        <button type="button" className="link" onClick={answer.retry}>
          重试
        </button>
      </p>
    ) : (
      <Bones>
        <div className="bone mt-1 h-4 w-3/4" />
        <div className="bone mt-2 h-3 w-1/2" />
      </Bones>
    );
  const [title, body] = children(answer.data);
  return (
    <div>
      <h2 className="text-body">
        <Say>{title}</Say>
      </h2>
      <p className="text-13 text-ink-2">{body}</p>
    </div>
  );
}

const STRIPS = [
  ['academic', '学业'],
  ['skill', '技能'],
  ['competition', '竞赛'],
  ['research', '科研'],
] as const;

/** The whole class, one row and four points per student. Reading a column down shows how the class is spread. */
function Class({ students, picked, filtered }: { students: Student[]; picked?: number; filtered: boolean }) {
  const [naming, setNaming] = useState(false);
  const renew = useAction(async () => {
    const res = await send<{ procedure: string; elapsed_ms: number; result: { refreshed_count: number; last_refreshed_at: string } }>(
      'POST',
      '/api/profiles/refresh',
      {}
    );
    await refresh(PATH.students, PATH.observatory);
    return res;
  });
  const [saved, setSaved] = useState<Saved>();
  const capped = students.filter((s) => s.skill === 100).length;

  return (
    <Section
      id="class"
      title={<Say>{spreadTitle(students)}</Say>}
      source="来自 /api/profiles/students（student_profile_wide）。竞赛或科研没有记录时，库里存的是 0，这里写「无记录」。"
      action={
        <span className="flex flex-wrap gap-2">
          <Button busy={renew.busy} onClick={() => void renew.run()}>
            {renew.busy ? '正在刷新' : '刷新全班画像'}
          </Button>
          <Button onClick={() => setNaming(true)}>保存全班快照</Button>
        </span>
      }
    >
      <div className="mb-4 space-y-2 empty:hidden">
        {renew.error && <Problem>没有刷新成功，{renew.error}。</Problem>}
        {renew.result && (
          <Receipt>
            <Code>{renew.result.procedure}</Code> 用时 {renew.result.elapsed_ms} ms，重算了 {renew.result.result.refreshed_count} 份画像
            {filtered && '，包括筛选之外的学生'}，完成于 {renew.result.result.last_refreshed_at}
          </Receipt>
        )}
        {saved && <SnapshotReceipt saved={saved} whose="全班的" />}
      </div>
      <table className="table table-cards">
        <thead>
          <tr>
            <th>学生</th>
            <th className="n">综合指数</th>
            {STRIPS.map(([key, label]) => (
              <th key={key}>{label}</th>
            ))}
            <th className="n">GPA</th>
            <th>标签</th>
            <th className="hidden lg:table-cell">画像</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.id} className={cx(s.id === picked && 'bg-linen')}>
              <th scope="row" data-title="">
                <span>
                  <button type="button" className="link whitespace-nowrap" onClick={() => openOver({ open: s.id })}>
                    {s.name}
                  </button>
                  {s.dirty && (
                    <span className="ml-3 inline-flex items-center gap-1.5 whitespace-nowrap text-13">
                      <i className="bead waiting" />
                      待刷新
                    </span>
                  )}
                  <span className="block text-12 font-normal text-ink-3 md:whitespace-nowrap">
                    {s.track} {s.grade}
                    <span className="md:max-lg:hidden">，</span>
                    <span className="md:max-lg:block">{s.no}</span>
                  </span>
                </span>
              </th>
              <td className="n font-medium" data-label="综合指数">
                {f1(s.overall)}
              </td>
              {STRIPS.map(([key, label]) => (
                <td key={key} data-label={label} className="md:w-[13%]">
                  <Rod value={s[key]} none="无记录" keyed={s.id === picked} />
                </td>
              ))}
              <td className="n" data-label="GPA">
                {f2(s.gpa)}
              </td>
              <td className="whitespace-nowrap" data-label="标签">
                <span>
                  {s.tags.length} 个
                  {s.waiting.length > 0 && (
                    <span className="text-13 text-ink-2 md:max-lg:block">
                      <span className="md:max-lg:hidden">，</span>
                      {s.waiting.length} 个待审
                    </span>
                  )}
                </span>
              </td>
              <td className="hidden whitespace-nowrap text-13 text-ink-2 lg:table-cell">第 {s.version} 版</td>
            </tr>
          ))}
        </tbody>
      </table>
      {capped > 0 && (
        <p className="mt-3 text-13 text-ink-2">技能分有 {capped} 人到了 100 分的上限，他们之间的差别在这里看不出来。</p>
      )}
      {naming && <SnapshotDialog whole onSaved={setSaved} onClose={() => setNaming(false)} />}
    </Section>
  );
}

const FIRST_VISITS = 8;
function Visits({ answer, students }: { answer: Answer<{ access_logs: AccessLog[] }>; students: Student[] }) {
  const [all, setAll] = useState(false);
  const ids = new Set(students.map((s) => s.id));
  const visits = answer.data?.access_logs.filter((v) => ids.has(v.student_id)) ?? [];
  return (
    <Section
      id="visits"
      title={answer.data ? <Say>{visitTitle(visits, answer.data.access_logs.length >= LOG_LIMIT)}</Say> : '谁看过谁的画像'}
      source="来自 /api/privacy/access-logs（profile_access_log），每次查看画像时由后端写入，最多返回最近 60 条。"
    >
      {!answer.data ? (
        answer.error ? (
          <Failed what="访问记录" why={answer.error} retry={answer.retry} />
        ) : (
          <Bones>
            <BoneRows rows={5} height={48} />
          </Bones>
        )
      ) : (
        <>
          {visits.length > 0 && (
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>查看人</th>
                  <th>学生</th>
                  <th>看到了</th>
                  <th>没看到</th>
                </tr>
              </thead>
              <tbody>
                {visits.slice(0, all ? undefined : FIRST_VISITS).map((v) => (
                  <tr key={v.access_log_id}>
                    <td className="whitespace-nowrap text-ink-2" data-label="时间">
                      {minute(v.accessed_at)}
                    </td>
                    <td className="whitespace-nowrap" data-label="查看人">
                      {viewer(v)}
                    </td>
                    <td className="whitespace-nowrap" data-label="学生">
                      {v.student_name}
                    </td>
                    <td className="text-ink-2" data-label="看到了">
                      {moduleNames(v.accessed_modules) || '基本信息'}
                    </td>
                    <td data-label="没看到">{moduleNames(v.denied_modules) || <span className="text-ink-3">无</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {visits.length > FIRST_VISITS && (
            <Button className="mt-3" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? `只看最近 ${FIRST_VISITS} 条` : `显示全部 ${visits.length} 条`}
            </Button>
          )}
        </>
      )}
    </Section>
  );
}

/** The same outline as the board, so nothing jumps when the numbers arrive. */
const Loading = () => (
  <Bones>
    <div className="bone h-9 w-3/4 max-w-[760px]" />
    <div className="bone mt-3 h-4 w-full max-w-[860px]" />
    <div className="bone mt-2 h-4 w-1/2" />
    <div className="mt-7 grid gap-12 lg:grid-cols-[330px_minmax(0,1fr)_226px]">
      <div className="hidden lg:block">
        <BoneRows rows={22} height={27} />
      </div>
      <BoneRows rows={22} height={27} />
      <div className="hidden lg:block">
        <BoneRows rows={12} height={50} />
      </div>
    </div>
  </Bones>
);


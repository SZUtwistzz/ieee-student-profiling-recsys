import { useMemo, useRef, useState } from 'react';
import { send } from '../../api';
import { Stack } from '../../components/Score';
import { Bones, BoneRows, Button, Choices, Code, cx, Empty, Failed, Problem, Receipt, Say, Section, Title, useAction } from '../../components/ui';
import { setQuery, useAddress } from '../../lib/address';
import { f1, pct } from '../../lib/format';
import { KIND, KINDS } from '../../lib/labels';
import { PATH } from '../../lib/paths';
import { PARTS, rankWith, scoreOf, shareOut, type Weight } from '../../lib/scoring';
import { failure, peek, refresh, useApi, useApis } from '../../lib/store';
import { useSlide } from '../../lib/useSlide';
import type { Funnel, RecommendationItem, ScoringRule, TargetType, WideProfile } from '../../types';

const PAGE = '推荐配置';
interface Recs {
  recommendations: RecommendationItem[];
}
type Weights = Pick<ScoringRule, Weight>;
/** The four weights as percentages, in the order of PARTS, and back. */
const percents = (rule: Weights) => PARTS.map((p) => Math.round(rule[p.weight] * 1000) / 10);
const toWeights = (shares: number[]) => Object.fromEntries(PARTS.map((p, i) => [p.weight, shares[i] / 100])) as Weights;

export function Weights() {
  const { query } = useAddress();
  const kind = KINDS.find((k) => k === query.get('kind')) ?? KINDS[0];
  const rules = useApi<{ rules: ScoringRule[] }>(PATH.rules);
  const wide = useApi<{ students: WideProfile[] }>(PATH.students);
  const students = useMemo(() => [...(wide.data?.students ?? [])].sort((a, b) => a.student_no.localeCompare(b.student_no)), [wide.data]);
  const recs = useApis<Recs>(students.map((s) => PATH.recommendations(s.student_id)));
  const rule = rules.data?.rules.find((r) => r.target_type === kind);

  const parts = [rules, wide, recs];
  const error = parts.find((p) => p.error)?.error;
  const most = rule && PARTS.reduce((a, b) => (rule[b.weight] > rule[a.weight] ? b : a));
  return (
    <div className="mx-auto max-w-[1180px]">
      <Title page={PAGE}>
        <Say>{rule && most ? `${KIND[kind].short}推荐最看重${most.label}，占 ${pct(rule[most.weight])}` : PAGE}</Say>
      </Title>
      <p className="mt-2 text-ink-2">拖动权重，马上看到新的排名。保存之前不会写进数据库。</p>
      <div className="mt-5">
        <Choices
          label="推荐类型"
          value={kind}
          onPick={(k: TargetType) => setQuery({ kind: k })}
          options={KINDS.map((k) => ({ value: k, label: KIND[k].name }))}
        />
      </div>
      {!rule || !wide.data || !recs.data || recs.data.length !== students.length ? (
        <div className="mt-6">
          {error ? (
            <Failed what="权重和推荐" why={error} retry={() => parts.forEach((p) => p.error && p.retry())} />
          ) : (
            <Bones>
              <BoneRows rows={8} height={62} />
            </Bones>
          )}
        </div>
      ) : !students.length ? (
        <Empty title="还没有学生">有了学生和他们的推荐，才能预演新的排名。</Empty>
      ) : (
        <Tuner key={kind} {...{ rule, kind, students }} recs={recs.data.map((a) => a.recommendations.filter((r) => r.target_type === kind))} />
      )}
      <Usage />
    </div>
  );
}

interface TunerProps {
  rule: ScoringRule;
  kind: TargetType;
  students: WideProfile[];
  /** One list per student, in the same order. */
  recs: RecommendationItem[][];
}
function Tuner({ rule, kind, students, recs }: TunerProps) {
  const { query } = useAddress();
  const saved = percents(rule);
  const [draft, setDraft] = useState<number[]>();
  const shares = draft ?? saved;
  const changed = shares.some((n, i) => n !== saved[i]);
  // The others keep the proportions that they had when this slider was taken up.
  const start = useRef(saved);
  const take = () => (start.current = shares);

  const now = recs.map((list) => rankWith(list, rule));
  const then = recs.map((list) => rankWith(list, toWeights(shares)));
  const moved = students.filter((_, i) => then[i][0]?.rec.target_id !== now[i][0]?.rec.target_id);
  const outcome = moved.length ? `${moved.length} 名学生的首选会变` : '没有学生的首选会变';
  const at = Math.max(0, students.findIndex((s) => s.student_id === Number(query.get('student'))));

  const save = useAction(async () => {
    const res = await send<{ recompute_elapsed_ms: number }>('PUT', `/api/recommendations/rules/${rule.rule_id}`, {
      rule_name: rule.rule_name,
      ...toWeights(shares),
      recompute_after_save: true,
    });
    await refresh(PATH.rules, PATH.allRecommendations);
    setDraft(undefined);
    return { ms: res.recompute_elapsed_ms, shares, ...compare(students, kind, then.flat()) };
  });
  // The receipt belongs to the weights it was given for.
  const receipt = !changed && save.result?.shares.join() === saved.join() ? save.result : undefined;

  return (
    <div className="mt-4 grid items-start gap-x-12 gap-y-8 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-7">
        <ul className="parts border-t border-line-2">
          {PARTS.map((p, i) => (
            <li key={p.weight} className="border-b border-line pb-1 pt-3">
              <label className="block">
                <span className="flex items-baseline gap-2">
                  <i className="part self-center" />
                  {p.label}
                  {shares[i] !== saved[i] && <span className="text-13 text-ink-3">原来 {saved[i]}%</span>}
                  <span className="ml-auto">{shares[i]}%</span>
                </span>
                <input
                  type="range"
                  className="range"
                  min={0}
                  max={100}
                  step={1}
                  value={shares[i]}
                  aria-valuetext={`${shares[i]}%`}
                  onPointerDown={take}
                  onFocus={take}
                  onChange={(e) => setDraft(shareOut(start.current, i, Number(e.target.value)))}
                />
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-13 text-ink-2">四项始终合计 100%。动一项，其余三项按原来的比例让出或补上。</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button look="main" disabled={!changed} busy={save.busy} onClick={() => void save.run()}>
            {save.busy ? '正在重算' : '保存并重算'}
          </Button>
          {changed && !save.busy && <Button onClick={() => setDraft(undefined)}>恢复原来的权重</Button>}
        </div>
        <div className="mt-3 space-y-3" aria-live="polite">
          {changed && !save.busy && (
            <p className="text-13 text-ink-2">
              <span className="lg:hidden">{outcome}。</span>
              保存会改写 <Code>rec_scoring_rule</Code> 第 {rule.rule_id} 行，并为全部 {students.length} 名学生重算{KIND[kind].short}推荐。
            </p>
          )}
          {save.error && <Problem>没有保存成功，{save.error}。</Problem>}
          {receipt && (
            <Receipt>
              <Code>sp_compute_recommendations</Code> 用时 {receipt.ms} ms。{receipt.verdict}
            </Receipt>
          )}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line-2 pb-2">
          <h2 className="text-20" aria-live="polite">
            {changed ? outcome : '现在的排名'}
          </h2>
          <label className="flex items-center gap-2 text-13 text-ink-2">
            看谁的排名
            <select className="field !w-auto" value={students[at].student_id} onChange={(e) => setQuery({ student: e.target.value }, 'replace')}>
              {students.map((s) => (
                <option key={s.student_id} value={s.student_id}>
                  {s.full_name}
                  {moved.includes(s) && '，首选会变'}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Ranking now={now[at]} then={then[at]} weights={toWeights(shares)} changed={changed} />
        {moved.length > 0 && (
          <>
            <h3 className="mt-7 border-b border-line-2 pb-1 text-body">首选怎么变</h3>
            <ul>
              {moved.map((s) => {
                const i = students.indexOf(s);
                return (
                  <li key={s.student_id} className="grid gap-x-5 border-b border-line py-2 md:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)]">
                    <span>{s.full_name}</span>
                    <span className="text-13 text-ink-2 md:pt-0.5">从 {now[i][0].rec.target_name}</span>
                    <span className="text-13 md:pt-0.5">到 {then[i][0].rec.target_name}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <p className="source mt-3">
          子得分来自 /api/recommendations/student/&#123;id&#125;（rec_result），总分按 sp_compute_recommendations 的公式在这一页算出。
        </p>
      </div>
    </div>
  );
}

function Ranking(p: { now: ReturnType<typeof rankWith>; then: ReturnType<typeof rankWith>; weights: Weights; changed: boolean }) {
  const list = useSlide<HTMLOListElement>(p.then.map((r) => r.rec.target_id).join());
  const before = new Map(p.now.map((r) => [r.rec.target_id, r]));
  if (!p.now.length) return <Empty title="这名学生还没有算过推荐">保存一次新的权重，会为全部学生重算。</Empty>;
  return (
    <ol ref={list}>
      {p.then.map(({ rec, rank, total }) => {
        const old = before.get(rec.target_id)!;
        const up = old.rank - rank;
        return (
          <li
            key={rec.target_id}
            data-slide={rec.target_id}
            className="grid grid-cols-[1.5rem_minmax(0,1fr)_3rem] items-center gap-x-3 gap-y-1 border-b border-line bg-paper py-2.5 md:grid-cols-[1.5rem_minmax(0,1fr)_10rem_3rem_5.5rem]"
          >
            <span className="self-start text-13 text-ink-3 md:self-center">{rank}</span>
            <span className={cx(Boolean(rec.is_dismissed) && 'text-ink-3')}>{rec.target_name}</span>
            <span className="col-start-2 row-start-2 md:col-start-auto md:row-start-auto">
              <Stack parts={scoreOf(rec, p.weights).parts} />
            </span>
            <span className="self-start text-right md:self-center">{f1(total)}</span>
            <span className="whitespace-nowrap text-right text-13 text-ink-2 max-md:col-start-3 max-md:row-start-2">
              {rec.is_dismissed ? '不感兴趣' : up > 0 ? `升 ${up} 位` : up < 0 ? `降 ${-up} 位` : p.changed ? '不变' : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Holds what the database computed against what the page had shown before the save. */
function compare(students: WideProfile[], kind: TargetType, shown: ReturnType<typeof rankWith>) {
  const paths = students.map((s) => PATH.recommendations(s.student_id));
  if (paths.some(failure)) return { verdict: '新的推荐还没有读回来，刷新页面可以看到。' };
  const stored = new Map(
    paths.flatMap((path) => peek<Recs>(path)?.recommendations ?? []).map((r) => [`${r.student_id}-${r.target_type}-${r.target_id}`, r])
  );
  const rows = shown.map((s) => ({ ...s, now: stored.get(`${s.rec.student_id}-${kind}-${s.rec.target_id}`) }));
  const off = rows.filter((r) => r.now?.total_score !== r.total || r.now?.rank_no !== r.rank);
  if (!off.length) return { verdict: `数据库算出的 ${rows.length} 个总分和名次，和预演逐个相同。` };
  const renewed = new Set(rows.filter((r) => PARTS.some((p) => r.now?.[p.score] !== r.rec[p.score])).map((r) => r.rec.student_id));
  return {
    verdict: off.every((r) => renewed.has(r.rec.student_id))
      ? `${rows.length} 条里有 ${off.length} 条和预演不同，因为 ${renewed.size} 名学生的子得分在上次计算以后更新了。`
      : `${rows.length} 条里有 ${off.length} 条和预演不同。`,
  };
}

const STEPS = [
  ['impressions', '曝光'],
  ['clicks', '点击'],
  ['bookmarks', '收藏'],
  ['applies', '申请'],
] as const;
const FIRST = 8;

/** What students did with the recommendations. The sample is small, so these are counts and never rates. */
function Usage() {
  const { data, error, retry } = useApi<Funnel>(PATH.funnel);
  const [all, setAll] = useState(false);
  const rows = data?.funnel ?? [];
  const n = (key: keyof Funnel['summary']) => Number(data?.summary[key] ?? 0);
  return (
    <Section
      title={data ? <Say>{`推荐曝光 ${n('impressions')} 次，点开 ${n('clicks')} 次，申请 ${n('applies')} 次`}</Say> : '推荐互动'}
      source="来自 /api/recommendations/funnel（v_rec_funnel_analytics 和 rec_feedback_log），包含全部时间。次数很少，所以不算比例。"
    >
      {!data ? (
        error ? (
          <Failed what="互动记录" why={error} retry={retry} />
        ) : (
          <Bones>
            <BoneRows rows={6} height={48} />
          </Bones>
        )
      ) : (
        <>
          <dl className="mb-6 grid grid-cols-2 gap-y-4 sm:grid-cols-4">
            {STEPS.map(([key, label]) => (
              <div key={key} className="border-l border-line-2 pl-4">
                <dt className="text-13 text-ink-2">{label}</dt>
                <dd className="font-serif text-28">{n(key)}</dd>
              </div>
            ))}
          </dl>
          <p className="mb-4 text-13 text-ink-2">另外有 {n('dismisses')} 次「不感兴趣」，它不是申请之前的一步，所以单独列出。</p>
          <table className="table table-cards">
            <thead>
              <tr>
                <th>推荐对象</th>
                <th>类别</th>
                <th className="n">曝光</th>
                <th className="n">点击</th>
                <th className="n">收藏</th>
                <th className="n">申请</th>
                <th className="n">不感兴趣</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, all ? undefined : FIRST).map((r) => (
                <tr key={`${r.target_type}-${r.target_id}`}>
                  <th scope="row" data-title="wide">
                    {r.target_name}
                  </th>
                  <td className="whitespace-nowrap text-ink-2" data-label="类别">
                    {KIND[r.target_type].short}
                  </td>
                  <Count label="曝光" n={r.impression_cnt} />
                  <Count label="点击" n={r.click_cnt} />
                  <Count label="收藏" n={r.bookmark_cnt} />
                  <Count label="申请" n={r.apply_cnt} />
                  <Count label="不感兴趣" n={r.dismiss_cnt} />
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > FIRST && (
            <Button className="mt-3" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? `只看前 ${FIRST} 个` : `显示全部 ${rows.length} 个`}
            </Button>
          )}
        </>
      )}
    </Section>
  );
}
const Count = ({ label, n }: { label: string; n: number }) => (
  <td className={cx('n', !Number(n) && 'text-ink-3')} data-label={label}>
    {Number(n)}
  </td>
);

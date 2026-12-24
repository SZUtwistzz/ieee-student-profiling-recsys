import { useMemo, useState } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import { send } from '../../api';
import { EChartBox, token } from '../../components/EChartBox';
import { ScoreLines, Stack } from '../../components/Score';
import { SnapshotDialog, SnapshotReceipt, type Saved } from '../../components/SnapshotDialog';
import { Bones, BoneRows, Button, Code, cx, Empty, Failed, Problem, Receipt, Say, Section, Title, useAction } from '../../components/ui';
import { day, f1, f2, last, termName } from '../../lib/format';
import { AWARD, COMPETITION_LEVEL } from '../../lib/labels';
import { PATH } from '../../lib/paths';
import { ABILITIES, breakDown } from '../../lib/scoring';
import { refresh, useApi } from '../../lib/store';
import type { FullProfile, ProfileSnapshot, WideProfile } from '../../types';

const PAGE = '个人画像';

export function Profile({ id }: { id: number }) {
  const me = useApi<FullProfile>(PATH.me);
  const shots = useApi<{ snapshots: ProfileSnapshot[] }>(PATH.snapshots(id));
  const [naming, setNaming] = useState(false);
  const [saved, setSaved] = useState<Saved>();
  const wide = me.data?.wide_profile;
  const renew = useAction(async () => {
    const before = wide?.overall_index_score;
    const res = await send<{ procedure: string; elapsed_ms: number; result: { version_no: number; overall_index_score: number } }>(
      'POST',
      '/api/profiles/refresh',
      {}
    );
    await refresh(PATH.me);
    return { ...res, before };
  });

  if (!me.data)
    return (
      <div className="mx-auto max-w-[960px]">
        {me.error ? (
          <>
            <Title page={PAGE} />
            <div className="mt-6">
              <Failed what="你的画像" why={me.error} retry={me.retry} />
            </div>
          </>
        ) : (
          <Loading />
        )}
      </div>
    );

  const { student, grades, competitions, research } = me.data;
  const save = (
    <Button look="main" onClick={() => setNaming(true)}>
      保存快照
    </Button>
  );
  const update = (
    <Button busy={renew.busy} onClick={() => void renew.run()}>
      {renew.busy ? '正在更新' : '更新画像'}
    </Button>
  );
  return (
    <div className="mx-auto max-w-[960px]">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-[620px]">
          <Title page={PAGE}>{student.full_name}的学术画像</Title>
          <p className="mt-2 text-ink-2">
            {student.major_track}，{student.grade_year} 级，学号 {student.student_no}
          </p>
          {student.bio && <p className="text-ink-2">{student.bio}</p>}
        </div>
        <div className="flex gap-2">
          {wide && save}
          {update}
        </div>
      </div>
      <div className="mt-4 space-y-2 empty:hidden">
        {renew.error && <Problem>没有更新成功，{renew.error}。</Problem>}
        {renew.result && (
          <Receipt>
            <Code>{renew.result.procedure}</Code> 用时 {renew.result.elapsed_ms} ms，画像更新到第 {renew.result.result.version_no} 版，综合指数
            {renew.result.before === renew.result.result.overall_index_score
              ? `仍是 ${f2(renew.result.result.overall_index_score)}`
              : `变为 ${f2(renew.result.result.overall_index_score)}`}
          </Receipt>
        )}
        {saved && <SnapshotReceipt saved={saved} whose="你的" />}
        {!!wide?.is_dirty && !renew.busy && (
          <p className="border-l-2 border-clay pl-3 text-13 text-ink-2">有新的审核结果或申报还没有算进画像，点「更新画像」重算。</p>
        )}
      </div>

      {wide ? (
        <>
          <Index wide={wide} />
          <Growth {...{ wide, shots, save }} />
        </>
      ) : (
        <Empty title="画像还没有生成">点「更新画像」，系统会从成绩、标签、竞赛和科研记录里算出第一版。</Empty>
      )}

      <Section
        title={wide?.gpa != null ? <Say>{`${grades.length} 门课，${wide.total_credits} 学分，GPA ${f2(wide.gpa)}`}</Say> : '课程成绩'}
        source="来自 /api/profiles/me（student_course_grade 和 course）。"
      >
        {grades.length ? (
          <table className="table table-cards">
            <thead>
              <tr>
                <th>课程</th>
                <th>学期</th>
                <th className="n">学分</th>
                <th className="n">绩点</th>
                <th className="n">成绩</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => (
                <tr key={g.grade_id}>
                  <th scope="row" data-title="wide">
                    {g.course_name}
                  </th>
                  <td className="whitespace-nowrap text-ink-2" data-label="学期">
                    {termName(g.term_code)}
                  </td>
                  <td className="n text-ink-2" data-label="学分">
                    {f1(g.credits)}
                  </td>
                  <td className="n text-ink-2" data-label="绩点">
                    {f2(g.grade_point)}
                  </td>
                  <td className="n" data-label="成绩">
                    {f1(g.numeric_score)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty title="还没有成绩">教务录入成绩后，触发器 trg_grade_after_insert 会重算 GPA。</Empty>
        )}
      </Section>

      <Section title="科研与竞赛经历" source="来自 /api/profiles/me（student_research_record 和 student_competition_record）。">
        {research.length + competitions.length ? (
          <ul>
            {research.map((r) => (
              <li key={`r${r.res_rec_id}`} className="border-b border-line py-3">
                {r.project_title}
                <span className="block text-13 text-ink-2">
                  科研课题，{r.mentor_name}指导，{day(r.joined_at)} 加入
                </span>
                {r.output_title && <span className="block text-13 text-ink-2">成果：{r.output_title}</span>}
              </li>
            ))}
            {competitions.map((c) => (
              <li key={`c${c.comp_rec_id}`} className="border-b border-line py-3">
                {c.comp_name}
                <span className="block text-13 text-ink-2">
                  {COMPETITION_LEVEL[c.comp_level] ?? c.comp_level}竞赛，{AWARD[c.award_tier] ?? c.award_tier}，{day(c.award_date)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="还没有科研或竞赛记录">有了第一条记录，对应的能力分才会从 0 开始算。</Empty>
        )}
      </Section>
      {naming && <SnapshotDialog onSaved={setSaved} onClose={() => setNaming(false)} />}
    </div>
  );
}

type Scores = Pick<WideProfile, (typeof ABILITIES)[number]['score']>;

/** The four scores, their weights and the index they add up to, then where the next points can come from. */
function Index({ wide }: { wide: WideProfile }) {
  const lines = ABILITIES.map((a) => ({ label: a.label, score: wide[a.score]!, weight: a.weight }));
  const { parts } = breakDown(lines);
  const [room] = ABILITIES.map((a) => ({
    label: a.label,
    left: a.weight * (100 - wide[a.score]!),
    none: !wide[a.records],
  })).sort((a, b) => b.left - a.left);
  return (
    <section className="mt-10 grid items-start gap-x-14 gap-y-6 border-t border-line-2 pt-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div>
        <h2 className="text-20">综合指数</h2>
        <p className="font-serif text-40 lining-nums">{f2(wide.overall_index_score!)}</p>
        <div className="mt-3">
          <Stack parts={parts} abilities />
        </div>
        <p className="mt-4 text-ink-2">
          {room.none
            ? `${room.label}还没有记录，有了记录最多能让综合指数再加 ${f1(room.left)} 分。`
            : room.left < 0.05
              ? '四项都到了满分。'
              : `${room.label}离满分最远，补满能让综合指数再加 ${f1(room.left)} 分。`}
        </p>
      </div>
      <ScoreLines lines={lines} total="综合指数" abilities />
    </section>
  );
}

/** The latest snapshot of each term stands for the term. */
function perTerm(snapshots: ProfileSnapshot[]) {
  const latest = new Map<number, ProfileSnapshot>();
  for (const s of snapshots) latest.set(s.term_id, s);
  return [...latest.values()];
}

function Growth({ wide, shots, save }: { wide: WideProfile; shots: ReturnType<typeof useApi<{ snapshots: ProfileSnapshot[] }>>; save: JSX.Element }) {
  const snapshots = shots.data?.snapshots;
  const terms = useMemo(() => perTerm(snapshots ?? []), [snapshots]);
  // The two latest snapshots that differ from today. One with the same scores would lie exactly under the current shape.
  const past = useMemo(
    () => (snapshots ?? []).filter((s) => ABILITIES.some((a) => s[a.score] !== wide[a.score])).slice(-2),
    [snapshots, wide]
  );
  const radar = useMemo(() => radarOption(wide, past), [wide, past]);
  const lines = useMemo(() => (terms.length > 1 ? growthOption(terms) : undefined), [terms]);

  if (!snapshots)
    return (
      <Section title="成长记录">
        {shots.error ? (
          <Failed what="历史快照" why={shots.error} retry={shots.retry} />
        ) : (
          <Bones>
            <div className="bone h-80 w-full" />
          </Bones>
        )}
      </Section>
    );
  const [first, latest] = [snapshots[0], last(snapshots)];
  const most = lines && ABILITIES.map((a) => ({ ...a, by: last(terms)![a.score] - terms[0][a.score] })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by))[0];
  const inWords = (s: Scores) => ABILITIES.map((a) => `${a.label} ${f1(s[a.score]!)}`).join('，');
  return (
    <Section
      title={
        <Say>
          {snapshots.length > 1
            ? `${snapshots.length} 期快照，综合指数从 ${f1(first.overall_index_score)} ${latest!.overall_index_score >= first.overall_index_score ? '升' : '降'}到 ${f1(latest!.overall_index_score)}`
            : snapshots.length
              ? '只有一期快照，再存一期就能看出变化'
              : '还没有快照，先存下第一期'}
        </Say>
      }
      source={`来自 /api/profiles/snapshots/${wide.student_id}（student_profile_snapshot），当前值来自 student_profile_wide。`}
    >
      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
        <figure>
          <figcaption className="text-ink-2">
            {past.length ? `四维能力，现在和最近 ${past.length} 期快照对比` : '四维能力，现在的样子'}
          </figcaption>
          <EChartBox
            option={radar}
            label={`四维能力雷达图。现在：${inWords(wide)}。${past.map((s) => `${s.snapshot_label}：${inWords(s)}。`).join('')}`}
          />
          <ul className="flex flex-wrap justify-center gap-x-5 text-13 text-ink-2">
            {[{ name: '现在', line: 'border-mark' }, ...pastLines(past)].map((k) => (
              <li key={k.name} className="inline-flex items-center gap-2">
                <i className={cx('w-6 border-t-2', k.line)} />
                {k.name}
              </li>
            ))}
          </ul>
        </figure>
        <figure>
          <figcaption className="text-ink-2">
            {most ? `${most.label}变化最大，${terms.length} 个学期${most.by >= 0 ? '加' : '减'}了 ${f1(Math.abs(most.by))} 分` : '跨学期成长轨迹'}
          </figcaption>
          {most ? (
            <EChartBox
              option={lines}
              label={`跨学期成长折线图。${terms.map((s) => `${termName(s.term_code)}：${inWords(s)}。`).join('')}`}
            />
          ) : (
            <Empty title="一个学期还连不成线">
              下学期再存一期，这里会画出四项能力的变化。
              <div className="mt-3">{save}</div>
            </Empty>
          )}
        </figure>
      </div>

      {snapshots.length > 0 && (
        <table className="table table-cards mt-8">
          <thead>
            <tr>
              <th>历史快照</th>
              <th>学期</th>
              <th className="n">GPA</th>
              <th className="n">标签</th>
              {ABILITIES.map((a) => (
                <th key={a.score} className="n">
                  {a.label}
                </th>
              ))}
              <th className="n">综合指数</th>
            </tr>
          </thead>
          <tbody>
            {[...snapshots].reverse().map((s) => (
              <tr key={s.snapshot_id}>
                <th scope="row" data-title="wide">
                  {s.snapshot_label}
                </th>
                <td className="whitespace-nowrap text-ink-2" data-label="学期">
                  {termName(s.term_code)}
                </td>
                <td className="n text-ink-2" data-label="GPA">
                  {f2(s.gpa)}
                </td>
                <td className="n text-ink-2" data-label="标签">
                  {s.approved_tag_count}
                </td>
                {ABILITIES.map((a) => (
                  <td key={a.score} className="n text-ink-2" data-label={a.label}>
                    {f1(s[a.score])}
                  </td>
                ))}
                <td className="n" data-label="综合指数">
                  {f1(s.overall_index_score)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  );
}

/** The latest of the two old shapes is a full line, the older one is dashed. */
const pastLines = (past: ProfileSnapshot[]) =>
  past.map((s, i) => ({ name: s.snapshot_label, line: i < past.length - 1 ? 'border-dashed border-mark-2' : 'border-mark-2' })).reverse();

const text = (color = 'ink-2') => ({ color: token(color), fontFamily: token('sans'), fontSize: 13 });
const tooltip = () => ({
  backgroundColor: token('white'),
  borderColor: token('line-2'),
  textStyle: text('ink'),
  extraCssText: 'box-shadow: none; border-radius: 6px;',
});

function radarOption(wide: WideProfile, past: ProfileSnapshot[]): EChartsCoreOption {
  const values = (s: Scores) => ABILITIES.map((a) => s[a.score]);
  const grid = { lineStyle: { color: token('line-2') } };
  return {
    animationDuration: 240,
    tooltip: { ...tooltip(), trigger: 'item' },
    radar: {
      radius: '62%',
      center: ['50%', '50%'],
      splitNumber: 4,
      // On two lines, so the labels at the sides fit next to the shape on a phone too.
      indicator: ABILITIES.map((a) => ({ name: `${a.label}\n${f1(wide[a.score]!)}`, max: 100 })),
      axisName: text('ink'),
      splitArea: { show: false },
      splitLine: grid,
      axisLine: grid,
    },
    series: [
      {
        type: 'radar',
        symbol: 'circle',
        data: [
          ...past.map((s, i) => ({
            name: s.snapshot_label,
            value: values(s),
            symbolSize: 6,
            itemStyle: { color: token('mark-2') },
            lineStyle: { width: 1.5, type: i < past.length - 1 ? 'dashed' : 'solid' },
          })),
          {
            name: '现在',
            value: values(wide),
            symbolSize: 8,
            itemStyle: { color: token('mark') },
            lineStyle: { width: 2 },
            areaStyle: { color: token('mark'), opacity: 0.06 },
          },
        ],
      },
    ],
  };
}

function growthOption(terms: ProfileSnapshot[]): EChartsCoreOption {
  return {
    animationDuration: 240,
    tooltip: { ...tooltip(), trigger: 'axis', axisPointer: { type: 'line', lineStyle: { color: token('mark-2') } }, valueFormatter: (v: number) => f1(v) },
    grid: { left: 32, right: 92, top: 20, bottom: 28 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: terms.map((s) => termName(s.term_code)),
      axisLine: { lineStyle: { color: token('line-2') } },
      axisTick: { show: false },
      axisLabel: text(),
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      interval: 25,
      axisLabel: text('ink-3'),
      splitLine: { lineStyle: { color: token('line') } },
    },
    series: ABILITIES.map((a, i) => {
      const color = token(`series-${i + 1}`);
      return {
        name: a.label,
        type: 'line',
        data: terms.map((s) => s[a.score]),
        symbol: 'circle',
        symbolSize: 8,
        itemStyle: { color, borderColor: token('paper'), borderWidth: 1.5 },
        lineStyle: { width: 2, color },
        emphasis: { disabled: true },
        endLabel: {
          show: true,
          distance: 10,
          formatter: `{dot|●}${a.label} ${f1(last(terms)![a.score])}`,
          ...text('ink'),
          lineHeight: 19,
          rich: { dot: { color, fontSize: 12, padding: [0, 6, 0, 0] } },
        },
        labelLayout: { moveOverlap: 'shiftY' },
      };
    }),
  };
}

const Loading = () => (
  <Bones>
    <div className="bone h-12 w-2/3 max-w-[420px]" />
    <div className="bone mt-4 h-4 w-1/2" />
    <div className="mt-12 grid gap-12 md:grid-cols-2">
      <div className="bone h-32" />
      <BoneRows rows={4} height={46} />
    </div>
    <div className="mt-14 grid gap-12 md:grid-cols-2">
      <div className="bone h-80" />
      <div className="bone h-80" />
    </div>
  </Bones>
);

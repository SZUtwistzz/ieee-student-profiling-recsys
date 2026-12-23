// PROTOTYPE variant A: a report. One conclusion and one chart per screen, in the order you would present them.
import { useEffect, useState } from 'react';
import {
  f1,
  gapTitle,
  growth,
  growthTitle,
  last,
  reviewQueue,
  spreadTitle,
  todoTitle,
  trustTitle,
  usageTitle,
  visitTitle,
  type Board,
  type Student,
} from './data';
import {
  axisMax,
  GapChart,
  Rail,
  Say,
  Source,
  UsageDots,
  useLinked,
  useWidth,
  VisitTable,
  type Linked,
  type ViewProps,
} from './shared';

const CHAPTERS = [
  ['gap', '能力缺口'],
  ['spread', '能力分布'],
  ['growth', '成长'],
  ['usage', '推荐使用'],
  ['todo', '今天要处理'],
  ['trust', '可信与隐私'],
] as const;

export function Report(props: ViewProps) {
  const { board, students, rows, filterBar, sel } = props;
  const linked = useLinked(props);
  const [all, setAll] = useState(false);
  const chapter = useChapter();

  const queue = reviewQueue(board, students, rows);
  const ids = new Set(students.map((s) => s.id));
  const visits = board.visits.filter((v) => ids.has(v.studentId));
  const grown = growth(students);
  const [before, naive] = grown.terms.slice(-2);
  const uneven = grown.terms.some((t) => t.n !== grown.cohort.length);
  const picked = students.find((s) => s.id === sel.student);

  return (
    <div className="page report">
      <Rail pending={board.pending.length}>
        <ol className="chapters">
          {CHAPTERS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} aria-current={chapter === id ? 'true' : undefined}>
                {label}
              </a>
            </li>
          ))}
        </ol>
      </Rail>
      <main>
        <div className="bar">{filterBar}</div>

        <section id="gap" className="chapter">
          <h1>
            <Say>{gapTitle(rows, board.targets.length, students.length)}</Say>
          </h1>
          <GapChart
            rows={all ? rows : rows.slice(0, 10)}
            opportunities={board.targets.length}
            students={students.length}
            max={axisMax(rows)}
            linked={linked}
          />
          <Source>
            按占比之差从大到小排列，空心圈是待审标签通过后的位置。要求来自
            /api/recommendations/student/&#123;id&#125;（target_tag_req），具备来自 /api/profiles/students（student_profile_wide）。
            <button className="link" onClick={() => setAll(!all)}>
              {all ? '只看前 10 个' : `看全部 ${rows.length} 个标签`}
            </button>
          </Source>
        </section>

        <section id="spread" className="chapter">
          <h2>
            <Say>{spreadTitle(students)}</Say>
          </h2>
          <Spread students={students} linked={linked} picked={picked} />
          <Source>
            一个点是一名学生。没有记录不等于 0 分，所以单独放在左侧。技能分封顶 100，
            {students.filter((s) => s.skill === 100).length} 人到了上限。来自 /api/profiles/students（student_profile_wide）。
          </Source>
        </section>

        <section id="growth" className="chapter">
          <h2>
            <Say>{growthTitle(grown)}</Say>
          </h2>
          {grown.cohort.length > 0 && (
            <>
              {uneven && (
                <p className="dek">
                  {naive.mean < before.mean
                    ? `直接对每个学期取平均，最后一期会从 ${f1(before.mean)} 掉到 ${f1(naive.mean)}，看着像退步。那是因为有快照的人从 ${before.n} 名变成了 ${naive.n} 名，不能直接比。`
                    : `每个学期有快照的人数不同，依次是 ${grown.terms.map((t) => t.n).join('、')} 人，所以只比较同一批人。`}
                </p>
              )}
              <Growth students={students} linked={linked} />
            </>
          )}
          <Source>粗线是同一批学生的平均，虚线是每学期所有人的平均。来自 /api/profiles/snapshots/&#123;id&#125;（student_profile_snapshot）。</Source>
        </section>

        <section id="usage" className="chapter">
          <h2>
            <Say>{usageTitle(board.usage)}</Say>
          </h2>
          <div className="pair">
            <UsageDots usage={board.usage} />
            <UsageByTarget board={board} />
          </div>
          <Source>
            一个点是一次互动。样本只有几十次，所以写次数，不写百分比，也不受上方筛选影响。来自
            /api/recommendations/funnel（rec_feedback_log、v_rec_funnel_analytics）。
          </Source>
        </section>

        <section id="todo" className="chapter">
          <h2>
            <Say>{todoTitle(queue.length, students.filter((s) => s.dirty).length)}</Say>
          </h2>
          <ol className="todo">
            {queue.map((p) => (
              <li
                key={p.id}
                className={linked.both(p.studentId, p.tag)}
                onPointerEnter={() => linked.hover({ tag: p.tag })}
                onPointerLeave={() => linked.hover({})}
              >
                <b>{p.tag}</b>
                <span>{p.studentName}</span>
                <p>{p.evidence}</p>
                <small>
                  {p.row.need.length ? `${p.row.need.length} 个机会要求，` : '没有机会要求，'}
                  通过后具备的人从 {p.row.have.length} 名变成 {p.row.have.length + 1} 名
                </small>
                <a href="/">去审核</a>
              </li>
            ))}
          </ol>
          <Source>按标签缺口从大到小排列，是否通过仍要看佐证。来自 /api/tags/reviews/pending（student_tag）。</Source>
        </section>

        <section id="trust" className="chapter">
          <h2>
            <Say>{`${trustTitle(students, board.mismatched)}，${visitTitle(visits, board.visitsCut)}`}</Say>
          </h2>
          <VisitTable visits={visits} linked={linked} />
          <Source>
            画像最近刷新于 {board.refreshedAt}。{visits.length > 6 && '表里只列最近 6 次。'}来自 /api/observatory/summary（student_profile_wide 对照
            v_student_profile_realtime）和 /api/privacy/access-logs（profile_access_log）。
          </Source>
        </section>
      </main>
    </div>
  );
}

/** Marks the chapter being read, and lets ← → turn the page while presenting. */
function useChapter() {
  const [current, setCurrent] = useState<string>(CHAPTERS[0][0]);
  useEffect(() => {
    const read = () => {
      const passed = CHAPTERS.filter(([id]) => document.getElementById(id)!.getBoundingClientRect().top < innerHeight / 3);
      setCurrent((last(passed) ?? CHAPTERS[0])[0]);
    };
    const turn = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.target instanceof HTMLInputElement) return;
      const i = CHAPTERS.findIndex(([id]) => id === current) + (e.key === 'ArrowRight' ? 1 : -1);
      if (CHAPTERS[i]) document.getElementById(CHAPTERS[i][0])!.scrollIntoView();
    };
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('keydown', turn);
    return () => {
      window.removeEventListener('scroll', read);
      window.removeEventListener('keydown', turn);
    };
  }, [current]);
  return current;
}

const LANES: [string, (s: Student) => number | null][] = [
  ['综合指数', (s) => s.overall],
  ['学业基础', (s) => s.academic],
  ['工程技能', (s) => s.skill],
  ['学科竞赛', (s) => s.competition],
  ['科研潜力', (s) => s.research],
];

function Spread({ students, linked, picked }: { students: Student[]; linked: Linked; picked?: Student }) {
  const lit = linked.lit?.students;
  const grades = [...new Set(students.map((s) => s.grade))].sort();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [LANE, LABEL, NONE, END, R] = [92, 120, 110, 84, 6.5];
  const x = (v: number) => LABEL + NONE + (v / 100) * (width - LABEL - NONE - END);
  const height = LANES.length * LANE + 28;

  const lanes = LANES.map(([label, read], i) => {
    const y = i * LANE + LANE / 2;
    const placed: { s: Student; v: number | null; x: number; y: number }[] = [];
    let missing = 0;
    for (const s of [...students].sort((a, b) => (read(b) ?? -1) - (read(a) ?? -1))) {
      const v = read(s);
      if (v === null) {
        placed.push({ s, v, x: LABEL + 12 + missing++ * (R * 2 + 3), y });
        continue;
      }
      const step = R * 2 + 1.5;
      let k = 0;
      const offset = () => (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
      while (placed.some((p) => Math.hypot(p.x - x(v), p.y - (y + offset())) < step)) k++;
      placed.push({ s, v, x: x(v), y: y + offset() });
    }
    return { label, y, placed };
  });
  const nameable = lanes[0].placed;
  const extremes = [...new Set([nameable[0], last(nameable)])];

  return (
    <div ref={ref} className="chart">
      <p className="legend">
        {grades.map((g, i) => (
          <span key={g}>
            <i className={`dot ${i ? 'have' : 'need'}`} />
            {g} 级 {students.filter((s) => s.grade === g).length} 人
          </span>
        ))}
      </p>
      {width > 0 && (
        <svg width={width} height={height}>
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v} className="axis">
              <line x1={x(v)} x2={x(v)} y1={0} y2={height - 26} />
              <text x={x(v)} y={height - 8} textAnchor="middle">
                {v}
              </text>
            </g>
          ))}
          <text className="axis-note" x={LABEL + 6} y={height - 8}>
            没有记录
          </text>
          {lanes.map((l) => (
            <g key={l.label}>
              <line className="lane" x1={0} x2={width} y1={l.y + LANE / 2} y2={l.y + LANE / 2} />
              <text className="lane-name" x={0} y={l.y + 5}>
                {l.label}
              </text>
            </g>
          ))}
          {picked && (
            <polyline
              className="profile"
              points={lanes.map((l) => l.placed.find((p) => p.s === picked)!).map((p) => `${p.x},${p.y}`).join(' ')}
            />
          )}
          {lanes.map((l) =>
            l.placed.map((p) => (
              <g
                key={l.label + p.s.id}
                className={`person ${grades.indexOf(p.s.grade) ? 'junior' : ''} ${linked.student(p.s.id)}`}
                onPointerEnter={() => linked.hover({ student: p.s.id })}
                onPointerLeave={() => linked.hover({})}
                onClick={() => linked.pin({ student: p.s.id })}
              >
                <title>{`${p.s.name}，${l.label} ${p.v === null ? '没有记录' : f1(p.v)}`}</title>
                <circle className="hit-area" cx={p.x} cy={p.y} r={12} />
                <circle cx={p.x} cy={p.y} r={R} />
              </g>
            ))
          )}
          {!lit &&
            extremes.map(
              (p) =>
                p && (
                  <text key={p.s.id} className="callout" x={p.x} y={p.y - 14} textAnchor="middle">
                    {p.s.name} {f1(p.v!)}
                  </text>
                )
            )}
          {lit?.size === 1 &&
            lanes.map((l) => {
              const p = l.placed.find((q) => lit.has(q.s.id))!;
              return (
                <text key={l.label} className="callout lit" x={p.x + 12} y={p.y + 5}>
                  {l === lanes[0] ? p.s.name : ''} {p.v === null ? '' : f1(p.v)}
                </text>
              );
            })}
        </svg>
      )}
    </div>
  );
}

function Growth({ students, linked }: { students: Student[]; linked: Linked }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const { terms, cohort, run } = growth(students);
  const [H, TOP, BOTTOM, L, RIGHT] = [440, 16, 48, 44, 210];
  const x = (id: number) => {
    const i = terms.findIndex((t) => t.id === id);
    return L + 40 + (i / Math.max(1, terms.length - 1)) * (width - L - 40 - RIGHT);
  };
  // lines show change, so the axis starts just below the lowest score instead of at 0
  const floor = Math.floor(Math.min(...students.flatMap((s) => s.terms.map((t) => t.value))) / 20) * 20;
  const y = (v: number) => TOP + (1 - (v - floor) / (100 - floor)) * (H - TOP - BOTTOM);
  const ticks = [0, 20, 40, 60, 80, 100].filter((v) => v >= floor);
  const alone = linked.lit?.students.size === 1 ? students.find((s) => linked.lit!.students.has(s.id)) : undefined;
  const runTerms = cohort[0].terms;
  const ends = [
    { text: `同一批 ${cohort.length} 人平均 ${f1(last(run)!)}`, v: last(run)!, className: 'run' },
    { text: `所有人平均 ${f1(last(terms)!.mean)}`, v: last(terms)!.mean, className: 'naive' },
  ];
  return (
    <div ref={ref} className="chart" style={{ height: H }}>
      {width > 0 && (
        <svg width={width} height={H}>
          {ticks.map((v) => (
            <g key={v} className="axis">
              <line x1={L} x2={width - RIGHT + 20} y1={y(v)} y2={y(v)} />
              <text x={L - 12} y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {terms.map((t) => (
            <text key={t.id} className="term" x={x(t.id)} y={H - 20} textAnchor="middle">
              {t.name}，{t.n} 人有快照
            </text>
          ))}
          {students.map((s) => (
            <g
              key={s.id}
              className={`line ${linked.student(s.id)}`}
              onPointerEnter={() => linked.hover({ student: s.id })}
              onPointerLeave={() => linked.hover({})}
              onClick={() => linked.pin({ student: s.id })}
            >
              <title>{`${s.name}：${s.terms.map((t) => `${t.term} ${f1(t.value)}`).join('，')}`}</title>
              <polyline points={s.terms.map((t) => `${x(t.termId)},${y(t.value)}`).join(' ')} />
              {s.terms.map((t) => (
                <circle key={t.termId} cx={x(t.termId)} cy={y(t.value)} r={4} />
              ))}
            </g>
          ))}
          <polyline className="naive" points={terms.map((t) => `${x(t.id)},${y(t.mean)}`).join(' ')} />
          <polyline className="run" points={runTerms.map((t, i) => `${x(t.termId)},${y(run[i])}`).join(' ')} />
          {runTerms.map((t, i) => (
            <g key={t.termId} className="run-point">
              <circle cx={x(t.termId)} cy={y(run[i])} r={6} />
              {i < runTerms.length - 1 && (
                <text x={x(t.termId)} y={y(run[i]) + 28} textAnchor="middle">
                  {f1(run[i])}
                </text>
              )}
            </g>
          ))}
          {alone && (
            <text
              className="callout lit"
              x={x(last(alone.terms)!.termId) - 12}
              y={y(last(alone.terms)!.value) + (last(alone.terms)!.value > last(run)! ? -12 : 24)}
              textAnchor="end"
            >
              {alone.name} {f1(last(alone.terms)!.value)}
            </text>
          )}
          {ends.map((e) => (
            <text key={e.className} className={`end ${e.className}`} x={width - RIGHT + 28} y={y(e.v) + 5}>
              {e.text}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}

function UsageByTarget({ board }: { board: Board }) {
  const used = board.targets
    .filter((t) => t.seen || t.opened || t.saved || t.applied)
    .sort((a, b) => b.applied - a.applied || b.saved - a.saved || b.opened - a.opened)
    .slice(0, 8);
  return (
    <table className="by-target">
      <thead>
        <tr>
          <th>互动最深的机会</th>
          <th>曝光</th>
          <th>点击</th>
          <th>收藏</th>
          <th>申请</th>
        </tr>
      </thead>
      <tbody>
        {used.map((t) => (
          <tr key={t.key}>
            <td title={t.name}>{t.name}</td>
            <td>{t.seen}</td>
            <td>{t.opened}</td>
            <td>{t.saved}</td>
            <td>{t.applied}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

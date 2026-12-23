// PROTOTYPE variant B: one row per student. The table is the dashboard and everything fits one screen.
import { Fragment, useState } from 'react';
import {
  f1,
  growth,
  growthTitle,
  last,
  reviewQueue,
  spreadTitle,
  todoTitle,
  trustTitle,
  usageTitle,
  visitTitle,
  type Student,
} from './data';
import { axisMax, GapChart, Rail, Say, Source, UsageDots, useLinked, VisitTable, type ViewProps } from './shared';

const SCORES = [
  ['academic', '学业'],
  ['skill', '技能'],
  ['competition', '竞赛'],
  ['research', '科研'],
] as const;
type Column = 'gpa' | 'overall' | (typeof SCORES)[number][0];

export function Overview(props: ViewProps) {
  const { board, students, rows, filterBar, sel } = props;
  const linked = useLinked(props);
  const [sort, setSort] = useState<{ by: Column; up: boolean }>({ by: 'overall', up: false });

  // students without a record go last in either direction
  const sorted = [...students].sort((a, b) => {
    const [x, y] = [a[sort.by], b[sort.by]];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return sort.up ? x - y : y - x;
  });
  const queue = reviewQueue(board, students, rows);
  const ids = new Set(students.map((s) => s.id));
  const visits = board.visits.filter((v) => ids.has(v.studentId));
  const terms = [...new Set(board.students.flatMap((s) => s.terms.map((t) => t.termId)))].sort((a, b) => a - b);
  const low = Math.min(...board.students.flatMap((s) => s.terms.map((t) => t.value)));
  const capped = students.filter((s) => s.skill === 100).length;

  const heading = (by: Column, label: string, className = '') => (
    <th
      className={className}
      aria-sort={sort.by === by ? (sort.up ? 'ascending' : 'descending') : undefined}
    >
      <button onClick={() => setSort({ by, up: sort.by === by && !sort.up })}>{label}</button>
    </th>
  );

  return (
    <div className="page slim-page overview">
      <Rail slim pending={board.pending.length} />
      <main>
        <header className="masthead">
          <h1>{todoTitle(queue.length, students.filter((s) => s.dirty).length)}</h1>
          {filterBar}
        </header>

        <div className="upper">
          <section>
            <h2>{spreadTitle(students)}</h2>
            <table className="roster">
              <thead>
                <tr>
                  <th>学生</th>
                  <th>方向与年级</th>
                  {heading('gpa', 'GPA', 'num')}
                  {heading('overall', '综合指数', 'wide')}
                  {SCORES.map(([key, label]) => (
                    <Fragment key={key}>{heading(key, label)}</Fragment>
                  ))}
                  <th>成长</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((s) => (
                  <tr
                    key={s.id}
                    className={linked.student(s.id)}
                    onPointerEnter={() => linked.hover({ student: s.id })}
                    onPointerLeave={() => linked.hover({})}
                  >
                    <th scope="row">
                      <button aria-pressed={sel.student === s.id} onClick={() => linked.pin({ student: s.id })}>
                        {s.name}
                      </button>
                    </th>
                    <td>
                      {s.track} {s.grade}
                    </td>
                    <td className="num">{s.gpa.toFixed(2)}</td>
                    <td className="wide">
                      <div>
                        <b>{f1(s.overall)}</b>
                        <Strip value={s.overall} />
                      </div>
                    </td>
                    {SCORES.map(([key]) => (
                      <td key={key}>
                        <Strip value={s[key]} />
                      </td>
                    ))}
                    <td>
                      <Spark student={s} terms={terms} low={low} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Source>
              每个点是一名学生在 0 到 100 上的位置。{capped > 0 && `${capped} 人的技能分到了 100 分上限。`}
              {growthTitle(growth(students))}。来自 student_profile_wide 和 student_profile_snapshot。
            </Source>
          </section>

          <section>
            <h2>
              {rows[0].gap > 0 ? `${rows[0].name}缺口最大` : '没有供不应求的标签'}
            </h2>
            <GapChart
              rows={rows.slice(0, 10)}
              opportunities={board.targets.length}
              students={students.length}
              max={axisMax(rows)}
              linked={linked}
            />
            <Source>
              {rows.length} 个标签里缺口最大的 10 个，按占比之差排序，空心圈是待审标签通过后的位置。来自 target_tag_req 和 student_profile_wide。
            </Source>
          </section>
        </div>

        <div className="lower">
          <section>
            <h2>{queue[0] ? `先看${queue[0].studentName}的${queue[0].tag}` : '没有标签等审核'}</h2>
            <ul className="queue">
              {queue.slice(0, 7).map((p) => (
                <li
                  key={p.id}
                  className={linked.both(p.studentId, p.tag)}
                  onPointerEnter={() => linked.hover({ tag: p.tag })}
                  onPointerLeave={() => linked.hover({})}
                >
                  <a href="/" title={p.evidence}>
                    {p.tag}
                  </a>
                  <span>{p.studentName}</span>
                  <span className="num">{p.row.need.length ? `${p.row.need.length} 个机会要求` : '没有机会要求'}</span>
                </li>
              ))}
            </ul>
            <Source>缺口大的标签排在前面，是否通过仍要看佐证。来自 student_tag。</Source>
          </section>
          <section>
            <h2>
              <Say>{usageTitle(board.usage)}</Say>
            </h2>
            <UsageDots usage={board.usage} />
            <Source>一个点是一次互动，不受筛选影响。来自 rec_feedback_log。</Source>
          </section>
          <section>
            <h2>{visitTitle(visits, board.visitsCut)}</h2>
            <VisitTable visits={visits} linked={linked} />
            <Source>
              {visits.length > 6 && '表里只列最近 6 次。'}
              {trustTitle(students, board.mismatched)}，最近刷新于 {board.refreshedAt}。来自 profile_access_log。
            </Source>
          </section>
        </div>
      </main>
    </div>
  );
}

function Strip({ value }: { value: number | null }) {
  if (value === null) return <span className="strip none">无记录</span>;
  return (
    <span className="strip">
      <i className="dot need" style={{ left: `${value}%` }} />
      <em style={value > 50 ? { right: `calc(${100 - value}% + 9px)` } : { left: `calc(${value}% + 9px)` }}>{f1(value)}</em>
    </span>
  );
}

function Spark({ student, terms, low }: { student: Student; terms: number[]; low: number }) {
  const [w, h] = [62, 24];
  const at = (id: number, v: number) => [
    4 + (terms.indexOf(id) / Math.max(1, terms.length - 1)) * (w - 8),
    h - 4 - ((v - low) / (100 - low)) * (h - 8),
  ];
  const points = student.terms.map((t) => at(t.termId, t.value));
  const rise = student.terms.length > 1 ? last(student.terms)!.value - student.terms[0].value : null;
  return (
    <span className="spark">
      <svg width={w} height={h} aria-hidden>
        <polyline points={points.map((p) => p.join()).join(' ')} />
        {points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i === points.length - 1 ? 3 : 2} />
        ))}
      </svg>
      <em>{rise === null ? (points.length ? '仅一期' : '无快照') : `${rise >= 0 ? '+' : ''}${f1(rise)}`}</em>
    </span>
  );
}

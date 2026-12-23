// PROTOTYPE variant C: one picture with tags as the axis. An abacus: every rod is a tag, every bead on the
// left is an opportunity that asks for it (target_tag_req), every bead on the right a student who holds it (approved_tags_json).
import { useState, type ReactNode } from 'react';
import {
  bestStudent,
  bestTarget,
  f1,
  growth,
  growthTitle,
  KIND_LABEL,
  KINDS,
  reviewQueue,
  todoTitle,
  trustTitle,
  usageTitle,
  visitTitle,
  type Board,
  type Student,
  type TagRow,
  type Target,
  type TermScore,
} from './data';
import { axisMax, moduleNames, Rail, Say, Source, useWidth, type Sel, type ViewProps } from './shared';

const ROD = 16;
const SPLIT = 20;
const HEAD = 60;
const LEFT = 330;
const RIGHT = 226;
const GUTTER = 72;
const SPINE = 190;
const KIND_ROW = 24;
const STUDENT_ROW = 51;

export function Atlas({ board, students, rows, filterBar, sel, pin }: ViewProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<Sel>({});
  const active: Sel = hover.tag
    ? hover
    : hover.student || hover.target
      ? { student: sel.student, target: sel.target, ...hover }
      : sel;
  const tag = rows.find((r) => r.name === active.tag);
  const chosenStudent = tag ? undefined : students.find((s) => s.id === active.student);
  const chosenTarget = tag ? undefined : board.targets.find((t) => t.key === active.target);
  const student = chosenStudent ?? (chosenTarget && bestStudent(chosenTarget, students));
  const target = chosenTarget ?? (chosenStudent && bestTarget(chosenStudent, board.targets));
  const busy = Boolean(tag || student || target);

  const queue = reviewQueue(board, students, rows);
  const shownIds = new Set(students.map((s) => s.id));
  const visits = board.visits.filter((v) => shownIds.has(v.studentId));
  const masked = visits.find((v) => v.hidden.length);

  // geometry
  const height = rows.length * ROD + SPLIT;
  const track = Math.max(80, (width - LEFT - RIGHT - 2 * GUTTER - SPINE) / 2);
  const x = {
    outL: LEFT + GUTTER,
    beamL: LEFT + GUTTER + track,
    beamR: LEFT + GUTTER + track + SPINE,
    outR: LEFT + GUTTER + 2 * track + SPINE,
  };
  const max = axisMax(rows);
  const surplusFrom = rows.findIndex((r) => r.gap <= 0);
  const rodY = (i: number) => HEAD + (i + 0.5) * ROD + (surplusFrom >= 0 && i >= surplusFrom ? SPLIT : 0);
  const rowOf = new Map(rows.map((r, i) => [r.name, i]));
  const pitchL = track / board.targets.length / max;
  const pitchR = track / students.length / max;
  const leftX = (k: number) => x.beamL - (k + 1) * pitchL;
  const rightX = (k: number) => x.beamR + (k + 1) * pitchR;
  const targetRow = (height - KINDS.length * KIND_ROW) / board.targets.length;
  const targetY = (t: Target) =>
    HEAD + (KINDS.indexOf(t.kind) + 1) * KIND_ROW + (board.targets.indexOf(t) + 0.5) * targetRow;
  const studentY = (s: Student) => HEAD + (students.indexOf(s) + 0.5) * STUDENT_ROW - 6;

  // threads from the names to the beads: the join path
  const threads: { d: string; kind: 'hit' | 'miss' | 'rest' }[] = [];
  const fromTarget = (t: Target, name: string, kind: 'hit' | 'miss' | 'rest') => {
    const i = rowOf.get(name)!;
    const [y0, y1] = [targetY(t), rodY(i)];
    const [x0, x1] = [LEFT + 6, x.outL];
    threads.push({
      kind,
      d: `M${x0} ${y0}C${x0 + GUTTER / 2} ${y0} ${x1 - GUTTER / 2} ${y1} ${x1} ${y1}H${leftX(rows[i].need.indexOf(t))}`,
    });
  };
  const fromStudent = (s: Student, name: string, kind: 'hit' | 'miss' | 'rest') => {
    const i = rowOf.get(name)!;
    const at = [...rows[i].have, ...rows[i].waiting].indexOf(s);
    const [y0, y1] = [studentY(s), rodY(i)];
    const [x0, x1] = [x.outR + GUTTER - 8, x.outR];
    threads.push({
      kind,
      d: `M${x0} ${y0}C${x0 - GUTTER / 2} ${y0} ${x1 + GUTTER / 2} ${y1} ${x1} ${y1}H${rightX(at)}`,
    });
  };
  const shared = student && target ? target.req.filter((n) => student.tags.includes(n)) : [];
  if (tag) {
    tag.need.forEach((t) => fromTarget(t, tag.name, 'hit'));
    tag.have.forEach((s) => fromStudent(s, tag.name, 'hit'));
    tag.waiting.forEach((s) => fromStudent(s, tag.name, 'miss'));
  } else if (student && target) {
    student.tags.filter((n) => !shared.includes(n)).forEach((n) => fromStudent(student, n, 'rest'));
    student.pending.forEach((n) => fromStudent(student, n, target.req.includes(n) ? 'miss' : 'rest'));
    target.req.filter((n) => !shared.includes(n)).forEach((n) => fromTarget(target, n, 'miss'));
    shared.forEach((n) => {
      fromTarget(target, n, 'hit');
      fromStudent(student, n, 'hit');
    });
  }

  const beadTone = (row: TagRow, who: Student | Target, i: number) => {
    if (tag) return row === tag ? 'hit' : 'dim';
    if (!busy) return i || row.gap <= 0 ? '' : 'hit';
    if (who !== student && who !== target) return 'dim';
    return shared.includes(row.name) ? 'hit' : '';
  };
  const rodTone = (row: TagRow, i: number) => {
    if (tag) return row === tag ? 'hit' : 'dim';
    if (!busy) return i || row.gap <= 0 ? '' : 'hit';
    if (shared.includes(row.name)) return 'hit';
    return target?.req.includes(row.name) || student?.tags.includes(row.name) || student?.pending.includes(row.name)
      ? ''
      : 'dim';
  };
  const pickStudent = (s: Student) =>
    pin({ student: sel.student === s.id ? undefined : s.id, target: sel.target });
  const pickTarget = (t: Target) => pin({ student: sel.student, target: sel.target === t.key ? undefined : t.key });
  const top = rows[0];

  return (
    <div className="page slim-page atlas">
      <Rail slim pending={board.pending.length} />
      <main>
        <h1>
          {top.gap > 0
            ? `缺口最大的是${top.name}，${top.need.length} 个机会要求，${top.have.length ? `只有 ${top.have.length} 名学生具备` : '还没有学生具备'}`
            : '每个标签具备的比例，都不低于机会的要求'}
        </h1>
        <div className="explain" aria-live="polite">
          {tag ? (
            <TagNote row={tag} board={board} students={students} />
          ) : student && target ? (
            <PairNote
              student={student}
              target={target}
              board={board}
              lead={chosenStudent && chosenTarget ? 'pair' : chosenStudent ? 'student' : 'target'}
            />
          ) : (
            <p>
              每根横杆是一个标签，左边的珠子是要求它的机会，右边的珠子是具备它的学生，空心珠是待审核的申报。越靠外占比越高，两边可以直接比。
              <span className="sum">点任意一个名字，看它连着谁。先点学生、再点机会，看这一对为什么匹配。</span>
            </p>
          )}
        </div>
        {filterBar}

        <div className="canvas" ref={ref} style={{ height: HEAD + height }}>
          {width > 0 && (
            <>
              <svg width={width} height={HEAD + height} aria-hidden>
                {[1, 0.5, 0].map((k) => (
                  <g key={k} className="axis">
                    <text x={x.beamL - k * track} y={HEAD - 10} textAnchor={k ? 'middle' : 'end'}>
                      {Math.round(max * k * 1000) / 10}%
                    </text>
                    <text x={x.beamR + k * track} y={HEAD - 10} textAnchor={k ? 'middle' : 'start'}>
                      {Math.round(max * k * 1000) / 10}%
                    </text>
                  </g>
                ))}
                {rows.map((r, i) => (
                  <g key={r.name} className={`rod ${rodTone(r, i)}`} style={{ transform: `translateY(${rodY(i)}px)` }}>
                    <line x1={x.outL} x2={x.beamL} />
                    <line x1={x.beamR} x2={x.outR} />
                    {shared.includes(r.name) && <line className="through" x1={x.beamL} x2={x.beamR} />}
                  </g>
                ))}
                {[x.beamL, x.beamR].map((v) => (
                  <line key={v} className="beam" x1={v} x2={v} y1={HEAD} y2={HEAD + height} />
                ))}
                {threads.map((t) => (
                  <path key={t.d} className={`thread ${t.kind}`} d={t.d} />
                ))}
                {rows.map((r, i) => (
                  <g key={r.name} className="beads" style={{ transform: `translateY(${rodY(i)}px)` }}>
                    {r.need.map((t, k) => (
                      <Bead
                        key={t.key}
                        cx={leftX(k)}
                        r={Math.min(5.5, pitchL * 0.44)}
                        tone={beadTone(r, t, i)}
                        label={`${t.name}要求${r.name}`}
                        onHover={(on) => setHover(on ? { target: t.key } : {})}
                        onPick={() => pickTarget(t)}
                      />
                    ))}
                    {[...r.have, ...r.waiting].map((s, k) => (
                      <Bead
                        key={s.id}
                        cx={rightX(k)}
                        r={Math.min(5.5, pitchR * 0.44)}
                        hollow={k >= r.have.length}
                        tone={beadTone(r, s, i)}
                        label={k < r.have.length ? `${s.name}具备${r.name}` : `${s.name}申报了${r.name}，待审核`}
                        onHover={(on) => setHover(on ? { student: s.id } : {})}
                        onPick={() => pickStudent(s)}
                      />
                    ))}
                  </g>
                ))}
              </svg>

              <p className="side-title" style={{ left: x.outL - 20, width: track + 20, textAlign: 'right' }}>
                {board.targets.length} 个机会里，要求它的占比
              </p>
              <p className="side-title" style={{ left: x.beamR, width: track + 30 }}>
                {students.length} 名学生里，具备它的占比
              </p>
              {surplusFrom > 0 && (
                <p className="split" style={{ top: rodY(surplusFrom) - ROD / 2 - SPLIT + 5, left: x.outL, width: x.outR - x.outL }}>
                  <span>以下标签，供给不低于需求</span>
                </p>
              )}
              {rows.map((r, i) => (
                <button
                  key={r.name}
                  className={`tag ${rodTone(r, i)}`}
                  aria-pressed={sel.tag === r.name}
                  style={{ transform: `translate(${x.beamL}px, ${rodY(i) - ROD / 2}px)`, width: SPINE, height: ROD }}
                  onPointerEnter={() => setHover({ tag: r.name })}
                  onPointerLeave={() => setHover({})}
                  onFocus={() => setHover({ tag: r.name })}
                  onBlur={() => setHover({})}
                  onClick={() => pin(sel.tag === r.name ? {} : { tag: r.name })}
                >
                  <i>{r.need.length}</i>
                  <span>{r.name}</span>
                  <i>{r.have.length}</i>
                </button>
              ))}

              <div className="targets" style={{ width: LEFT }}>
                <header style={{ height: HEAD }}>
                  <h2>{usageTitle(board.usage)}</h2>
                  <p>
                    {student
                      ? `下面是${student.name}对每个机会的匹配分`
                      : `曝光 ${board.usage.seen}，点击 ${board.usage.opened}，收藏 ${board.usage.saved}，申请 ${board.usage.applied}，下面标出走到哪一步`}
                  </p>
                </header>
                {KINDS.map((kind) => (
                  <section key={kind}>
                    <h3 style={{ height: KIND_ROW }}>{KIND_LABEL[kind]}</h3>
                    {board.targets
                      .filter((t) => t.kind === kind)
                      .map((t) => {
                        const rec = student?.recs.get(t.key);
                        const on = t === target || tag?.need.includes(t);
                        return (
                          <button
                            key={t.key}
                            className={`target ${on ? 'on' : ''} ${tag && !on ? 'dim' : ''}`}
                            aria-pressed={sel.target === t.key}
                            title={t.name}
                            style={{ height: targetRow }}
                            onPointerEnter={() => setHover({ target: t.key })}
                            onPointerLeave={() => setHover({})}
                            onFocus={() => setHover({ target: t.key })}
                            onBlur={() => setHover({})}
                            onClick={() => pickTarget(t)}
                          >
                            {rec ? (
                              <i className={`score ${rec.rank_no === 1 ? 'first' : ''}`}>{f1(rec.total_score)}</i>
                            ) : (
                              <i>{furthest(t)}</i>
                            )}
                            <span>{t.name}</span>
                          </button>
                        );
                      })}
                  </section>
                ))}
              </div>

              <div className="students" style={{ left: x.outR + GUTTER, width: RIGHT }}>
                <header style={{ height: HEAD - 6 }}>
                  <h2>
                    <Say>{chosenTarget ? '每名学生和这个机会的匹配分' : growthTitle(growth(students))}</Say>
                  </h2>
                </header>
                {students.map((s) => {
                  const on = s === student || tag?.have.includes(s) || tag?.waiting.includes(s);
                  const value = chosenTarget ? s.recs.get(chosenTarget.key)!.total_score : s.overall;
                  return (
                    <button
                      key={s.id}
                      className={`student ${on ? 'on' : ''} ${tag && !on ? 'dim' : ''}`}
                      aria-pressed={sel.student === s.id}
                      style={{ height: STUDENT_ROW }}
                      onPointerEnter={() => setHover({ student: s.id })}
                      onPointerLeave={() => setHover({})}
                      onFocus={() => setHover({ student: s.id })}
                      onBlur={() => setHover({})}
                      onClick={() => pickStudent(s)}
                    >
                      <span className="who">
                        <b>{s.name}</b>
                        <small>
                          {s.track} {s.grade}
                        </small>
                        <i>{f1(value)}</i>
                      </span>
                      <Trail value={value} past={chosenTarget ? [] : s.terms.slice(0, -1)} width={RIGHT} />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <footer className="facts">
          <div>
            <h2>{todoTitle(queue.length, students.filter((s) => s.dirty).length)}</h2>
            {queue[0] && (
              <p>
                先看{queue[0].studentName}的{queue[0].tag}，{queue[0].row.need.length} 个机会要求它。
                <a href="/">去审核</a>
              </p>
            )}
          </div>
          <div>
            <h2>{trustTitle(students, board.mismatched)}</h2>
            <p>最近刷新于 {board.refreshedAt}</p>
          </div>
          <div>
            <h2>{visitTitle(visits, board.visitsCut)}</h2>
            {masked && (
              <p>
                {masked.viewer}查看{masked.studentName}时，{moduleNames(masked.hidden)}不可见
              </p>
            )}
          </div>
          <Source>
            要求来自 /api/recommendations/student/&#123;id&#125;（target_tag_req），具备来自 /api/profiles/students（student_profile_wide），
            互动次数来自 /api/recommendations/funnel，不受筛选影响。
          </Source>
        </footer>
      </main>
    </div>
  );
}

function Bead(p: {
  cx: number;
  r: number;
  tone: string;
  hollow?: boolean;
  label: string;
  onHover: (on: boolean) => void;
  onPick: () => void;
}) {
  return (
    <g
      className={`bead ${p.tone} ${p.hollow ? 'hollow' : ''}`}
      style={{ transform: `translateX(${p.cx}px)` }}
      onPointerEnter={() => p.onHover(true)}
      onPointerLeave={() => p.onHover(false)}
      onClick={p.onPick}
    >
      <title>{p.label}</title>
      <circle className="hit-area" r={ROD / 2} />
      <circle r={p.hollow ? p.r - 0.75 : p.r} />
    </g>
  );
}

/** The number beside the name on 0 to 100, and where the student stood in earlier terms. */
function Trail({ value, past, width }: { value: number; past: TermScore[]; width: number }) {
  const at = (v: number) => 5 + (v / 100) * (width - 10);
  return (
    <svg className="trail" width={width} height={14} aria-hidden>
      <line x1={0} x2={width} y1={7} y2={7} />
      {past.length > 0 && <line className="path" x1={at(past[0].value)} x2={at(value)} y1={7} y2={7} />}
      {past.map((t) => (
        <circle key={t.termId} className="past" cx={at(t.value)} cy={7} r={3} />
      ))}
      <circle cx={at(value)} cy={7} r={4.5} />
    </svg>
  );
}

/** The deepest step anyone took with this opportunity. Dismissals and ratings are not steps. */
const furthest = (t: Target) =>
  t.applied ? `申请 ${t.applied}` : t.saved ? `收藏 ${t.saved}` : t.opened ? `点击 ${t.opened}` : t.seen ? `曝光 ${t.seen}` : '';

const pct = (w: number) => `${Math.round(w * 100)}%`;
function PairNote({
  student,
  target,
  board,
  lead,
}: {
  student: Student;
  target: Target;
  board: Board;
  lead: 'pair' | 'student' | 'target';
}) {
  const rec = student.recs.get(target.key)!;
  const w = board.weights.get(target.kind)!;
  const missing = rec.missing_tags_json.map((n) => (student.pending.includes(n) ? `${n}（已申报，待审核）` : n));
  const s = <b>{student.name}</b>;
  const t = <b>{target.kind === 'MENTOR' ? target.name : `「${target.name}」`}</b>;
  const opening: Record<typeof lead, ReactNode> = {
    pair: <>{s}和{t}匹配 </>,
    student: <>{s}最匹配的是{KIND_LABEL[target.kind]}{t}，</>,
    target: <>和{t}最匹配的学生是{s}，</>,
  };
  return (
    <p>
      {opening[lead]}
      <b>{f1(rec.total_score)}</b> 分。要求的 {target.req.length} 个标签命中{' '}
      {rec.matched_tags_json.length} 个{missing.length ? `，还缺${missing.join('、')}` : '，全部具备'}。
      <span className="sum">
        匹配分 = 标签 {f1(rec.tag_match_score)} × {pct(w.w_tag_match)} + 学业 {f1(rec.academic_fit_score)} ×{' '}
        {pct(w.w_academic_fit)} + 科研竞赛 {f1(rec.research_comp_score)} × {pct(w.w_research_comp)} + 历史偏好{' '}
        {f1(rec.feedback_pref_score)} × {pct(w.w_feedback_pref)}
      </span>
    </p>
  );
}

function TagNote({ row, board, students }: { row: TagRow; board: Board; students: Student[] }) {
  return (
    <p>
      <b>{row.name}</b>：{board.targets.length} 个机会里 {row.need.length} 个要求，{students.length} 名学生里{' '}
      {row.have.length} 名具备{row.have.length > 0 && row.have.length <= 4 && `（${row.have.map((s) => s.name).join('、')}）`}。
      {row.waiting.length > 0 && `${row.waiting.map((s) => s.name).join('、')}的申报正在等审核。`}
    </p>
  );
}

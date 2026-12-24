import { useState, type ReactNode } from 'react';
import { Choices, cx, Say } from '../../components/ui';
import { Listbox } from '../../components/Listbox';
import { setQuery, useAddress } from '../../lib/address';
import { bestStudent, bestTarget, cohortGrowth, COLUMN, growthTitle, type Board, type Student, type TagRow, type Target, type TermScore } from '../../lib/board';
import { f1, pct } from '../../lib/format';
import { KIND } from '../../lib/labels';
import { useFingers, useWidth, useWindowHeight } from '../../lib/useMedia';
import type { Funnel, FunnelRow } from '../../types';
import './abacus.css';

/** What is picked. At most one tag, or a student, or an opportunity, or a pair of the last two. */
export interface Sel {
  student?: number;
  target?: string;
  tag?: string;
}
export interface Focus {
  tag?: TagRow;
  student?: Student;
  target?: Target;
  /** Which of the pair the user chose. The other one is its best match. */
  lead: 'pair' | 'student' | 'target';
  /** Tags that the opportunity asks for and the student holds. */
  shared: string[];
}
/** A pointer over a name previews it. A picked partner stays, so a second name shows the pair. */
export function focusOn(sel: Sel, look: Sel, board: Board, students: Student[], rows: TagRow[]): Focus {
  const now = look.tag ? look : look.student || look.target ? { student: sel.student, target: sel.target, ...look } : sel;
  const tag = rows.find((r) => r.name === now.tag);
  if (tag) return { tag, lead: 'pair', shared: [] };
  const ownStudent = students.find((s) => s.id === now.student);
  const ownTarget = board.targets.find((t) => t.key === now.target);
  const student = ownStudent ?? (ownTarget && bestStudent(ownTarget, students));
  const target = ownTarget ?? (ownStudent && bestTarget(ownStudent, board.targets));
  return {
    student,
    target,
    lead: ownStudent && ownTarget ? 'pair' : ownStudent ? 'student' : 'target',
    shared: student && target ? target.req.filter((name) => student.tags.includes(name)) : [],
  };
}

const HEAD = 56;
const SPLIT = 20;
const LEFT = 330;
const RIGHT = 226;
const GUTTER = 72;
/** From this canvas width on, the names stand beside the rods and threads join them. */
const SIDE_BY_SIDE = 1060;
const FIRST = 10;

/**
 * One picture with the tags as its axis, built like an abacus. Every rod is a tag. Each bead on the left is an
 * opportunity that asks for it (target_tag_req), each on the right a student who holds it (approved_tags_json).
 * Both sides are shares, so the beads reach equally far when supply meets demand.
 */
export function Abacus(p: {
  board: Board;
  students: Student[];
  rows: TagRow[];
  usage?: Funnel;
  focus: Focus;
  sel: Sel;
  look: (at: Sel) => void;
  pick: (next: Sel) => void;
}) {
  const { board, students, focus, sel, look, pick } = p;
  const { tag, student, target, shared } = focus;
  const [ref, width] = useWidth<HTMLDivElement>();
  const fingers = useFingers();
  const windowHeight = useWindowHeight();
  const [all, setAll] = useState(false);
  // On a phone one list shows at a time.
  const side = useAddress().query.get('list') === 'students' ? 'students' : 'targets';

  const beside = width >= SIDE_BY_SIDE;
  const folded = !beside && !all && !(tag && p.rows.indexOf(tag) >= FIRST);
  const rows = folded ? p.rows.slice(0, FIRST) : p.rows;

  // geometry
  const rod = beside ? Math.max(16, Math.min(22, Math.floor((windowHeight - 322) / rows.length))) : fingers ? 44 : 28;
  const seats = Math.max(1, board.targets.length);
  const spine = width < 480 ? 182 : 190;
  const outL = beside ? LEFT + GUTTER : 0;
  const track = Math.max(60, (width - spine - (beside ? LEFT + RIGHT + 2 * GUTTER : 0)) / 2);
  const beamL = outL + track;
  const beamR = beamL + spine;
  const outR = beamR + track;
  // Both sides share one scale, in steps of a quarter.
  const max = Math.max(0.25, Math.ceil(Math.max(...p.rows.flatMap((r) => [r.needShare, r.haveShare])) * 4) / 4);
  const enough = rows.findIndex((r) => r.gap <= 0);
  const height = rows.length * rod + (enough > 0 ? SPLIT : 0);
  const rodY = (i: number) => HEAD + (i + 0.5) * rod + (enough > 0 && i >= enough ? SPLIT : 0);
  const pitchL = track / seats / max;
  const pitchR = track / students.length / max;
  const beadL = (k: number) => beamL - (k + 1) * pitchL;
  const beadR = (k: number) => beamR + (k + 1) * pitchR;
  const kindRow = 22;
  const targetRow = (height - COLUMN.length * kindRow) / seats;
  const targetY = (t: Target) => HEAD + (COLUMN.indexOf(t.kind) + 1) * kindRow + (board.targets.indexOf(t) + 0.5) * targetRow;
  // Twelve rows fill the column. Fewer keep the same height instead of spreading out.
  const studentRow = height / Math.max(students.length, 12);
  const studentY = (s: Student) => HEAD + students.indexOf(s) * studentRow + 14;

  // threads: how a name reaches its tags
  type Tone = 'hit' | 'miss' | 'rest';
  const threads: { d: string; tone: Tone }[] = [];
  const bend = (x0: number, y0: number, x1: number, y1: number) => {
    const half = (x1 - x0) / 2;
    return `M${x0} ${y0}C${x0 + half} ${y0} ${x1 - half} ${y1} ${x1} ${y1}H`;
  };
  const fromTarget = (t: Target, name: string, tone: Tone) => {
    const i = rows.findIndex((r) => r.name === name);
    threads.push({ tone, d: bend(LEFT + 6, targetY(t), outL, rodY(i)) + beadL(rows[i].need.indexOf(t)) });
  };
  const fromStudent = (s: Student, name: string, tone: Tone) => {
    const i = rows.findIndex((r) => r.name === name);
    const k = [...rows[i].have, ...rows[i].waiting].indexOf(s);
    threads.push({ tone, d: bend(outR + GUTTER - 8, studentY(s), outR, rodY(i)) + beadR(k) });
  };
  if (beside && tag) {
    tag.need.forEach((t) => fromTarget(t, tag.name, 'hit'));
    tag.have.forEach((s) => fromStudent(s, tag.name, 'hit'));
    tag.waiting.forEach((s) => fromStudent(s, tag.name, 'miss'));
  } else if (beside) {
    // Drawn in this order so that what they share lies on top.
    student?.tags.filter((n) => !shared.includes(n)).forEach((n) => fromStudent(student, n, 'rest'));
    student?.waiting.forEach((n) => fromStudent(student, n, target?.req.includes(n) ? 'miss' : 'rest'));
    target?.req.filter((n) => !shared.includes(n)).forEach((n) => fromTarget(target, n, 'miss'));
    shared.forEach((n) => {
      fromTarget(target!, n, 'hit');
      fromStudent(student!, n, 'hit');
    });
  }

  // With nothing picked, clay marks the widest gap. With a pick it marks what is connected, and the rest steps back.
  const rodTone = (r: TagRow, i: number) => {
    if (tag) return r === tag ? 'hit' : 'dim';
    if (!student && !target) return i === 0 && r.gap > 0 ? 'hit' : '';
    if (shared.includes(r.name)) return 'hit';
    return [target?.req, student?.tags, student?.waiting].some((names) => names?.includes(r.name)) ? '' : 'dim';
  };
  const beadTone = (r: TagRow, i: number, who: Student | Target) => {
    if (tag || (!student && !target)) return rodTone(r, i);
    return who !== student && who !== target ? 'dim' : shared.includes(r.name) ? 'hit' : '';
  };

  const pickTag = (r: TagRow) => pick(sel.tag === r.name ? {} : { tag: r.name });
  const pickStudent = (s: Student) => pick({ student: sel.student === s.id ? undefined : s.id, target: sel.target });
  const pickTarget = (t: Target) => pick({ student: sel.student, target: sel.target === t.key ? undefined : t.key });

  const targets = (
    <Targets
      {...{ board, focus, sel, look, usage: p.usage, fixed: beside }}
      onPick={pickTarget}
      kindRow={beside ? kindRow : 28}
      row={beside ? targetRow : fingers ? 44 : 28}
    />
  );
  const people = (
    <Students {...{ students, focus, sel, look, fixed: beside }} onPick={pickStudent} row={beside ? studentRow : fingers ? 56 : 48} />
  );

  return (
    <div className="abacus">
      <div ref={ref} className="relative" style={{ height: HEAD + height }}>
        {width > 0 && (
          <>
            <svg width={width} height={HEAD + height} aria-hidden>
              {(track < 110 ? [1, 0] : [1, 0.5, 0]).map((k) => (
                <g key={k} className="axis">
                  <text x={beamL - k * track} y={HEAD - 9} textAnchor={k === 1 && !beside ? 'start' : k ? 'middle' : 'end'}>
                    {Math.round(max * k * 1000) / 10}%
                  </text>
                  <text x={beamR + k * track} y={HEAD - 9} textAnchor={k === 1 && !beside ? 'end' : k ? 'middle' : 'start'}>
                    {Math.round(max * k * 1000) / 10}%
                  </text>
                </g>
              ))}
              {rows.map((r, i) => (
                <g key={r.name} className={cx('rail', rodTone(r, i))} style={{ transform: `translateY(${rodY(i)}px)` }}>
                  <line x1={outL} x2={beamL} />
                  <line x1={beamR} x2={outR} />
                  {shared.includes(r.name) && <line className="through" x1={beamL} x2={beamR} />}
                </g>
              ))}
              <line className="beam" x1={beamL} x2={beamL} y1={HEAD} y2={HEAD + height} />
              <line className="beam" x1={beamR} x2={beamR} y1={HEAD} y2={HEAD + height} />
              {threads.map((t) => (
                <path key={t.d} className={`thread ${t.tone}`} d={t.d} />
              ))}
              {rows.map((r, i) => (
                <g key={r.name} className="beads" style={{ transform: `translateY(${rodY(i)}px)` }}>
                  {r.need.map((t, k) => (
                    <Bead
                      key={t.key}
                      x={beadL(k)}
                      r={Math.min(5.5, pitchL * 0.44)}
                      reach={rod / 2}
                      tone={beadTone(r, i, t)}
                      label={`${t.name}要求${r.name}`}
                      onLook={(on) => look(on ? { target: t.key } : {})}
                      onPick={() => pickTarget(t)}
                    />
                  ))}
                  {[...r.have, ...r.waiting].map((s, k) => (
                    <Bead
                      key={s.id}
                      x={beadR(k)}
                      r={Math.min(5.5, pitchR * 0.44)}
                      reach={rod / 2}
                      hollow={k >= r.have.length}
                      tone={beadTone(r, i, s)}
                      label={k < r.have.length ? `${s.name}具备${r.name}` : `${s.name}申报了${r.name}，待审核`}
                      onLook={(on) => look(on ? { student: s.id } : {})}
                      onPick={() => pickStudent(s)}
                    />
                  ))}
                </g>
              ))}
            </svg>

            <p className="caption" style={beside ? { right: width - beamL, width: track + GUTTER } : { left: 0, width: width / 2 - 12 }} data-end={beside || undefined}>
              {board.targets.length} 个机会{track < 110 ? '' : '里'}，要求它的占比
            </p>
            <p className="caption" style={beside ? { left: beamR, width: track + GUTTER } : { right: 0, width: width / 2 - 12 }} data-end={!beside || undefined}>
              {students.length} 名学生{track < 110 ? '' : '里'}，具备它的占比
            </p>
            {enough > 0 && (
              <p className="split" style={{ top: rodY(enough) - rod / 2 - SPLIT + 1, left: outL, width: outR - outL }}>
                <span>以下标签，供给不低于需求</span>
              </p>
            )}

            <Listbox
              label="标签，按缺口从大到小"
              items={rows}
              picked={rows.findIndex((r) => r.name === sel.tag)}
              onLook={(r) => look(r ? { tag: r.name } : {})}
              onPick={pickTag}
            >
              {(option) =>
                rows.map((r, i) => (
                  <div
                    key={r.name}
                    {...option(i)}
                    className={cx('tag', rodTone(r, i))}
                    style={{ transform: `translate(${beamL}px, ${rodY(i) - rod / 2}px)`, width: spine, height: rod }}
                  >
                    <i>
                      {r.need.length}
                      <span className="sr-only"> 个机会要求，</span>
                    </i>
                    <b>{r.name}</b>
                    <i>
                      <span className="sr-only">，</span>
                      {r.have.length}
                      <span className="sr-only">
                        {' '}
                        名学生具备{r.waiting.length > 0 && `，${r.waiting.length} 份申报待审核`}
                      </span>
                    </i>
                  </div>
                ))
              }
            </Listbox>

            {beside && (
              <>
                <div className="absolute left-0 top-0" style={{ width: LEFT }}>
                  {targets}
                </div>
                <div className="absolute top-0" style={{ left: outR + GUTTER, width: RIGHT }}>
                  {people}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {width > 0 && !beside && (
        <>
          <button type="button" className="btn mt-3 w-full" aria-expanded={!folded} onClick={() => setAll(folded)}>
            {folded ? `显示全部 ${p.rows.length} 个标签` : `只看缺口最大的 ${FIRST} 个`}
          </button>
          <div className="mt-8 md:hidden">
            <Choices
              label="名单"
              value={side}
              onPick={(list) => setQuery({ list: list === 'students' ? list : null }, 'replace')}
              options={[
                { value: 'targets', label: `${board.targets.length} 个机会` },
                { value: 'students', label: `${students.length} 名学生` },
              ]}
            />
            <div className="mt-3">{side === 'targets' ? targets : people}</div>
          </div>
          <div className="mt-10 hidden grid-cols-2 gap-10 md:grid">
            {targets}
            {people}
          </div>
        </>
      )}
    </div>
  );
}

function Bead(p: {
  x: number;
  r: number;
  reach: number;
  tone: string;
  hollow?: boolean;
  label: string;
  onLook: (on: boolean) => void;
  onPick: () => void;
}) {
  return (
    <g
      className={cx('ball', p.tone, p.hollow && 'hollow')}
      style={{ transform: `translateX(${p.x}px)` }}
      onPointerEnter={() => p.onLook(true)}
      onPointerLeave={() => p.onLook(false)}
      onClick={p.onPick}
    >
      <title>{p.label}</title>
      <circle className="reach" r={p.reach} />
      <circle r={p.hollow ? p.r - 0.75 : p.r} />
    </g>
  );
}

interface ListProps {
  /** Beside the picture the names have to meet their threads, so the heading keeps its height. */
  fixed: boolean;
  focus: Focus;
  sel: Sel;
  look: (at: Sel) => void;
  row: number;
}

/** Left column. With a student in focus it shows their match with each opportunity, otherwise how far anyone went with it. */
function Targets(p: ListProps & { board: Board; usage?: Funnel; kindRow: number; onPick: (t: Target) => void }) {
  const { targets } = p.board;
  const { tag, student, target } = p.focus;
  const used = new Map(p.usage?.funnel.map((f) => [`${f.target_type}-${f.target_id}`, f]));
  const n = p.usage?.summary;
  return (
    <div>
      <header style={{ height: p.fixed ? HEAD : undefined }}>
        <h2>{n ? <Say>{`推荐被看到 ${n.impressions ?? 0} 次，收到 ${n.applies ?? 0} 次申请`}</Say> : '科研机会'}</h2>
        <p>
          {student
            ? `下面是${student.name}对每个机会的匹配分`
            : n && `曝光 ${n.impressions ?? 0}，点击 ${n.clicks ?? 0}，收藏 ${n.bookmarks ?? 0}，申请 ${n.applies ?? 0}，下面标出走到哪一步`}
        </p>
      </header>
      <Listbox
        label="科研机会"
        items={targets}
        picked={targets.findIndex((t) => t.key === p.sel.target)}
        onLook={(t) => p.look(t ? { target: t.key } : {})}
        onPick={p.onPick}
      >
        {(option) =>
          COLUMN.map((kind) => (
            <div key={kind} role="group" aria-label={KIND[kind].short}>
              <div role="presentation" className="kind" style={{ height: p.kindRow }}>
                {KIND[kind].short}
              </div>
              {targets.map((t, i) => {
                if (t.kind !== kind) return null;
                const rec = student?.recs.get(t.key);
                const on = t === target || tag?.need.includes(t);
                return (
                  <div key={t.key} {...option(i)} title={t.name} className={cx('target', on && 'on', tag && !on && 'dim')} style={{ height: p.row }}>
                    {rec ? <i className={cx(rec.rank_no === 1 && 'first')}>{f1(rec.total_score)}</i> : <i>{furthest(used.get(t.key))}</i>}
                    <span>{t.name}</span>
                  </div>
                );
              })}
            </div>
          ))
        }
      </Listbox>
    </div>
  );
}

/** The deepest step anyone took with an opportunity. Dismissals and ratings are not steps. */
const furthest = (u?: FunnelRow) =>
  !u
    ? ''
    : u.apply_cnt
      ? `申请 ${u.apply_cnt}`
      : u.bookmark_cnt
        ? `收藏 ${u.bookmark_cnt}`
        : u.click_cnt
          ? `点击 ${u.click_cnt}`
          : u.impression_cnt
            ? `曝光 ${u.impression_cnt}`
            : '';

/** Right column. With an opportunity picked it shows each student's match with it, otherwise the composite index. */
function Students(p: ListProps & { students: Student[]; onPick: (s: Student) => void }) {
  const { tag, student, target, lead } = p.focus;
  const against = target && lead !== 'student' ? target : undefined;
  return (
    <div>
      <header style={{ height: p.fixed ? HEAD - 6 : undefined }}>
        <h2>
          <Say>{against ? '每名学生和这个机会的匹配分' : growthTitle(cohortGrowth(p.students))}</Say>
        </h2>
      </header>
      <Listbox
        label="学生"
        items={p.students}
        picked={p.students.findIndex((s) => s.id === p.sel.student)}
        onLook={(s) => p.look(s ? { student: s.id } : {})}
        onPick={p.onPick}
      >
        {(option) =>
          p.students.map((s, i) => {
            const on = s === student || tag?.have.includes(s) || tag?.waiting.includes(s);
            const value = against ? s.recs.get(against.key)?.total_score : s.overall;
            return (
              <div
                key={s.id}
                {...option(i)}
                title={s.name}
                className={cx('student', on && 'on', tag && !on && 'dim')}
                style={{ height: p.row }}
              >
                <span>
                  <b>{s.name}</b>
                  <small>
                    {s.track} {s.grade}
                  </small>
                  <i>{value === undefined ? '没有算过' : f1(value)}</i>
                </span>
                {value !== undefined && <Trail value={value} past={against ? [] : s.terms.slice(0, -1)} />}
              </div>
            );
          })
        }
      </Listbox>
    </div>
  );
}

/** The number beside the name on a line from 0 to 100, with where the student stood in earlier terms. */
function Trail({ value, past }: { value: number; past: TermScore[] }) {
  return (
    <span className="trail" aria-hidden>
      {past.length > 0 && (
        <i className="path" style={{ left: `${Math.min(past[0].value, value)}%`, width: `${Math.abs(value - past[0].value)}%` }} />
      )}
      {past.map((t) => (
        <i key={t.termId} className="past" style={{ left: `${t.value}%` }} />
      ))}
      <i className="now" style={{ left: `${value}%` }} />
    </span>
  );
}

/** Says in words what the picture shows now. Two lines, so nothing below it moves. */
export function Note({ focus, board, students }: { focus: Focus; board: Board; students: Student[] }) {
  const { tag, student, target, lead } = focus;
  if (tag)
    return (
      <p>
        <b>{tag.name}</b>：{board.targets.length} 个机会里 {tag.need.length} 个要求，{students.length} 名学生里 {tag.have.length} 名具备
        {tag.have.length > 0 && tag.have.length <= 4 && `（${tag.have.map((s) => s.name).join('、')}）`}。
        {tag.waiting.length > 0 && `${tag.waiting.map((s) => s.name).join('、')}的申报正在等审核。`}
      </p>
    );
  const rec = student && target && student.recs.get(target.key);
  if (student && !rec)
    return (
      <p>
        <b>{student.name}</b>
        {target ? `和${target.name}还没有算过匹配分。` : '还没有算过推荐。'}
        <span>学生在自己的「科研推荐」页点「重算推荐」，这里就会有分数。</span>
      </p>
    );
  if (!student || !target || !rec)
    return (
      <p>
        每根横杆是一个标签，左边的珠子是要求它的机会，右边的珠子是具备它的学生，空心珠是待审核的申报。越靠外占比越高，两边可以直接比。
        <span>点任意一个名字，看它连着谁。先点学生、再点机会，看这一对为什么匹配。</span>
      </p>
    );
  const w = board.weights.get(target.kind);
  const missing = rec.missing_tags_json.map((n) => (student.waiting.includes(n) ? `${n}（已申报，待审核）` : n));
  const s = <b>{student.name}</b>;
  const t = <b>{target.kind === 'MENTOR' ? target.name : `「${target.name}」`}</b>;
  const opening: Record<Focus['lead'], ReactNode> = {
    pair: <>{s}和{t}匹配 </>,
    student: <>{s}最匹配的是{KIND[target.kind].short}{t}，</>,
    target: <>和{t}最匹配的学生是{s}，</>,
  };
  return (
    <p>
      {opening[lead]}
      <b>{f1(rec.total_score)}</b> 分。
      {target.req.length
        ? `要求的 ${target.req.length} 个标签命中 ${rec.matched_tags_json.length} 个${missing.length ? `，还缺${missing.join('、')}` : '，全部具备'}。`
        : '它没有要求标签。'}
      {w && (
        <span>
          匹配分 = 标签 {f1(rec.tag_match_score)} × {pct(w.w_tag_match)} + 学业 {f1(rec.academic_fit_score)} × {pct(w.w_academic_fit)} + 科研竞赛{' '}
          {f1(rec.research_comp_score)} × {pct(w.w_research_comp)} + 历史偏好 {f1(rec.feedback_pref_score)} × {pct(w.w_feedback_pref)}
        </span>
      )}
    </p>
  );
}

// PROTOTYPE. Pieces all three variants use, so that they differ in structure and not in polish.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CheckSquare, Database, LayoutDashboard, Sliders } from 'lucide-react';
import type { Board, Filter, Student, TagRow, Visit } from './data';

export interface Sel {
  student?: number;
  target?: string;
  tag?: string;
}
export interface ViewProps {
  board: Board;
  students: Student[];
  rows: TagRow[];
  filterBar: ReactNode;
  sel: Sel;
  pin: (next: Sel) => void;
}

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, width] as const;
}

const NAV = [
  { label: '看板', icon: LayoutDashboard },
  { label: '标签审核', icon: CheckSquare },
  { label: '推荐配置', icon: Sliders },
  { label: '数据库观测台', icon: Database },
];
export function Rail({ slim, pending, children }: { slim?: boolean; pending: number; children?: ReactNode }) {
  return (
    <aside className={slim ? 'rail slim' : 'rail'}>
      <div className="brand">
        <i />
        {!slim && 'IEEE 科研画像'}
      </div>
      <nav>
        {NAV.map(({ label, icon: Icon }, i) => (
          <div key={label}>
            <a href={i ? '/' : undefined} aria-current={i ? undefined : 'page'} title={i ? `${label}（打开现有系统）` : label}>
              <Icon size={18} strokeWidth={1.5} />
              {!slim && <span>{label}</span>}
              {i === 1 && pending > 0 && <b>{pending}</b>}
            </a>
            {i === 0 && children}
          </div>
        ))}
      </nav>
    </aside>
  );
}

export function FilterBar({
  board,
  shown,
  filter,
  onChange,
}: {
  board: Board;
  shown: number;
  filter: Filter;
  onChange: (patch: Partial<Filter>) => void;
}) {
  const tracks = [...new Set(board.students.map((s) => s.track))];
  const grades = [...new Set(board.students.map((s) => s.grade))].sort();
  const low = Math.floor(Math.min(...board.students.map((s) => s.gpa)) * 20) / 20;
  const high = Math.max(...board.students.map((s) => s.gpa));
  const gpa = Math.max(filter.gpa, low);
  const active = Boolean(filter.track || filter.grade || filter.gpa);
  return (
    <div className="filters">
      <Choice label="方向" value={filter.track} options={tracks} onPick={(track) => onChange({ track })} none="" />
      <Choice label="年级" value={filter.grade} options={grades} onPick={(grade) => onChange({ grade })} none={0} />
      <label className="gpa">
        <span>GPA 不低于</span>
        <input
          type="range"
          min={low}
          max={high}
          step={0.05}
          value={gpa}
          onChange={(e) => onChange({ gpa: Number(e.target.value) > low ? Number(e.target.value) : 0 })}
        />
        <output>{gpa.toFixed(2)}</output>
      </label>
      <span className="count">
        {active ? (
          <>
            {shown} / {board.students.length} 名学生
            <button className="link" onClick={() => onChange({ track: '', grade: 0, gpa: 0 })}>
              清除筛选
            </button>
          </>
        ) : (
          `全部 ${board.students.length} 名学生`
        )}
      </span>
    </div>
  );
}

function Choice<T extends string | number>(p: {
  label: string;
  value: T;
  none: T;
  options: T[];
  onPick: (v: T) => void;
}) {
  return (
    <div className="choice" role="group" aria-label={p.label}>
      <span>{p.label}</span>
      {[p.none, ...p.options].map((o) => (
        <button key={o} aria-pressed={p.value === o} onClick={() => p.onPick(o)}>
          {o || '全部'}
        </button>
      ))}
    </div>
  );
}

/** A computed sentence that wraps after a comma, never inside a word. */
export const Say = ({ children }: { children: string }) => (
  <>
    {children.split(/(?<=，)/).map((clause, i) => (
      <span key={i} className="clause">
        {clause}
      </span>
    ))}
  </>
);

/** Which endpoint and which table a chart was drawn from. */
export const Source = ({ children }: { children: ReactNode }) => <p className="source">{children}</p>;

/** What to highlight in the student and tag charts for the current hover or pin. */
export function related(sel: Sel, students: Student[], rows: TagRow[]) {
  const student = students.find((s) => s.id === sel.student);
  if (student) return { students: new Set([student.id]), tags: new Set([...student.tags, ...student.pending]) };
  const row = rows.find((r) => r.name === sel.tag);
  if (row) return { students: new Set([...row.have, ...row.waiting].map((s) => s.id)), tags: new Set([row.name]) };
  return null;
}

/** Hovering lifts related marks everywhere. Pinning also fades the rest, so a passing pointer never greys the page. */
export function useLinked({ sel, pin, students, rows }: ViewProps) {
  const [hover, setHover] = useState<Sel>({});
  const hovering = Boolean(hover.student || hover.tag);
  const pinned = Boolean(sel.student || sel.tag);
  const lit = related(hovering ? hover : sel, students, rows);
  const rest = pinned ? 'dim' : '';
  return {
    lit,
    hover: setHover,
    pin: (next: Sel) => pin(sel.student === next.student && sel.tag === next.tag ? {} : next),
    student: (id: number) => (!lit ? '' : lit.students.has(id) ? 'lit' : rest),
    tag: (name: string) => (!lit ? '' : lit.tags.has(name) ? 'lit' : rest),
    both: (id: number, name: string) => (!lit ? '' : lit.students.has(id) && lit.tags.has(name) ? 'lit' : rest),
  };
}
export type Linked = ReturnType<typeof useLinked>;

export const axisMax = (rows: TagRow[]) =>
  Math.max(0.25, Math.ceil(Math.max(...rows.flatMap((r) => [r.needShare, r.haveShare])) * 4) / 4);

/** Gap between how many opportunities ask for a tag and how many students hold it, both as shares. */
export function GapChart({
  rows,
  opportunities,
  students,
  max,
  linked,
}: {
  rows: TagRow[];
  opportunities: number;
  students: number;
  max: number;
  linked: Linked;
}) {
  const at = (share: number) => `${(share / max) * 100}%`;
  return (
    <div className="gap">
      <div className="gap-row gap-head">
        <span />
        <div className="plot">
          {[0, 0.5, 1].map((k) => (
            <span key={k} className="tick" style={{ left: `${k * 100}%` }}>
              {Math.round(max * k * 1000) / 10}%
            </span>
          ))}
        </div>
        <span className="num">
          <i className="dot need" />
          要求
        </span>
        <span className="num">
          <i className="dot have" />
          具备
        </span>
      </div>
      {rows.map((r, i) => (
        <div
          key={r.name}
          className={`gap-row ${i || r.gap <= 0 ? '' : 'top'} ${linked.tag(r.name)}`}
          onPointerEnter={() => linked.hover({ tag: r.name })}
          onPointerLeave={() => linked.hover({})}
        >
          <button className="name" onClick={() => linked.pin({ tag: r.name })}>
            {r.name}
          </button>
          <div className="plot">
            {[0, 0.5, 1].map((k) => (
              <i key={k} className="grid" style={{ left: `${k * 100}%` }} />
            ))}
            <i
              className="reach"
              style={{ left: at(Math.min(r.needShare, r.haveShare)), width: at(Math.abs(r.gap)) }}
            />
            {r.waiting.length > 0 && (
              <i
                className="dot ghost"
                title={`${r.waiting.map((s) => s.name).join('、')}的申报通过后`}
                style={{ left: at((r.have.length + r.waiting.length) / students) }}
              />
            )}
            <i className="dot have" style={{ left: at(r.haveShare) }} />
            <i className="dot need" style={{ left: at(r.needShare) }} />
          </div>
          <span className="num">
            {r.need.length}/{opportunities}
          </span>
          <span className="num">
            {r.have.length}/{students}
          </span>
        </div>
      ))}
    </div>
  );
}

const MODULES = [
  ['BASIC', '基本信息'],
  ['GPA_GRADES', '成绩'],
  ['SKILL_TAGS', '标签'],
  ['COMPETITION', '竞赛'],
  ['RESEARCH', '科研'],
  ['CONTACT', '联系方式'],
];
export const moduleNames = (keys: string[]) =>
  MODULES.filter(([k]) => keys.includes(k))
    .map(([, label]) => label)
    .join('和');
/** One row per time a profile was opened, one column per part of it. */
export function VisitTable({ visits, linked }: { visits: Visit[]; linked: Linked }) {
  return (
    <table className="visits">
      <thead>
        <tr>
          <th>查看人</th>
          <th>学生</th>
          {MODULES.map(([k, label]) => (
            <th key={k} className="mark">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {visits.slice(0, 6).map((v) => (
          <tr key={v.id} className={linked.student(v.studentId)} title={v.at}>
            <td>{v.viewer}</td>
            <td>{v.studentName}</td>
            {MODULES.map(([k, label]) => (
              <td key={k} className="mark">
                {v.hidden.includes(k) ? (
                  <span className="hidden">隐藏</span>
                ) : (
                  v.shown.includes(k) && <i className="dot need" role="img" aria-label={`${label}可见`} />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One dot per event. With 32 events in total, counts are honest and percentages are not. */
export function UsageDots({ usage }: { usage: Board['usage'] }) {
  const rows: [string, number][] = [
    ['曝光', usage.seen],
    ['点击', usage.opened],
    ['收藏', usage.saved],
    ['申请', usage.applied],
  ];
  const aside: [string, number][] = [
    ['评分', usage.rated],
    ['不感兴趣', usage.dismissed],
  ];
  const line = ([label, n]: [string, number]) => (
    <div key={label} className={`usage-row ${label === '申请' ? 'top' : ''}`}>
      <span>{label}</span>
      <div>
        {Array.from({ length: Math.min(n, 60) }, (_, i) => (
          <i key={i} className="dot need" />
        ))}
      </div>
      <b>{n}</b>
    </div>
  );
  return (
    <div className="usage">
      {rows.map(line)}
      <hr />
      {aside.map(line)}
    </div>
  );
}

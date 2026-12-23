// PROTOTYPE, throwaway. Question: how should the admin dashboard be organised?
// A: by conclusion, one per screen. B: by student, everything on one screen. C: by tag, as one picture.
import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Atlas } from './C';
import { Overview } from './B';
import { Report } from './A';
import { filterStudents, loadBoard, NeedsAdmin, signInAsAdmin, tagRows, type Board, type Filter } from './data';
import { FilterBar, Rail, type Sel } from './shared';
import './prototype.css';

const VARIANTS = [
  { key: 'A', name: '报告', View: Report },
  { key: 'B', name: '一屏总览', View: Overview },
  { key: 'C', name: '供需图谱', View: Atlas },
];

/** Variant, filters and selection live in the address bar, so refresh and back keep them. */
function useAddress() {
  const [query, setQuery] = useState(() => new URLSearchParams(location.search));
  useEffect(() => {
    const read = () => setQuery(new URLSearchParams(location.search));
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  const write = useCallback((patch: object, how: 'pushState' | 'replaceState' = 'pushState') => {
    const next = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, String(v)) : next.delete(k);
    history[how](null, '', `?${next}`);
    setQuery(next);
  }, []);
  return [query, write] as const;
}

function App() {
  const [query, write] = useAddress();
  const [board, setBoard] = useState<Board | null>(null);
  const [problem, setProblem] = useState<Error | null>(null);
  const load = useCallback(() => {
    setProblem(null);
    loadBoard().then(setBoard, setProblem);
  }, []);
  useEffect(load, [load]);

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
  const pin = useCallback(
    (next: Sel) => write({ student: next.student, target: next.target, tag: next.tag }),
    [write]
  );
  useEffect(() => {
    const clear = (e: KeyboardEvent) => e.key === 'Escape' && (sel.student || sel.target || sel.tag) && pin({});
    window.addEventListener('keydown', clear);
    return () => window.removeEventListener('keydown', clear);
  }, [pin, sel]);

  const students = useMemo(() => (board ? filterStudents(board.students, filter) : []), [board, filter]);
  const rows = useMemo(() => (board ? tagRows(board, students) : []), [board, students]);

  const current = VARIANTS.find((v) => v.key === query.get('v')) ?? VARIANTS[0];
  if (problem) return <Gate problem={problem} retry={load} />;
  const filterBar = board && (
    <FilterBar
      board={board}
      shown={students.length}
      filter={filter}
      onChange={(patch) => write(patch, 'gpa' in patch && !('track' in patch) ? 'replaceState' : 'pushState')}
    />
  );
  return (
    <>
      {!board ? (
        <p className="loading">正在读取数据</p>
      ) : students.length === 0 ? (
        <div className="page slim-page empty">
          <Rail slim pending={board.pending.length} />
          <main>
            {filterBar}
            <h1>没有同时满足这些条件的学生</h1>
            <p>放宽方向、年级或 GPA，看板会重新出现。</p>
          </main>
        </div>
      ) : (
        <current.View
          board={board}
          students={students}
          rows={rows}
          sel={sel}
          pin={pin}
          filterBar={filterBar}
        />
      )}
      <div className="switcher" role="group" aria-label="切换原型">
        <span>原型</span>
        {VARIANTS.map((v) => (
          <button key={v.key} title={v.name} aria-pressed={v === current} onClick={() => write({ v: v.key })}>
            {v.key}
          </button>
        ))}
      </div>
    </>
  );
}

function Gate({ problem, retry }: { problem: Error; retry: () => void }) {
  const locked = problem instanceof NeedsAdmin;
  return (
    <div className="gate">
      <h1>{locked ? '看板要用学业中心账号查看' : '数据没有读出来'}</h1>
      <p>{locked ? '这些接口只对管理员开放。用演示账号周明远登录，不影响你在系统里的登录状态。' : problem.message}</p>
      <button className="primary" onClick={() => (locked ? signInAsAdmin().then(retry) : retry())}>
        {locked ? '用周明远登录' : '重试'}
      </button>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

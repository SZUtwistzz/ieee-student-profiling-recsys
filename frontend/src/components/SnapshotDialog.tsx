import { useState } from 'react';
import { send } from '../api';
import { last, now, termName } from '../lib/format';
import { PATH } from '../lib/paths';
import { refresh, useApi } from '../lib/store';
import type { Term } from '../types';
import { Confirm } from './Dialog';
import { Code, Field, Receipt, useAction } from './ui';

export interface Saved {
  procedure: string;
  elapsed_ms: number;
  snapshot_label: string;
  term: string;
}

/** Files the scores of today under a name: the whole class for the administrator, their own profile for a student. */
export function SnapshotDialog({ whole, onSaved, onClose }: { whole?: boolean; onSaved: (saved: Saved) => void; onClose: () => void }) {
  const terms = useApi<{ terms: Term[] }>(PATH.terms);
  const term = terms.data?.terms.find((t) => t.is_current) ?? last(terms.data?.terms ?? []);
  const [label, setLabel] = useState(() => `${whole ? '全班归档' : '阶段快照'} ${now().slice(5, 16)}`);
  const short = label.trim().length < 2;
  const save = useAction(async (into: Term) => {
    const res = await send<Omit<Saved, 'term'>>('POST', '/api/profiles/snapshots', { term_id: into.term_id, snapshot_label: label.trim() });
    // The procedure also refreshes the profile, so its scores are read again.
    await refresh(PATH.me, PATH.students, PATH.allSnapshots, PATH.observatory);
    onSaved({ ...res, term: termName(into.term_code) });
    onClose();
  });
  return (
    <Confirm
      title={whole ? '保存全班快照' : '保存快照'}
      action={save.busy ? '正在保存' : '保存'}
      busy={save.busy || !term || short}
      error={save.error ? `没有保存成功，${save.error}` : terms.error && `学期没有读出来，${terms.error}`}
      onConfirm={() => term && void save.run(term)}
      onClose={onClose}
    >
      <p>
        先刷新{whole ? '每个人的' : ''}画像，再把当前的分数和标签存进{term ? termName(term.term_code) : '当前学期'}。
        {whole ? '学生会在自己的成长记录里看到它。' : '以后可以拿它和新的画像对比。'}
      </p>
      <Field label="快照名称" error={short ? '至少写 2 个字' : undefined} hint="同一学期用同一个名称，会覆盖上一次。">
        {(control) => (
          <input
            {...control}
            className="field"
            maxLength={64}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            // Typing replaces the suggested name.
            onFocus={(e) => e.target.select()}
          />
        )}
      </Field>
    </Confirm>
  );
}

export const SnapshotReceipt = ({ saved, whose }: { saved: Saved; whose: string }) => (
  <Receipt>
    <Code>{saved.procedure}</Code> 用时 {saved.elapsed_ms} ms，{whose}「{saved.snapshot_label}」已存进{saved.term}
  </Receipt>
);

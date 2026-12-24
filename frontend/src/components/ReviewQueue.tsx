import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { send } from '../api';
import { closeOver, openOver, setQuery, useAddress } from '../lib/address';
import { day, f2, personName } from '../lib/format';
import { needsReview, TAG_STATUS } from '../lib/labels';
import { PATH } from '../lib/paths';
import { refresh, useApi } from '../lib/store';
import { useRoomy } from '../lib/useMedia';
import type { Decision, PendingTag, ReviewLog, ReviewResult, WideState } from '../types';
import { Drawer } from './Dialog';
import { Bones, BoneRows, Button, Choices, Code, cx, Empty, Failed, Field, Problem, Say, Section, TagState, Title, useAction } from './ui';

const PAGE = '标签审核';
const DECISIONS: { value: Decision; label: string; key: string; comment: string }[] = [
  { value: 'APPROVED', label: '通过', key: 'a', comment: '材料核验属实，认证通过。' },
  { value: 'REVISION_REQUIRED', label: '要求补充', key: 's', comment: '佐证不够充分，请补充材料后重新提交。' },
  { value: 'REJECTED', label: '驳回', key: 'r', comment: '佐证不能说明具备这项能力，未予通过。' },
];
interface Draft {
  level?: number;
  comment?: string;
}

/** Waiting tags on the left, the evidence of one of them on the right. The whole queue can be worked through by keyboard. */
export function ReviewQueue({ about, showIndex }: { about: (tagName: string) => string | undefined; showIndex?: boolean }) {
  const { query } = useAddress();
  const roomy = useRoomy();
  const { data, error, retry } = useApi<{ pending: PendingTag[]; history: ReviewLog[] }>(PATH.reviews);
  const queue = useMemo(() => [...(data?.pending ?? [])].sort((a, b) => Number(needsReview(b)) - Number(needsReview(a))), [data]);
  const waiting = queue.filter(needsReview).length;
  const asked = queue.find((t) => t.student_tag_id === Number(query.get('item')));
  const item = asked ?? (roomy ? queue[0] : undefined);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const list = useRef<HTMLUListElement>(null);

  const review = useAction(async (tag: PendingTag, decision: Decision) => {
    const { level, comment } = drafts[tag.student_tag_id] ?? {};
    const res = await send<ReviewResult>('POST', '/api/tags/reviews', {
      student_tag_id: tag.student_tag_id,
      decision,
      adjusted_proficiency: decision === 'APPROVED' && level && level !== tag.proficiency ? level : null,
      review_comment: comment?.trim() || DECISIONS.find((d) => d.value === decision)!.comment,
      auto_refresh_wide: true,
    });
    const next = queue[queue.indexOf(tag) + 1] ?? queue[queue.indexOf(tag) - 1];
    if (roomy) setQuery({ item: next?.student_tag_id }, 'replace');
    else closeOver('item');
    await refresh(PATH.reviews, PATH.students, PATH.allRecommendations, PATH.observatory, PATH.mentor);
    setDrafts(({ [tag.student_tag_id]: _, ...others }) => others);
    return { ...res, tag, decision };
  });

  function move(to: number) {
    const tag = queue[Math.max(0, Math.min(queue.length - 1, to))];
    setQuery({ item: tag.student_tag_id }, 'replace');
    document.getElementById(`review-${tag.student_tag_id}`)?.scrollIntoView({ block: 'nearest' });
  }
  function onKey(e: KeyboardEvent) {
    if (!item || e.metaKey || e.ctrlKey || e.altKey) return;
    const at = queue.indexOf(item);
    const decision = DECISIONS.find((d) => d.key === e.key.toLowerCase());
    if (decision) void review.run(item, decision.value);
    else if (e.key === 'ArrowDown') move(asked ? at + 1 : at);
    else if (e.key === 'ArrowUp') move(at - 1);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(queue.length - 1);
    else if (e.key === 'Enter') roomy ? document.querySelector<HTMLElement>('[data-evidence] button')?.focus() : openOver({ item: item.student_tag_id });
    else return;
    e.preventDefault();
  }
  // Closing the drawer on a phone, and deciding the last tag, must not leave the focus nowhere.
  const left = useRef(asked);
  useEffect(() => {
    if (left.current && !asked && !roomy) list.current?.focus();
    left.current = asked;
  }, [asked, roomy]);

  const evidence = item && (
    <Evidence
      tag={item}
      about={about(item.tag_name)}
      draft={drafts[item.student_tag_id] ?? {}}
      change={(part) => setDrafts((d) => ({ ...d, [item.student_tag_id]: { ...d[item.student_tag_id], ...part } }))}
      busy={review.busy}
      error={review.error}
      decide={(decision) => void review.run(item, decision)}
    />
  );
  const receipt = review.result && <Written {...review.result} showIndex={showIndex} />;
  const passed = data?.history.filter((h) => h.decision === 'APPROVED').length ?? 0;

  return (
    <div className="mx-auto max-w-[1080px]">
      <Title page={PAGE}>
        <Say>
          {!data
            ? PAGE
            : (waiting ? `${waiting} 个标签等你审核` : '没有标签等审核') + (queue.length > waiting ? `，${queue.length - waiting} 个等学生补充` : '')}
        </Say>
      </Title>
      <p className="mt-2 max-w-[880px] text-ink-2">
        通过的标签才会进入学生的画像和推荐。
        {roomy && queue.length > 0 && (
          <>
            选中列表后可以只用键盘：<Key>↑</Key> <Key>↓</Key> 换一条，<Key>A</Key> 通过，<Key>S</Key> 要求补充，<Key>R</Key> 驳回。
          </>
        )}
      </p>
      {!roomy && receipt && <div className="mt-5">{receipt}</div>}

      {!data ? (
        <div className="mt-8">
          {error ? (
            <Failed what="待审标签" why={error} retry={retry} />
          ) : (
            <Bones>
              <BoneRows rows={7} height={66} />
            </Bones>
          )}
        </div>
      ) : (
        <div className="mt-7 grid items-start gap-x-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {queue.length ? (
            <ul
              ref={list}
              role="listbox"
              tabIndex={0}
              aria-label="待审标签"
              aria-activedescendant={item && `review-${item.student_tag_id}`}
              className="border-t border-line-2"
              onKeyDown={onKey}
            >
              {queue.map((t) => (
                <li
                  key={t.student_tag_id}
                  id={`review-${t.student_tag_id}`}
                  role="option"
                  aria-selected={t === item}
                  className={cx(
                    'grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-l-2 border-b-line py-2.5 pl-3 pr-2 transition-colors hover:bg-linen',
                    t === item ? 'border-l-clay bg-linen' : 'border-l-transparent'
                  )}
                  onClick={() => (roomy ? setQuery({ item: t.student_tag_id }, 'replace') : openOver({ item: t.student_tag_id }))}
                >
                  <span>{t.tag_name}</span>
                  <span className="text-right text-13 text-ink-3">{day(t.created_at)}</span>
                  <span className="text-13 text-ink-2">
                    {t.student_name}，自评 {t.proficiency} 级
                  </span>
                  {!needsReview(t) && (
                    <span className="text-right text-13 text-ink-2">
                      <TagState status={t.review_status} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="都审完了">学生提交新的标签后，会出现在这里。</Empty>
          )}
          {roomy && (
            <aside className="sticky top-7 space-y-6" aria-label="佐证材料">
              {evidence}
              {receipt}
            </aside>
          )}
        </div>
      )}
      {!roomy && asked && (
        <Drawer title={asked.tag_name} note={`${asked.student_name}，${asked.major_track}`} onClose={() => closeOver('item')}>
          {evidence}
        </Drawer>
      )}
      {data && data.history.length > 0 && (
        <Section
          title={`最近审核 ${data.history.length} 次，${passed} 次通过`}
          source="来自 /api/tags/reviews/pending（tag_review_log），最多返回最近 30 条。"
        >
          <table className="table table-stack">
            <thead>
              <tr>
                <th>时间</th>
                <th>学生</th>
                <th>标签</th>
                <th>结果</th>
                <th>审核人</th>
                <th>意见</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.review_log_id}>
                  <td className="whitespace-nowrap text-ink-2" data-label="时间">
                    {day(h.reviewed_at)}
                  </td>
                  <td className="whitespace-nowrap" data-label="学生">
                    {h.student_name}
                  </td>
                  <td data-label="标签">{h.tag_name}</td>
                  <td className="whitespace-nowrap text-13" data-label="结果">
                    <TagState status={h.decision} />
                  </td>
                  <td className="whitespace-nowrap text-ink-2" data-label="审核人">
                    {personName(h.reviewer_name).split(' ')[0]}
                  </td>
                  <td className="text-13 text-ink-2 md:w-[34%]" data-label="意见">
                    {h.review_comment}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
    </div>
  );
}

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded border border-line-2 px-1.5 font-sans text-12 text-ink">{children}</kbd>
);

function Evidence(e: {
  tag: PendingTag;
  about?: string;
  draft: Draft;
  change: (part: Draft) => void;
  busy: boolean;
  error?: string;
  decide: (decision: Decision) => void;
}) {
  const { tag, draft } = e;
  const web = /^https?:\/\//.test(tag.evidence_url ?? '');
  return (
    <div data-evidence>
      <div className="hidden lg:block">
        <h2 className="text-20">{tag.tag_name}</h2>
        <p className="text-13 text-ink-2">
          {tag.student_name}，{tag.major_track}，{tag.student_no}
        </p>
      </div>
      <dl className="mt-3 space-y-3">
        <div>
          <dt className="text-13 text-ink-3">学生写的佐证</dt>
          <dd>{tag.evidence_text || '没有写说明'}</dd>
        </div>
        <div>
          <dt className="text-13 text-ink-3">链接</dt>
          <dd className="break-words">
            {web ? (
              <a href={tag.evidence_url!} target="_blank" rel="noreferrer" className="link min-h-[--hit] break-all">
                {tag.evidence_url}
              </a>
            ) : (
              tag.evidence_url || '学生没有附链接'
            )}
          </dd>
        </div>
        {e.about && (
          <div>
            <dt className="text-13 text-ink-3">谁需要它</dt>
            <dd>{e.about}</dd>
          </div>
        )}
      </dl>
      <div className="mt-4">
        <p className="label">认定的熟练度，学生自评 {tag.proficiency} 级</p>
        <Choices
          label="认定的熟练度"
          value={draft.level ?? tag.proficiency}
          onPick={(level) => e.change({ level })}
          options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: <span className="px-1.5">{n}</span> }))}
        />
      </div>
      <div className="mt-4">
        <Field label="审核意见" hint={`不写时，通过会填「${DECISIONS[0].comment}」，另外两种结果也有各自的说明。`}>
          {(control) => (
            <textarea {...control} className="field" rows={2} maxLength={500} value={draft.comment ?? ''} onChange={(x) => e.change({ comment: x.target.value })} />
          )}
        </Field>
      </div>
      {e.error && (
        <div className="mt-3">
          <Problem>没有审核成功，{e.error}。</Problem>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {DECISIONS.map((d, i) => (
          <Button key={d.value} look={i ? undefined : 'main'} busy={e.busy} onClick={() => e.decide(d.value)}>
            {d.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** The row of the wide table as the trigger left it, and as the procedure left it after that. */
function Written({ tag, decision, review_log_id, after_trigger_wide: first, refreshed_wide: then, showIndex }: ReviewResult & { tag: PendingTag; decision: Decision; showIndex?: boolean }) {
  const index = showIndex && then?.overall_index_score != null;
  const row = (name: string, w: WideState) => (
    <tr>
      <th scope="row" data-title="wide" className="font-mono !text-12">
        {name.split('_').flatMap((part, i) => (i ? ['_', <wbr key={i} />, part] : part))}
      </th>
      <td className="n" data-label="已通过">{w.approved_tag_count}</td>
      <td className="n" data-label="待审">{w.pending_tag_count}</td>
      <td className="n" data-label="is_dirty">{w.is_dirty}</td>
      <td className="n" data-label="版本">{w.version_no}</td>
      {index && (
        <td className={cx('n', w.overall_index_score == null && 'max-md:hidden')} data-label="综合指数">
          {w.overall_index_score == null ? '' : f2(w.overall_index_score)}
        </td>
      )}
    </tr>
  );
  return (
    <div role="status" className="border-l-2 border-mark pl-4">
      <p>
        {tag.student_name}的{tag.tag_name}，{TAG_STATUS[decision].label}
      </p>
      <p className="text-13 text-ink-2">
        <Code>tag_review_log</Code> 新增第 {review_log_id} 行，画像宽表随后变了两次：
      </p>
      <table className="table table-cards !text-13">
        <thead>
          <tr>
            <th>由谁写入</th>
            <th className="n">已通过</th>
            <th className="n">待审</th>
            <th className="n">is_dirty</th>
            <th className="n">版本</th>
            {index && <th className="n">综合指数</th>}
          </tr>
        </thead>
        <tbody>
          {row('trg_tag_review_after_insert', first)}
          {then && row('sp_refresh_student_profile_wide', then)}
        </tbody>
      </table>
    </div>
  );
}

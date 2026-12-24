import { useMemo, useState, type FormEvent } from 'react';
import { send } from '../../api';
import { Drawer } from '../../components/Dialog';
import { TagPicker } from '../../components/TagPicker';
import { Bones, BoneRows, Button, Choices, Code, cx, Failed, Field, pointOut, Problem, Receipt, Say, TagState, Title, useAction } from '../../components/ui';
import { closeOver, openOver, setQuery, useAddress } from '../../lib/address';
import { TAG_STATUS } from '../../lib/labels';
import { PATH } from '../../lib/paths';
import { demandOf } from '../../lib/scoring';
import { refresh, useApi } from '../../lib/store';
import { useRoomy } from '../../lib/useMedia';
import type { FullProfile, RecommendationItem, ReviewStatus, StudentTag, TagCatalogItem } from '../../types';

const PAGE = '标签管理';
const ORDER: ReviewStatus[] = ['REVISION_REQUIRED', 'PENDING', 'APPROVED', 'REJECTED'];

export function Tags() {
  const { query } = useAddress();
  const roomy = useRoomy();
  const me = useApi<FullProfile>(PATH.me);
  const catalog = useApi<{ tags: TagCatalogItem[] }>(PATH.catalog);
  const recs = useApi<{ recommendations: RecommendationItem[] }>(PATH.myRecommendations);
  const demand = useMemo(() => demandOf(recs.data?.recommendations ?? []), [recs.data]);
  const mine = me.data?.tags;

  if (!mine || !catalog.data) {
    const error = me.error ?? catalog.error;
    return (
      <div className="mx-auto max-w-[1080px]">
        <Title page={PAGE} />
        <div className="mt-8">
          {error ? (
            <Failed what="标签" why={error} retry={() => [me, catalog].forEach((a) => a.error && a.retry())} />
          ) : (
            <Bones>
              <BoneRows rows={8} height={64} />
            </Bones>
          )}
        </div>
      </div>
    );
  }

  const all = catalog.data.tags;
  const count = (s: ReviewStatus) => mine.filter((t) => t.review_status === s).length;
  const facts = [
    `${count('APPROVED')} 个标签已通过`,
    count('PENDING') && `${count('PENDING')} 个在审核`,
    count('REVISION_REQUIRED') && `${count('REVISION_REQUIRED')} 个要补充`,
  ].filter(Boolean);
  const best = all
    .filter((t) => demand.get(t.tag_name) && !mine.some((m) => m.tag_id === t.tag_id))
    .sort((a, b) => demand.get(b.tag_name)! - demand.get(a.tag_name)!)[0];
  const asked = query.get('declare');
  const picked = all.find((t) => t.tag_id === Number(asked));
  const declare = (id: number | 'new') => (roomy ? setQuery({ declare: id }, 'replace') : openOver({ declare: id }));
  const form = <Declare {...{ all, mine, demand, picked }} onPick={(t) => setQuery({ declare: t.tag_id }, 'replace')} />;

  return (
    <div className="mx-auto max-w-[1080px]">
      <Title page={PAGE}>
        <Say>{mine.length ? facts.join('，') : '还没有申报标签'}</Say>
      </Title>
      {best && (
        <p className="mt-2 text-ink-2">
          你还没有的标签里，{best.tag_name}被要求得最多，{demand.get(best.tag_name)} 个机会需要它。
          <button type="button" className="link" onClick={() => declare(best.tag_id)}>
            申报它
          </button>
        </p>
      )}
      {!roomy && (
        <Button look="main" className="mt-4" onClick={() => declare('new')}>
          申报标签
        </Button>
      )}

      <div className="mt-8 grid items-start gap-x-14 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          {[...new Set(all.map((t) => t.category_code))].map((code) => {
            const own = mine
              .filter((t) => t.category_code === code)
              .sort((a, b) => ORDER.indexOf(a.review_status) - ORDER.indexOf(b.review_status) || b.proficiency - a.proficiency);
            return (
              <section key={code} className="mb-8">
                <h2 className="border-b border-line-2 pb-1 text-20">{all.find((t) => t.category_code === code)!.category_name}</h2>
                {own.length ? (
                  <ul>
                    {own.map((t) => (
                      <Mine key={t.student_tag_id} tag={t} demand={demand.get(t.tag_name) ?? 0} onEdit={() => declare(t.tag_id)} />
                    ))}
                  </ul>
                ) : (
                  <p className="border-b border-line py-3 text-ink-3">这一类还没有申报。</p>
                )}
              </section>
            );
          })}
          <p className="source">来自 /api/profiles/me（student_tag），机会数来自 /api/recommendations/my 里每个机会要求的标签。</p>
        </div>
        {roomy && (
          <aside className="sticky top-7" aria-label="申报标签">
            <h2 className="mb-3 text-20">申报标签</h2>
            {form}
          </aside>
        )}
      </div>
      {!roomy && asked && (
        <Drawer title="申报标签" onClose={() => closeOver('declare')}>
          {form}
        </Drawer>
      )}
    </div>
  );
}

function Mine({ tag, demand, onEdit }: { tag: StudentTag; demand: number; onEdit: () => void }) {
  const open = tag.review_status === 'REVISION_REQUIRED' || tag.review_status === 'REJECTED';
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 border-b border-line py-3">
      <div>
        <p>{tag.tag_name}</p>
        {tag.evidence_text && <p className="text-13 text-ink-2">{tag.evidence_text}</p>}
      </div>
      <div className="text-right text-13 text-ink-2">
        <p>
          <TagState status={tag.review_status} />
        </p>
        <p className="whitespace-nowrap">
          熟练度 {tag.proficiency}
          {demand > 0 && `，${demand} 个机会要求`}
        </p>
        {open && (
          <button type="button" className="link" onClick={onEdit}>
            {tag.review_status === 'REJECTED' ? '重新申报' : '补充材料'}
            <span className="sr-only">{tag.tag_name}</span>
          </button>
        )}
      </div>
    </li>
  );
}

const WARNING: Record<ReviewStatus, string> = {
  APPROVED: '这个标签已经通过。重新申报会把它退回待审，再次通过之前不算你具备。',
  PENDING: '这个标签正在审核。再次提交会换掉原来的说明。',
  REVISION_REQUIRED: '审核人要求补充材料，改好以后再提交一次。',
  REJECTED: '上次没有通过。可以换一份更有力的佐证重新申报。',
};

interface Draft {
  proficiency: number;
  text: string;
  url: string;
}
const link = /^https?:\/\/\S+\.\S+/;

/** Each tag keeps its own draft, so looking at another tag never loses what was typed. */
function Declare(p: {
  all: TagCatalogItem[];
  mine: StudentTag[];
  demand: Map<string, number>;
  picked?: TagCatalogItem;
  onPick: (tag: TagCatalogItem) => void;
}) {
  const { picked } = p;
  const existing = p.mine.find((t) => t.tag_id === picked?.tag_id);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [checked, setChecked] = useState(false);
  const key = picked?.tag_id ?? 0;
  const draft = drafts[key] ?? { proficiency: existing?.proficiency ?? 3, text: existing?.evidence_text ?? '', url: existing?.evidence_url ?? '' };
  const change = (part: Partial<Draft>) => setDrafts((d) => ({ ...d, [key]: { ...draft, ...part } }));
  const problems = {
    tag: picked ? undefined : '先选一个标签',
    text: draft.text.trim().length < 3 ? '写清楚在哪里用过它，至少 3 个字' : undefined,
    url: draft.url.trim() && !link.test(draft.url.trim()) ? '链接要以 http:// 或 https:// 开头' : undefined,
  };
  const submit = useAction(async () => {
    const { student_tag } = await send<{ student_tag: { student_tag_id: number; review_status: string } }>('POST', '/api/tags/student', {
      tag_id: picked!.tag_id,
      proficiency: draft.proficiency,
      evidence_text: draft.text.trim(),
      evidence_url: draft.url.trim() || null,
    });
    await refresh(PATH.me);
    setDrafts(({ [key]: _, ...others }) => others);
    setChecked(false);
    return { name: picked!.tag_name, key, ...student_tag };
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (Object.values(problems).some(Boolean)) pointOut(e.currentTarget, () => setChecked(true));
    else void submit.run();
  }
  // What was typed before a tag was picked belongs to the first tag picked.
  function pick(tag: TagCatalogItem) {
    if (!picked && drafts[0]) setDrafts(({ 0: typed, ...others }) => ({ [tag.tag_id]: typed, ...others }));
    p.onPick(tag);
  }
  const done = submit.result?.key === key && !drafts[key];

  return (
    <form noValidate className="space-y-4" onSubmit={onSubmit}>
      <Field label="标签" error={checked ? problems.tag : undefined}>
        {(control) => (
          <TagPicker
            control={control}
            tags={p.all}
            picked={picked}
            onPick={pick}
            note={(t) => {
              const own = p.mine.find((m) => m.tag_id === t.tag_id);
              const n = p.demand.get(t.tag_name);
              return own ? (
                <span className="marked">
                  <i className={cx('bead', TAG_STATUS[own.review_status].mark)} />
                  {TAG_STATUS[own.review_status].label}
                </span>
              ) : (
                n && `${n} 个机会要求`
              );
            }}
          />
        )}
      </Field>
      {picked?.description && !existing && <p className="!mt-1 text-13 text-ink-2">{picked.description}</p>}
      {existing && !done && (
        <p className={cx('border-l-2 pl-3 text-13', existing.review_status === 'APPROVED' ? 'border-clay' : 'border-mark')}>{WARNING[existing.review_status]}</p>
      )}
      <div>
        <p className="label">自评熟练度，5 最高</p>
        <Choices
          label="自评熟练度"
          value={draft.proficiency}
          onPick={(proficiency) => change({ proficiency })}
          options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: <span className="px-1.5">{n}</span> }))}
        />
      </div>
      <Field label="佐证说明" error={checked ? problems.text : undefined} hint="相关的课程项目、代码或论文，审核人会看到。">
        {(control) => (
          <textarea {...control} className="field" rows={4} maxLength={500} value={draft.text} onChange={(e) => change({ text: e.target.value })} />
        )}
      </Field>
      <Field label="作品或仓库链接，可以不填" error={checked ? problems.url : undefined}>
        {(control) => (
          <input {...control} type="url" inputMode="url" className="field" maxLength={255} placeholder="https://" value={draft.url} onChange={(e) => change({ url: e.target.value })} />
        )}
      </Field>
      {submit.error && <Problem>没有提交成功，{submit.error}。</Problem>}
      {done && (
        <Receipt>
          「{submit.result!.name}」已提交，<Code>student_tag</Code> 第 {submit.result!.student_tag_id} 行是 {submit.result!.review_status}
          。审核通过后才会算进画像和推荐。
        </Receipt>
      )}
      <Button type="submit" look="main" busy={submit.busy}>
        {submit.busy ? '正在提交' : existing?.review_status === 'APPROVED' && !done ? '退回并重新审核' : '提交审核'}
      </Button>
    </form>
  );
}

import { useMemo, useState, type FormEvent } from 'react';
import { send } from '../../api';
import { Drawer } from '../../components/Dialog';
import { TagPicker } from '../../components/TagPicker';
import { Bones, BoneRows, Button, Choices, Code, cx, Empty, Failed, Field, pointOut, Problem, Receipt, Say, Switch, Title, useAction } from '../../components/ui';
import { closeOver, openOver, useAddress } from '../../lib/address';
import { f2, sum } from '../../lib/format';
import { PROJECT_TYPE } from '../../lib/labels';
import { PATH } from '../../lib/paths';
import { refresh, useApi } from '../../lib/store';
import type { ListedStudent, MentorOverview, MentorProject, TagCatalogItem } from '../../types';

const PAGE = '科研课题';

export function Projects() {
  const { query } = useAddress();
  const { data, error, retry } = useApi<MentorOverview>(PATH.mentor);
  // The draft lives here, so closing the drawer by accident does not lose it.
  const [draft, setDraft] = useState<Draft>(BLANK);
  const [published, setPublished] = useState<{ project: MentorProject; tags: number }>();
  const projects = data?.projects ?? [];
  const recruiting = projects.filter((p) => p.status === 'RECRUITING');
  const free = sum(recruiting.map((p) => Math.max(0, p.max_students - p.current_students)));

  return (
    <div className="mx-auto max-w-[960px]">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <Title page={PAGE}>
            <Say>{!data ? PAGE : recruiting.length ? `${recruiting.length} 个课题在招募，还有 ${free} 个名额` : '现在没有课题在招募'}</Say>
          </Title>
          <p className="mt-2 text-ink-2">学生的课题推荐按这里要求的标签和 GPA 计算。</p>
        </div>
        <Button look="main" onClick={() => openOver({ publish: 1 })}>
          发布课题
        </Button>
      </div>

      {published && (
        <div className="mt-5">
          <Receipt>
            「{published.project.title}」已写入 <Code>research_project</Code> 第 {published.project.project_id} 行，{published.tags} 条标签要求写入{' '}
            <Code>target_tag_req</Code>。<Code>sp_compute_recommendations</Code> 已经为全部学生重算课题推荐。
          </Receipt>
        </div>
      )}

      <div className="mt-8">
        {!data ? (
          error ? (
            <Failed what="课题" why={error} retry={retry} />
          ) : (
            <Bones>
              <BoneRows rows={2} height={170} />
            </Bones>
          )
        ) : projects.length ? (
          projects.map((p) => <Project key={p.project_id} project={p} />)
        ) : (
          <Empty title="还没有发布过课题">点「发布课题」，写清楚要求的标签，学生的推荐会马上更新。</Empty>
        )}
        {projects.length > 0 && <p className="source mt-3">来自 /api/mentor/overview（research_project 和 target_tag_req），最新发布的在前。</p>}
      </div>

      {query.has('publish') && (
        <Publish
          {...{ draft, setDraft }}
          onClose={() => closeOver('publish')}
          onPublished={(project) => {
            setPublished({ project, tags: draft.needs.length });
            setDraft(BLANK);
            closeOver('publish');
          }}
        />
      )}
    </div>
  );
}

function Project({ project: p }: { project: MentorProject }) {
  const free = Math.max(0, p.max_students - p.current_students);
  return (
    <article className="grid gap-x-12 gap-y-3 border-t border-line-2 py-6 md:grid-cols-[minmax(0,1fr)_220px]">
      <div>
        <h2 className="text-20">{p.title}</h2>
        <p className="mt-2 text-ink-2">{p.summary}</p>
        <p className="mt-2 text-13 text-ink-2">要求：{p.required_tags_json.join('、') || '没有要求标签'}</p>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-5 gap-y-1 text-13 [&>dt]:text-ink-3">
        <dt>名额</dt>
        <dd className="flex flex-wrap items-center gap-1.5">
          {Array.from({ length: p.max_students }, (_, i) => (
            <i key={i} className={cx('bead', i >= p.current_students && 'waiting')} aria-hidden />
          ))}
          <span className="ml-1">
            {p.status !== 'RECRUITING' ? '已停止招募' : free ? `还招 ${free} 人` : '已招满'}
          </span>
        </dd>
        <dt>类型</dt>
        <dd>{PROJECT_TYPE[p.project_type] ?? p.project_type}</dd>
        <dt>难度</dt>
        <dd>{p.difficulty_level} 星</dd>
        <dt>GPA</dt>
        <dd>不低于 {f2(p.min_gpa_req)}</dd>
        <dt>编号</dt>
        <dd>{p.project_code}</dd>
      </dl>
    </article>
  );
}

interface Need {
  tag: TagCatalogItem;
  proficiency: number;
  importance: number;
  must: boolean;
}
interface Draft {
  code: string;
  title: string;
  type: string;
  difficulty: number;
  gpa: string;
  seats: string;
  summary: string;
  needs: Need[];
}
const BLANK: Draft = { code: '', title: '', type: 'KEY_LAB', difficulty: 3, gpa: '3.40', seats: '3', summary: '', needs: [] };
/** target_tag_req stores the weight. The existing requirements lie between 1.1 and 2.0. */
const IMPORTANCE = [
  { value: 1.2, label: '一般' },
  { value: 1.5, label: '重要' },
  { value: 2, label: '关键' },
];

function Publish(p: { draft: Draft; setDraft: (d: Draft) => void; onClose: () => void; onPublished: (project: MentorProject) => void }) {
  const { draft } = p;
  const catalog = useApi<{ tags: TagCatalogItem[] }>(PATH.catalog);
  const students = useApi<{ students: ListedStudent[] }>(PATH.students);
  const holders = useMemo(() => {
    const count = new Map<string, number>();
    for (const s of students.data?.students ?? []) for (const t of s.approved_tags_json) count.set(t.tag_name, (count.get(t.tag_name) ?? 0) + 1);
    return count;
  }, [students.data]);
  const [checked, setChecked] = useState(false);
  const change = (part: Partial<Draft>) => p.setDraft({ ...draft, ...part });
  const setNeed = (id: number, part: Partial<Need>) => change({ needs: draft.needs.map((n) => (n.tag.tag_id === id ? { ...n, ...part } : n)) });

  const gpa = Number(draft.gpa);
  const seats = Number(draft.seats);
  const problems = {
    title: draft.title.trim().length < 3 ? '至少 3 个字' : undefined,
    code: draft.code.trim().length < 2 ? '填一个没有用过的编号' : undefined,
    gpa: draft.gpa.trim() === '' || !(gpa >= 0 && gpa <= 4.5) ? '0 到 4.5 之间' : undefined,
    seats: !Number.isInteger(seats) || seats < 1 || seats > 20 ? '1 到 20 人' : undefined,
    needs: draft.needs.length ? undefined : '至少选一个，推荐靠它匹配学生',
    summary: draft.summary.trim().length < 5 ? '至少 5 个字' : undefined,
  };
  const problem = (field: keyof typeof problems) => (checked ? problems[field] : undefined);
  const publish = useAction(async () => {
    const { project } = await send<{ project: MentorProject }>('POST', '/api/mentor/projects', {
      project_code: draft.code.trim(),
      title: draft.title.trim(),
      project_type: draft.type,
      difficulty_level: draft.difficulty,
      min_gpa_req: gpa,
      max_students: seats,
      summary: draft.summary.trim(),
      tag_requirements: draft.needs.map((n) => ({
        tag_id: n.tag.tag_id,
        required_proficiency: n.proficiency,
        importance_weight: n.importance,
        is_mandatory: n.must,
      })),
    });
    await refresh(PATH.mentor);
    p.onPublished(project);
  });
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (Object.values(problems).some(Boolean)) pointOut(e.currentTarget, () => setChecked(true));
    else void publish.run();
  }

  return (
    <Drawer title="发布课题" note="发布后，全部学生的课题推荐会马上重算" onClose={p.onClose}>
      <form noValidate className="space-y-5" onSubmit={onSubmit}>
        <Field label="课题名称" error={problem('title')}>
          {(control) => <input {...control} className="field" maxLength={160} value={draft.title} onChange={(e) => change({ title: e.target.value })} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="课题编号" error={problem('code')}>
            {(control) => (
              <input {...control} className="field" maxLength={32} placeholder="例如 RP-2026-09" value={draft.code} onChange={(e) => change({ code: e.target.value })} />
            )}
          </Field>
          <Field label="类型">
            {(control) => (
              <select {...control} className="field" value={draft.type} onChange={(e) => change({ type: e.target.value })}>
                {Object.entries(PROJECT_TYPE).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="GPA 不低于" error={problem('gpa')}>
            {(control) => (
              <input {...control} type="number" min={0} max={4.5} step={0.05} className="field" value={draft.gpa} onChange={(e) => change({ gpa: e.target.value })} />
            )}
          </Field>
          <Field label="招收人数" error={problem('seats')}>
            {(control) => (
              <input {...control} type="number" min={1} max={20} step={1} className="field" value={draft.seats} onChange={(e) => change({ seats: e.target.value })} />
            )}
          </Field>
        </div>
        <div>
          <p className="label">难度，5 星最难</p>
          <Choices label="难度" value={draft.difficulty} onPick={(difficulty) => change({ difficulty })} options={LEVELS} />
        </div>

        <div>
          <Field label="要求的标签" error={problem('needs')} hint="数字是向你开放标签的学生里，已经具备的人数。">
            {(control) => (
              <TagPicker
                control={control}
                tags={(catalog.data?.tags ?? []).filter((t) => !draft.needs.some((n) => n.tag.tag_id === t.tag_id))}
                placeholder={catalog.error ? `标签没有读出来，${catalog.error}` : '输入名称，选一个加进来'}
                note={(t) => `${holders.get(t.tag_name) ?? 0} 人具备`}
                onPick={(tag) => change({ needs: [...draft.needs, { tag, proficiency: 3, importance: 1.5, must: false }] })}
              />
            )}
          </Field>
          <ul className="mt-2">
            {draft.needs.map(({ tag, ...n }) => (
              <li key={tag.tag_id} className="border-b border-line py-2">
                <div className="flex items-center justify-between">
                  {tag.tag_name}
                  <Button look="quiet" className="!text-13" onClick={() => change({ needs: draft.needs.filter((x) => x.tag !== tag) })}>
                    移除<span className="sr-only">{tag.tag_name}</span>
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 text-13 text-ink-2">
                  <span className="flex items-center gap-1">
                    熟练度
                    <Choices
                      label={`${tag.tag_name}要求的熟练度`}
                      value={n.proficiency}
                      onPick={(proficiency) => setNeed(tag.tag_id, { proficiency })}
                      options={LEVELS}
                    />
                  </span>
                  <Choices label={`${tag.tag_name}的重要性`} value={n.importance} onPick={(importance) => setNeed(tag.tag_id, { importance })} options={IMPORTANCE} />
                  <span className="flex min-h-[--hit] items-center gap-2">
                    必须具备
                    <Switch label={`必须具备${tag.tag_name}`} on={n.must} onChange={(must) => setNeed(tag.tag_id, { must })} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <Field label="研究内容" error={problem('summary')}>
          {(control) => (
            <textarea {...control} className="field" rows={4} maxLength={600} value={draft.summary} onChange={(e) => change({ summary: e.target.value })} />
          )}
        </Field>
        {publish.error && <Problem>没有发布成功，{publish.error}。</Problem>}
        <Button type="submit" look="main" busy={publish.busy}>
          {publish.busy ? '正在发布' : '发布并重算推荐'}
        </Button>
      </form>
    </Drawer>
  );
}
const LEVELS = [1, 2, 3, 4, 5].map((n) => ({ value: n, label: <span className="px-1">{n}</span> }));

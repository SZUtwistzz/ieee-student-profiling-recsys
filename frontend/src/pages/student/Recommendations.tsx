import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Bookmark, X } from 'lucide-react';
import { send } from '../../api';
import { Confirm, Drawer } from '../../components/Dialog';
import { ScoreLines, Stack, StackKey } from '../../components/Score';
import { Bones, BoneRows, Button, Choices, Code, cx, Empty, Failed, Link, Problem, Receipt, Title, useAction } from '../../components/ui';
import { closeOver, openOver, setQuery, useAddress } from '../../lib/address';
import { f1, f2, now } from '../../lib/format';
import { KIND, KINDS, subtitle, TAG_STATUS } from '../../lib/labels';
import { notify } from '../../lib/notices';
import { PATH } from '../../lib/paths';
import { governing, isMatched, seenModules } from '../../lib/privacy';
import { useRecFeedback, useSeenRows, type Decision, type RecFeedback, type RecState } from '../../lib/recFeedback';
import { PARTS, scoreOf } from '../../lib/scoring';
import { patch, refresh, useApi } from '../../lib/store';
import { useEscape } from '../../lib/useEscape';
import { useRoomy } from '../../lib/useMedia';
import { useSlide } from '../../lib/useSlide';
import type { FullProfile, MentorBrief, PrivacyPolicy, RecommendationItem, ScoringRule, TargetType } from '../../types';

const PAGE = '科研推荐';
interface Recs {
  recommendations: RecommendationItem[];
  active_rules: ScoringRule[];
}
const NONE: RecommendationItem[] = [];

const STATE: Record<Exclude<RecState, 'NEW'>, string> = {
  RATED: '已评分',
  BOOKMARKED: '已收藏',
  APPLIED: '已申请',
  DISMISSED: '不感兴趣',
};
const CHOICES = [
  { action: 'BOOKMARK', after: 'BOOKMARKED', name: '收藏', settled: '已收藏', look: undefined },
  { action: 'DISMISS', after: 'DISMISSED', name: '不感兴趣', settled: '已标为不感兴趣', look: 'quiet' },
] as const;
const VERB: Record<Decision, string> = { BOOKMARK: '收藏', APPLY: '申请', DISMISS: '「不感兴趣」', RATE: '评分' };

export function Recommendations() {
  const { query } = useAddress();
  const roomy = useRoomy();
  const kind = KINDS.find((k) => k === query.get('kind')) ?? KINDS[0];
  const { data, error, retry } = useApi<Recs>(PATH.myRecommendations);
  const all = data?.recommendations ?? NONE;
  const recs = useMemo(() => all.filter((r) => r.target_type === kind).sort((a, b) => a.rank_no - b.rank_no), [all, kind]);
  const rule = data?.active_rules.find((r) => r.target_type === kind);
  const open = recs.find((r) => r.target_id === Number(query.get('open')));

  const feedback = useRecFeedback(all, {
    reload: () => refresh(PATH.myRecommendations),
    onUpdated: (rec) =>
      patch<Recs>(PATH.myRecommendations, (d) => ({
        ...d,
        recommendations: d.recommendations.map((r) => (r.rec_id === rec.rec_id ? rec : r)),
      })),
    onDecided: () => void refresh(PATH.myRecommendations),
    onFailed: (rec, action, why) => notify(`「${rec.target_name}」的${VERB[action]}没有保存，${why}。已经恢复原样。`, true),
  });

  const order = recs.map((r) => r.rec_id).join();
  const list = useSlide<HTMLOListElement>(order);
  useSeenRows(list, order, feedback.recordSeen);

  // Reading starts with a click on a name. A detail that comes back after a refresh or by a link is not a new click.
  const byHand = useRef(false);
  const show = (rec: RecommendationItem) => {
    byHand.current = true;
    feedback.openView(rec.rec_id);
    openOver({ kind, open: rec.target_id });
  };
  const before = useRef(open);
  useEffect(() => {
    const left = before.current;
    before.current = open;
    if (open || !left) return;
    feedback.closeView();
    list.current?.querySelector<HTMLElement>(`[data-rec-id="${left.rec_id}"] button`)?.focus();
  }, [open?.rec_id]);

  useEscape(roomy && Boolean(open), () => closeOver('open'));

  const [applying, setApplying] = useState<RecommendationItem>();
  const recompute = useAction(async () => {
    const res = await send<{ procedure: string; elapsed_ms: number }>('POST', '/api/recommendations/recompute', { target_type: 'ALL' });
    await refresh(PATH.myRecommendations);
    return res;
  });

  const detail = open && rule && (
    <Detail key={open.rec_id} {...{ rec: open, rule, feedback }} onApply={() => setApplying(open)} />
  );
  return (
    <div className="mx-auto max-w-[1180px]">
      <Title page={PAGE} />
      <p className="mt-2 max-w-[720px] text-ink-2">
        {recs.length
          ? `${recs.length} ${KIND[kind].unit}按匹配分排序，从 ${f1(recs[0].total_score)} 到 ${f1(Math.min(...recs.map((r) => r.total_score)))}。点名字看分数怎么来，还差什么。`
          : '按你通过的标签、成绩、科研竞赛和历史偏好，给课题、导师和竞赛排序。'}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <Choices
          label="推荐类型"
          value={kind}
          onPick={(k: TargetType) => setQuery({ kind: k, open: null })}
          options={KINDS.map((k) => ({ value: k, label: KIND[k].name }))}
        />
        <Button busy={recompute.busy} onClick={() => void recompute.run()}>
          {recompute.busy ? '正在重算' : '重算推荐'}
        </Button>
      </div>
      <div className="mt-3 space-y-2 empty:hidden">
        {recompute.error && <Problem>没有重算成功，{recompute.error}。</Problem>}
        {recompute.result && (
          <Receipt>
            <Code>{recompute.result.procedure}</Code> 用时 {recompute.result.elapsed_ms} ms，三类推荐都按最新的画像重排了
          </Receipt>
        )}
        {error && data && <Problem>列表没有更新，{error}。现在看到的是上一次的结果。</Problem>}
      </div>

      <div className="mt-4 grid items-start gap-x-12 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          {!open && <Undoable {...{ recs, feedback }} />}
          {rule && (
            <div className="border-b border-line-2 pb-2">
              <StackKey lines={PARTS.map((p) => ({ label: p.short, weight: rule[p.weight] }))} />
            </div>
          )}
          {!data ? (
            error ? (
              <Failed what="推荐" why={error} retry={retry} />
            ) : (
              <Bones>
                <BoneRows rows={8} height={68} />
              </Bones>
            )
          ) : recs.length && rule ? (
            <ol ref={list}>
              {recs.map((rec) => (
                <Row key={rec.rec_id} {...{ rec, rule, feedback }} open={rec === open} onOpen={() => show(rec)} />
              ))}
            </ol>
          ) : (
            <Empty title={`还没有${KIND[kind].name}的推荐`}>点「重算推荐」，系统会按现在的画像生成一份。</Empty>
          )}
          {data && <p className="source mt-3">来自 /api/recommendations/my（v_rec_explainable_detail），由 sp_compute_recommendations 计算。</p>}
        </div>

        {roomy && (
          <aside className="sticky top-7 max-h-[calc(100dvh-56px)] overflow-y-auto" aria-label={open ? '推荐详情' : '分数怎么来'}>
            {open ? (
              <Panel rec={open} focus={byHand.current}>
                {detail}
              </Panel>
            ) : (
              rule && <HowItWorks kind={kind} rule={rule} />
            )}
          </aside>
        )}
      </div>

      {!roomy && open && (
        <Drawer title={open.target_name} note={subtitle(open)} onClose={() => closeOver('open')}>
          {detail}
        </Drawer>
      )}
      {applying && (
        <Apply
          rec={applying}
          onClose={() => setApplying(undefined)}
          onConfirm={() => {
            void feedback.decide(applying.rec_id, 'APPLY');
            setApplying(undefined);
          }}
        />
      )}
    </div>
  );
}

interface One {
  rec: RecommendationItem;
  rule: ScoringRule;
  feedback: RecFeedback;
}

/** One line per opportunity. The bars share one scale, so the list can be compared by eye from top to bottom. */
function Row({ rec, rule, feedback, open, onOpen }: One & { open: boolean; onOpen: () => void }) {
  const state = feedback.stateOf(rec);
  const total = rec.matched_tags_json.length + rec.missing_tags_json.length;
  return (
    <li
      data-rec-id={rec.rec_id}
      data-slide={rec.rec_id}
      className={cx(
        'relative grid grid-cols-[1.5rem_minmax(0,1fr)_3rem] items-center gap-x-3 gap-y-1 border-b border-line py-2.5 transition-colors hover:bg-linen',
        'md:grid-cols-[1.5rem_minmax(0,1fr)_9.5rem_3rem_5.5rem]',
        open && 'bg-linen'
      )}
    >
      <span className="self-start pt-0.5 text-13 text-ink-3">{rec.rank_no}</span>
      <div className={cx('min-w-0', state === 'DISMISSED' && 'text-ink-3')}>
        <button type="button" aria-expanded={open} className="block w-full text-left after:absolute after:inset-0 lg:truncate" onClick={onOpen}>
          {rec.target_name}
        </button>
        <p className={cx('text-13 lg:truncate', state === 'DISMISSED' ? 'text-ink-3' : 'text-ink-2')}>
          {total > 0 && `命中 ${rec.matched_tags_json.length}/${total}，`}
          {subtitle(rec)}
        </p>
      </div>
      <div className="col-start-2 row-start-2 md:col-start-auto md:row-start-auto">
        <Stack parts={scoreOf(rec, rule).parts} />
      </div>
      <span className="col-start-3 row-start-1 self-start text-right md:col-start-auto md:row-start-auto md:self-center">{f1(rec.total_score)}</span>
      <div className="relative z-[1] col-start-3 row-start-2 justify-self-end whitespace-nowrap text-13 md:col-start-auto md:row-start-auto">
        <Mark {...{ rec, state, feedback }} />
      </div>
    </li>
  );
}

/** The one action of a row, or what it has turned into. For a few seconds after a decision it takes the decision back. */
function Mark({ rec, state, feedback }: { rec: RecommendationItem; state: RecState; feedback: RecFeedback }) {
  if (feedback.waiting.has(rec.rec_id))
    return (
      <button type="button" className="link min-h-[--hit]" onClick={() => feedback.undo(rec.rec_id)}>
        撤销<span className="sr-only">对{rec.target_name}的操作</span>
      </button>
    );
  if (state === 'BOOKMARKED' || state === 'APPLIED')
    return (
      <span className="inline-flex min-h-[--hit] items-center gap-1 text-ink-2">
        {state === 'BOOKMARKED' && <Bookmark size={14} strokeWidth={1.5} className="fill-clay text-clay" aria-hidden />}
        {STATE[state]}
      </span>
    );
  return (
    <button
      type="button"
      className="btn btn-quiet !px-1.5 !text-13"
      onClick={() => feedback.decide(rec.rec_id, 'BOOKMARK')}
    >
      <Bookmark size={14} strokeWidth={1.5} aria-hidden />
      收藏<span className="sr-only">{rec.target_name}</span>
    </button>
  );
}

/** Tells a screen reader that a decision can still be taken back. Sighted users see the button change. */
function Undoable({ recs, feedback }: { recs: RecommendationItem[]; feedback: RecFeedback }) {
  const held = recs.filter((r) => feedback.waiting.has(r.rec_id));
  return (
    <p className="sr-only" aria-live="polite">
      {held.map((r) => `${r.target_name}${STATE[feedback.stateOf(r) as keyof typeof STATE]}，5 秒内可以撤销。`).join('')}
    </p>
  );
}

/** The detail beside the list. A pointer or key that opened it brings the focus along. */
function Panel({ rec, focus, children }: { rec: RecommendationItem; focus: boolean; children: ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) title.current?.focus({ preventScroll: true });
  }, [rec.rec_id]);
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <h2 ref={title} tabIndex={-1} className="text-20">
          {rec.target_name}
        </h2>
        <Button look="quiet" aria-label="关闭详情" className="-mr-1 -mt-1 shrink-0" onClick={() => closeOver('open')}>
          <X size={20} strokeWidth={1.5} />
        </Button>
      </div>
      <p className="mb-4 text-13 text-ink-2">{subtitle(rec)}</p>
      {children}
    </>
  );
}

function Detail({ rec, rule, feedback, onApply }: One & { onApply: () => void }) {
  const me = useApi<FullProfile>(PATH.me);
  const catalog = useApi<{ tags: { tag_id: number; tag_name: string }[] }>(PATH.catalog);
  const state = feedback.stateOf(rec);
  const waiting = feedback.waiting.get(rec.rec_id);
  const applied = state === 'APPLIED';
  const gpa = me.data?.wide_profile?.gpa;
  const names = [...rec.matched_tags_json, ...rec.missing_tags_json];

  return (
    <>
      <Undoable recs={[rec]} feedback={feedback} />
      <div className="flex flex-wrap items-center gap-2">
        <Button look="main" done={applied} className={cx(applied && '!px-0 font-medium !text-ink')} onClick={onApply}>
          {applied && <i className="bead key" />}
          {applied ? '已申请' : '申请'}
        </Button>
        {!applied &&
          CHOICES.map(({ action, after, name, settled, look }) => {
            const held = waiting === action;
            const done = state === after && !held;
            return (
              <Button
                key={action}
                look={look}
                done={done}
                onClick={() => (held ? feedback.undo(rec.rec_id) : void feedback.decide(rec.rec_id, action))}
              >
                {held ? `撤销${name}` : done ? settled : name}
              </Button>
            );
          })}
      </div>

      <h3 className="mt-6 border-b border-line-2 pb-1 text-body">分数怎么来</h3>
      <ScoreLines lines={PARTS.map((p) => ({ label: p.label, score: rec[p.score], weight: rule[p.weight] }))} total="匹配分" />

      <h3 className="mt-6 border-b border-line-2 pb-1 text-body">
        {names.length ? `要求 ${names.length} 个标签，你命中 ${rec.matched_tags_json.length} 个` : '没有要求标签'}
      </h3>
      <ul>
        {names.map((name) => {
          const held = rec.matched_tags_json.includes(name);
          const mine = me.data?.tags.find((t) => t.tag_name === name);
          const id = mine?.tag_id ?? catalog.data?.tags.find((t) => t.tag_name === name)?.tag_id;
          return (
            <li key={name} className="flex min-h-[--hit] items-center gap-3 border-b border-line">
              <i className={cx('bead', held ? 'key' : mine ? TAG_STATUS[mine.review_status].mark : 'off')} />
              <span className={cx('min-w-0 flex-1', !held && 'text-ink-2')}>{name}</span>
              {held ? (
                <span className="text-13 text-ink-2">{mine && `熟练度 ${mine.proficiency}`}</span>
              ) : mine?.review_status === 'PENDING' ? (
                <span className="text-13 text-ink-2">审核中</span>
              ) : (
                id && (
                  <Link to={`/tags?declare=${id}`} className="link min-h-[--hit] text-13">
                    {mine?.review_status === 'REVISION_REQUIRED' ? '去补充' : '去申报'}
                    <span className="sr-only">{name}</span>
                  </Link>
                )
              )}
            </li>
          );
        })}
      </ul>
      {gpa != null && (
        <p className="mt-3 text-13 text-ink-2">
          GPA 门槛 {f2(rec.target_min_gpa)}，你是 {f2(gpa)}，
          {gpa < rec.target_min_gpa ? '还没有达到。' : gpa >= rec.target_min_gpa + 0.3 ? '高出 0.3 以上，学业适配满分。' : '已经达到。'}
        </p>
      )}
      {rec.target_type === 'MENTOR' && <Sight rec={rec} />}

      {(state === 'NEW' || state === 'RATED') && (
        <Rating
          held={waiting === 'RATE'}
          done={state === 'RATED'}
          onRate={(n) => void feedback.decide(rec.rec_id, 'RATE', n)}
          onUndo={() => feedback.undo(rec.rec_id)}
        />
      )}
      <p className="source mt-5">数据库的说明：{rec.explanation_text}</p>
    </>
  );
}

function Rating(p: { held: boolean; done: boolean; onRate: (n: number) => void; onUndo: () => void }) {
  const [chosen, setChosen] = useState(0);
  if (p.done && !p.held) return <p className="mt-6 text-13 text-ink-2">你已经给这条推荐评过分，它算进了历史偏好。</p>;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-2">
      <span className="min-w-[7.5rem] text-13 text-ink-2">{p.held ? '再点一次可以撤销' : '这条推荐准不准？'}</span>
      <Choices
        label="这条推荐准不准，1 分最低，5 分最高"
        value={p.held ? chosen : 0}
        onPick={(n) => {
          if (p.held && n === chosen) return p.onUndo();
          setChosen(n);
          p.onRate(n);
        }}
        options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: <span className="px-1">{n}</span> }))}
      />
    </div>
  );
}

/** What this mentor sees of the student now, and what they would see as a matched mentor. */
function useSight(rec: RecommendationItem) {
  const mentor = rec.target_type === 'MENTOR';
  const policies = useApi<{ policies: PrivacyPolicy[] }>(mentor ? PATH.policies : null);
  const mentors = useApi<{ mentors: MentorBrief[] }>(mentor ? PATH.mentors : null);
  const me = useApi<FullProfile>(PATH.me);
  const recs = useApi<Recs>(PATH.myRecommendations);
  const who = mentors.data?.mentors.find((m) => m.mentor_id === rec.target_id);
  if (!who || !policies.data || !me.data || !recs.data) return;
  const already = isMatched(who, recs.data.recommendations, me.data.research);
  const sees = (matched: boolean) => seenModules(governing(policies.data!.policies, who, matched, now())) || '基本信息';
  return { already, today: sees(already), then: sees(true) };
}
function Sight({ rec }: { rec: RecommendationItem }) {
  const sight = useSight(rec);
  if (!sight) return null;
  const { already, today, then } = sight;
  return (
    <p className="mt-3 text-13 text-ink-2">
      {rec.target_name}
      {already ? '是你的已匹配导师，' : ''}现在能看到你的{today}
      {already ? '' : then === today ? '，收藏或申请以后也一样' : `。收藏或申请以后算已匹配，能看到你的${then}`}。
      <Link to="/privacy" className="link">
        调整授权
      </Link>
    </p>
  );
}

function Apply({ rec, onConfirm, onClose }: { rec: RecommendationItem; onConfirm: () => void; onClose: () => void }) {
  const sight = useSight(rec);
  return (
    <Confirm title={rec.target_type === 'MENTOR' ? `向${rec.target_name}提交申请？` : '提交申请？'} action="提交申请" onConfirm={onConfirm} onClose={onClose}>
      {rec.target_type !== 'MENTOR' && <p className="text-ink">{rec.target_name}</p>}
      {sight && (
        <p>
          {rec.target_name}
          {sight.already ? '已经是' : '会成为'}你的已匹配导师，能看到你的{sight.then}。
        </p>
      )}
      <p>提交后不能撤回，这条推荐会一直标着「已申请」。</p>
    </Confirm>
  );
}

const ABILITY: Record<TargetType, string> = {
  PROJECT: '画像里的科研分占 55%，技能分占 45%。',
  MENTOR: '画像里的科研分占 65%，技能分占 35%。',
  COMPETITION: '画像里的竞赛分占 65%，技能分占 35%。',
};
/** Shown until a row is picked. The words follow sp_compute_recommendations and fn_calc_tag_affinity. */
function HowItWorks({ kind, rule }: { kind: TargetType; rule: ScoringRule }) {
  const why = [
    '你通过审核的标签，占要求的多少。熟练度没到要求的，按比例打折。',
    '你的 GPA 和门槛比，高出 0.3 就是满分。',
    ABILITY[kind],
    '从 60 分开始，点开、收藏、申请和高评分会加分，不感兴趣会减分。',
  ];
  return (
    <>
      <h2 className="text-20">分数怎么来</h2>
      <p className="mt-1 text-ink-2">四项各自满分 100，乘以权重再相加。权重由学业中心设定。</p>
      <dl className="parts mt-4">
        {PARTS.map((p, i) => (
          <div key={p.score} className="grid grid-cols-[minmax(0,1fr)_auto] border-t border-line py-3">
            <dt className="flex items-baseline gap-3">
              <i className="part" />
              {p.label}
            </dt>
            <dd>{Math.round(rule[p.weight] * 1000) / 10}%</dd>
            <dd className="pl-[22px] text-13 text-ink-2">{why[i]}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

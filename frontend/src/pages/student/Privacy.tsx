import { useMemo, useRef, useState, type FormEvent } from 'react';
import { because, send } from '../../api';
import { Drawer } from '../../components/Dialog';
import { Bones, BoneRows, Button, Choices, cx, Empty, Failed, Field, Problem, Say, Section, Switch, Title, useAction } from '../../components/ui';
import { visitTitle } from '../../lib/board';
import { day, f2, minute, now, personName } from '../../lib/format';
import { notify } from '../../lib/notices';
import { PATH } from '../../lib/paths';
import { AUDIENCE, governing, inForce, isMatched, moduleNames, MODULES, seenModules, type AllowField } from '../../lib/privacy';
import { patch, peek, refresh, useApi } from '../../lib/store';
import type { AccessLog, FullProfile, MentorBrief, PrivacyPolicy, RecommendationItem } from '../../types';

const PAGE = '隐私与访问';
/** A student's own log holds the latest 50 rows at most. */
const LOG_LIMIT = 50;
interface Policies {
  policies: PrivacyPolicy[];
}
type Audience = PrivacyPolicy['audience_type'];

/** The API takes a whole policy, with booleans, and rejects anything else. */
const body = (p: Omit<PrivacyPolicy, 'policy_id' | 'student_id' | 'updated_at'>) => ({
  audience_type: p.audience_type,
  specific_mentor_id: p.specific_mentor_id,
  ...Object.fromEntries(MODULES.map((m) => [m.field, Boolean(p[m.field])])),
  valid_from: p.valid_from,
  valid_until: p.valid_until,
  is_active: Boolean(p.is_active),
});

/** A switch moves at once. Writes to the same rule go out one after another, each with the rule as it is by then. */
function usePolicySwitch() {
  const queue = useRef(new Map<number, Promise<unknown>>());
  const change = (id: number, with_: (p: PrivacyPolicy) => PrivacyPolicy) =>
    patch<Policies>(PATH.policies, (d) => ({ policies: d.policies.map((p) => (p.policy_id === id ? with_(p) : p)) }));
  return (policy: PrivacyPolicy, field: AllowField | 'is_active', on: boolean, what: string) => {
    const id = policy.policy_id;
    change(id, (p) => ({ ...p, [field]: Number(on) }));
    const write = async () => {
      const latest = peek<Policies>(PATH.policies)?.policies.find((p) => p.policy_id === id);
      if (!latest) return;
      try {
        const res = await send<{ policy: PrivacyPolicy }>('PUT', `/api/privacy/policies/${id}`, body(latest));
        // Among rules for the same audience the one changed last decides, so its new time matters.
        change(id, (p) => ({ ...p, updated_at: res.policy.updated_at }));
      } catch (e) {
        change(id, (p) => ({ ...p, [field]: Number(!on) }));
        notify(`${what}没有${on ? '打开' : '关闭'}，${because(e)}。已经恢复原样。`, true);
      }
    };
    queue.current.set(id, (queue.current.get(id) ?? Promise.resolve()).then(write));
  };
}

export function Privacy() {
  const policies = useApi<Policies>(PATH.policies);
  const mentors = useApi<{ mentors: MentorBrief[] }>(PATH.mentors);
  const me = useApi<FullProfile>(PATH.me);
  const recs = useApi<{ recommendations: RecommendationItem[] }>(PATH.myRecommendations);
  const visits = useApi<{ access_logs: AccessLog[] }>(PATH.visits);
  const [adding, setAdding] = useState(false);
  const flip = usePolicySwitch();

  const ready = policies.data && mentors.data && me.data && recs.data;
  const matched = useMemo(() => {
    const all = mentors.data?.mentors ?? [];
    return new Set(all.filter((m) => isMatched(m, recs.data?.recommendations ?? [], me.data?.research ?? [])).map((m) => m.mentor_id));
  }, [mentors.data, recs.data, me.data]);

  if (!ready) {
    const parts = [policies, mentors, me, recs];
    const error = parts.find((p) => p.error)?.error;
    return (
      <div className="mx-auto max-w-[1080px]">
        <Title page={PAGE} />
        <div className="mt-8">
          {error ? (
            <Failed what="授权规则" why={error} retry={() => parts.forEach((p) => p.error && p.retry())} />
          ) : (
            <Bones>
              <BoneRows rows={4} height={84} />
            </Bones>
          )}
        </div>
      </div>
    );
  }

  const rules = policies.data!.policies;
  const staff = mentors.data!.mentors;
  const at = now();
  const deciding = (m: MentorBrief, from = rules) => governing(from, m, matched.has(m.mentor_id), at);
  const seeGpa = staff.filter((m) => deciding(m)?.allow_gpa_grades);
  const worth = contents(me.data!);

  return (
    <div className="mx-auto max-w-[1080px]">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-[760px]">
          <Title page={PAGE}>
            <Say>{seeGpa.length ? `${staff.length} 位导师里，${seeGpa.length} 位能看到你的成绩` : `${staff.length} 位导师里，没有人能看到你的成绩`}</Say>
          </Title>
          <p className="mt-2 text-ink-2">
            开关马上生效。一位导师同时符合几条规则时，只看最具体的那条：先是指定导师，再是已匹配导师，最后是全部导师。
          </p>
        </div>
        <Button look="main" onClick={() => setAdding(true)}>
          新增授权规则
        </Button>
      </div>

      <table className="table table-cards mt-8">
        <thead>
          <tr>
            <th>谁能看</th>
            {MODULES.map((m) => (
              <th key={m.code}>{m.label}</th>
            ))}
            <th>启用</th>
          </tr>
        </thead>
        <tbody>
          {rules.map((rule) => {
            const who = rule.specific_mentor_name ?? AUDIENCE[rule.audience_type];
            const live = inForce(rule, at);
            return (
              <tr key={rule.policy_id}>
                <th scope="row" data-title="wide" className="md:w-[30%]">
                  {who}
                  <span className="block text-13 text-ink-2">{reach(rule, live, at, staff.filter((m) => deciding(m) === rule))}</span>
                  <span className="block text-12 text-ink-3">
                    <span className="whitespace-nowrap">{day(rule.valid_from)} 到</span>{' '}
                    <span className="whitespace-nowrap">{day(rule.valid_until)}</span>
                  </span>
                </th>
                {MODULES.map((m) => {
                  const on = Boolean(rule[m.field]);
                  return (
                    <td key={m.code} data-label={m.label}>
                      <Switch label={`${who}能看${m.label}`} on={on} onChange={(next) => flip(rule, m.field, next, `${who}的${m.label}`)} />
                      <span className={cx('mt-0.5 block text-12', on && live ? 'text-ink-2' : 'text-ink-3')}>{on ? worth[m.field] : '看不到'}</span>
                    </td>
                  );
                })}
                <td data-label="启用">
                  <Switch label={`启用${who}的规则`} on={Boolean(rule.is_active)} onChange={(next) => flip(rule, 'is_active', next, `${who}的规则`)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rules.length && <Empty title="还没有授权规则">没有规则时，导师只能看到你的姓名、学号和方向。</Empty>}
      <p className="source mt-3">来自 /api/privacy/policies（privacy_auth_policy）。</p>

      <Section
        title="每位导师现在看到什么"
        source="在这一页按 fn_check_privacy_access 的规则算出。导师和你做过同一个课题、排在你的导师推荐前两名，或者被你收藏、申请过，就算已匹配。"
      >
        <table className="table table-cards">
          <thead>
            <tr>
              <th>导师</th>
              {MODULES.map((m) => (
                <th key={m.code}>{m.label}</th>
              ))}
              <th>依据</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((m) => {
              const rule = deciding(m);
              return (
                <tr key={m.mentor_id}>
                  <th scope="row" data-title="wide" className="md:w-[30%]">
                    {m.full_name}
                    {matched.has(m.mentor_id) && <span className="ml-2 text-13 text-ink-2">已匹配</span>}
                  </th>
                  {MODULES.map((mod) => (
                    <td key={mod.code} data-label={mod.label} className="text-13">
                      {rule?.[mod.field] ? <Seen yes>能看到</Seen> : <Seen>看不到</Seen>}
                    </td>
                  ))}
                  <td data-label="依据" className="whitespace-nowrap text-13 text-ink-2">
                    {rule ? AUDIENCE[rule.audience_type] : '没有规则'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>

      <Section
        title={visits.data ? <Say>{visitTitle(visits.data.access_logs, visits.data.access_logs.length >= LOG_LIMIT)}</Say> : '近期画像访问记录'}
        source="来自 /api/privacy/access-logs（profile_access_log），每次有人打开你的画像时由后端写入，最多返回最近 50 条。"
      >
        {!visits.data ? (
          visits.error ? (
            <Failed what="访问记录" why={visits.error} retry={visits.retry} />
          ) : (
            <Bones>
              <BoneRows rows={4} height={48} />
            </Bones>
          )
        ) : (
          visits.data.access_logs.length > 0 && (
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>访问人</th>
                  <th>看到了</th>
                  <th>没看到</th>
                </tr>
              </thead>
              <tbody>
                {visits.data.access_logs.map((v) => (
                  <tr key={v.access_log_id}>
                    <td className="whitespace-nowrap text-ink-2" data-label="时间">
                      {minute(v.accessed_at)}
                    </td>
                    <td className="whitespace-nowrap" data-label="访问人">
                      {personName(v.viewer_name)}
                    </td>
                    <td className="text-ink-2" data-label="看到了">
                      {moduleNames(v.accessed_modules) || '基本信息'}
                    </td>
                    <td data-label="没看到">{moduleNames(v.denied_modules) || <span className="text-ink-3">无</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </Section>
      {adding && <NewRule {...{ staff, rules, matched }} onClose={() => setAdding(false)} />}
    </div>
  );
}

const Seen = ({ yes, children }: { yes?: boolean; children: string }) => (
  <span className={cx('marked', !yes && 'text-ink-3')}>
    <i className={cx('bead', !yes && 'off')} />
    {children}
  </span>
);

/** What stands behind each switch, so the choice is about something concrete. */
function contents({ wide_profile: wide, tags, competitions, research }: FullProfile): Record<AllowField, string> {
  return {
    allow_gpa_grades: wide?.gpa != null ? `GPA ${f2(wide.gpa)}` : '成绩单',
    allow_skill_tags: `${tags.length} 个标签`,
    allow_competition: `${competitions.length} 项竞赛`,
    allow_research: `${research.length} 段科研`,
    allow_contact: '手机和邮箱',
  };
}

function reach(rule: PrivacyPolicy, live: boolean, at: string, mentors: MentorBrief[]): string {
  if (!rule.is_active) return '已停用';
  if (!live) return rule.valid_until < at ? '已过期' : '还没有生效';
  if (rule.audience_type === 'PEERS') return '适用于班里其他同学';
  if (rule.audience_type === 'SPECIFIC_MENTOR') return mentors.length ? '指定导师，优先于其他规则' : '指定导师，已有更新的一条规则';
  return mentors.length ? `现在适用于${mentors.map((m) => m.full_name).join('、')}` : '现在没有导师适用，更具体的规则先生效';
}

const inOneYear = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return day(now(d));
};
function NewRule(p: { staff: MentorBrief[]; rules: PrivacyPolicy[]; matched: Set<number>; onClose: () => void }) {
  const [audience, setAudience] = useState<Audience>('SPECIFIC_MENTOR');
  // Offer a mentor who has no rule of their own yet.
  const [mentorId, setMentorId] = useState(
    () => (p.staff.find((m) => !p.rules.some((r) => r.specific_mentor_id === m.mentor_id)) ?? p.staff[0]).mentor_id
  );
  const [allow, setAllow] = useState<Record<AllowField, boolean>>({
    allow_gpa_grades: false,
    allow_skill_tags: true,
    allow_competition: true,
    allow_research: true,
    allow_contact: false,
  });
  const [until, setUntil] = useState(inOneYear);
  const today = day(now());
  const late = until <= today;

  const draft: PrivacyPolicy = {
    policy_id: 0,
    student_id: 0,
    audience_type: audience,
    specific_mentor_id: audience === 'SPECIFIC_MENTOR' ? mentorId : null,
    ...(Object.fromEntries(MODULES.map((m) => [m.field, Number(allow[m.field])])) as Record<AllowField, number>),
    valid_from: `${today} 00:00:00`,
    valid_until: `${until} 00:00:00`,
    is_active: 1,
    updated_at: now(),
  };
  const ruled = p.staff.filter((m) => governing([...p.rules, draft], m, p.matched.has(m.mentor_id), now()) === draft);
  const add = useAction(async () => {
    await send('POST', '/api/privacy/policies', body(draft));
    await refresh(PATH.policies);
    p.onClose();
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!late) void add.run();
  };

  return (
    <Drawer title="新增授权规则" onClose={p.onClose}>
      <form noValidate className="space-y-5" onSubmit={onSubmit}>
        <div>
          <p className="label">谁能看</p>
          <Choices
            label="谁能看"
            value={audience}
            onPick={setAudience}
            options={(Object.keys(AUDIENCE) as Audience[]).map((a) => ({ value: a, label: AUDIENCE[a] }))}
          />
        </div>
        {audience === 'SPECIFIC_MENTOR' && (
          <Field label="导师">
            {(control) => (
              <select {...control} className="field" value={mentorId} onChange={(e) => setMentorId(Number(e.target.value))}>
                {p.staff.map((m) => (
                  <option key={m.mentor_id} value={m.mentor_id}>
                    {m.full_name}，{m.lab_name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        <div>
          <p className="label">能看什么</p>
          <ul>
            {MODULES.map((m) => (
              <li key={m.code} className="flex min-h-11 items-center justify-between border-b border-line">
                {m.label}
                <Switch label={m.label} on={allow[m.field]} onChange={(on) => setAllow((a) => ({ ...a, [m.field]: on }))} />
              </li>
            ))}
          </ul>
        </div>
        <Field label="有效期至" error={late ? '要晚于今天' : undefined}>
          {(control) => <input {...control} type="date" className="field !w-48" min={today} value={until} onChange={(e) => setUntil(e.target.value)} />}
        </Field>
        <p className="border-l-2 border-mark pl-3 text-13 text-ink-2" aria-live="polite">
          {audience === 'PEERS'
            ? `保存后，班里其他同学能看到你的${seenModules(draft) || '基本信息'}。`
            : ruled.length
              ? `保存后，${ruled.map((m) => m.full_name).join('、')}能看到你的${seenModules(draft) || '基本信息'}。`
              : '保存后暂时没有导师适用，更具体的规则先生效。'}
        </p>
        {add.error && <Problem>没有保存成功，{add.error}。</Problem>}
        <Button type="submit" look="main" busy={add.busy}>
          {add.busy ? '正在保存' : '保存规则'}
        </Button>
      </form>
    </Drawer>
  );
}

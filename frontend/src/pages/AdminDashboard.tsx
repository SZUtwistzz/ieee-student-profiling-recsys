import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckSquare,
  Database,
  RefreshCw,
  Sliders,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api';
import { EChartBox } from '../components/EChartBox';
import {
  AppShell,
  SkeletonBlock,
  StatusDot,
  type NavItem,
} from '../components/ui';
import type { AuthUser, ScoringRule, WideProfile } from '../types';

interface Props {
  user: AuthUser;
  onLogout: () => void;
}

type AdminTab = 'cohort' | 'tags' | 'scoring' | 'observatory';

const TARGET_LABEL: Record<string, string> = {
  MENTOR: '科研导师',
  PROJECT: '科研课题',
  COMPETITION: '学科竞赛',
};

export function AdminDashboard({ user, onLogout }: Props) {
  const [tab, setTab] = useState<AdminTab>('cohort');
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<WideProfile[]>([]);
  const [pendingTags, setPendingTags] = useState<any[]>([]);
  const [reviewHistory, setReviewHistory] = useState<any[]>([]);
  const [rules, setRules] = useState<ScoringRule[]>([]);
  const [funnel, setFunnel] = useState<any>(null);
  const [observatory, setObservatory] = useState<any>(null);
  const [trackFilter, setTrackFilter] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 4000);
  }

  async function loadAll() {
    const [stuRes, revRes, ruleRes, funnelRes, obsRes] = await Promise.all([
      apiRequest('/api/profiles/students'),
      apiRequest('/api/tags/reviews/pending'),
      apiRequest('/api/recommendations/rules'),
      apiRequest('/api/recommendations/funnel'),
      apiRequest('/api/observatory/summary'),
    ]);
    setStudents(stuRes.students || []);
    setPendingTags(revRes.pending || []);
    setReviewHistory(revRes.history || []);
    setRules(ruleRes.rules || []);
    setFunnel(funnelRes);
    setObservatory(obsRes);
    setLoading(false);
  }

  useEffect(() => {
    loadAll().catch((e) => {
      setLoading(false);
      showToast(`数据加载失败：${e.message}`);
    });
  }, []);

  const tracks = useMemo(() => Array.from(new Set(students.map((s) => s.major_track))), [students]);
  const visibleStudents = useMemo(
    () => (trackFilter ? students.filter((s) => s.major_track === trackFilter) : students),
    [students, trackFilter]
  );

  const trackBarOption = useMemo(() => {
    const groups = new Map<string, { idxSum: number; resSum: number; cnt: number }>();
    students.forEach((s) => {
      const cur = groups.get(s.major_track) || { idxSum: 0, resSum: 0, cnt: 0 };
      cur.idxSum += s.overall_index_score || 0;
      cur.resSum += s.research_radar_score || 0;
      cur.cnt += 1;
      groups.set(s.major_track, cur);
    });
    const names = Array.from(groups.keys());
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#141413',
        borderWidth: 0,
        textStyle: { color: '#FAF9F5', fontSize: 12 },
      },
      legend: { bottom: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { fontSize: 12, color: '#5E5D59' } },
      grid: { top: 20, left: 36, right: 16, bottom: 44 },
      xAxis: {
        type: 'category',
        data: names,
        axisLine: { lineStyle: { color: '#E8E6DC' } },
        axisTick: { show: false },
        axisLabel: { color: '#5E5D59', fontSize: 12 },
      },
      yAxis: {
        type: 'value',
        max: 100,
        splitLine: { lineStyle: { color: '#EFECE3' } },
        axisLabel: { color: '#87867F', fontSize: 11 },
      },
      series: [
        {
          name: '综合画像指数',
          type: 'bar',
          barMaxWidth: 28,
          data: names.map((n) => Number((groups.get(n)!.idxSum / groups.get(n)!.cnt).toFixed(1))),
          itemStyle: { color: '#D97757', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: '科研潜力均值',
          type: 'bar',
          barMaxWidth: 28,
          data: names.map((n) => Number((groups.get(n)!.resSum / groups.get(n)!.cnt).toFixed(1))),
          itemStyle: { color: '#3D6B59', borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [students]);

  const funnelBarOption = useMemo(() => {
    const sum = funnel?.summary;
    if (!sum) return {};
    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#141413',
        borderWidth: 0,
        textStyle: { color: '#FAF9F5', fontSize: 12 },
      },
      grid: { top: 16, left: 36, right: 16, bottom: 28 },
      xAxis: {
        type: 'category',
        data: ['曝光', '点击', '收藏', '申请', '忽略'],
        axisLine: { lineStyle: { color: '#E8E6DC' } },
        axisTick: { show: false },
        axisLabel: { color: '#5E5D59', fontSize: 12 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#EFECE3' } },
        axisLabel: { color: '#87867F', fontSize: 11 },
      },
      series: [
        {
          type: 'bar',
          barWidth: '42%',
          data: [
            { value: sum.impressions || 0, itemStyle: { color: '#87867F', borderRadius: [4, 4, 0, 0] } },
            { value: sum.clicks || 0, itemStyle: { color: '#4A5568', borderRadius: [4, 4, 0, 0] } },
            { value: sum.bookmarks || 0, itemStyle: { color: '#D97757', borderRadius: [4, 4, 0, 0] } },
            { value: sum.applies || 0, itemStyle: { color: '#3D6B59', borderRadius: [4, 4, 0, 0] } },
            { value: sum.dismisses || 0, itemStyle: { color: '#A8443A', borderRadius: [4, 4, 0, 0] } },
          ],
        },
      ],
    };
  }, [funnel]);

  async function batchRefreshWide() {
    setBusy(true);
    try {
      const res = await apiRequest('/api/profiles/refresh', { method: 'POST', body: JSON.stringify({}) });
      await loadAll();
      showToast(`已完成全班 ${res.result?.refreshed_count || students.length} 名学生的画像更新`);
    } finally {
      setBusy(false);
    }
  }

  async function batchSnapshot() {
    setBusy(true);
    try {
      const label = `2025秋班级快照_${new Date().toISOString().slice(11, 16).replace(':', '')}`;
      await apiRequest('/api/profiles/snapshots', {
        method: 'POST',
        body: JSON.stringify({ term_id: 3, snapshot_label: label }),
      });
      await loadAll();
      showToast(`已为全班保存成长快照「${label}」`);
    } finally {
      setBusy(false);
    }
  }

  async function reviewTag(studentTagId: number, decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUIRED') {
    setBusy(true);
    try {
      await apiRequest('/api/tags/reviews', {
        method: 'POST',
        body: JSON.stringify({
          student_tag_id: studentTagId,
          decision,
          review_comment:
            decision === 'APPROVED'
              ? '学业中心核验材料属实，认证通过。'
              : '佐证说明不足，请补充后重新提交。',
          auto_refresh_wide: true,
        }),
      });
      await loadAll();
      showToast(decision === 'APPROVED' ? '已通过标签审核并更新学生画像' : '已更新审核结果');
    } finally {
      setBusy(false);
    }
  }

  function updateLocalRule(ruleId: number, field: keyof ScoringRule, value: number) {
    setRules((prev) => prev.map((r) => (r.rule_id === ruleId ? { ...r, [field]: value } : r)));
  }

  async function saveRule(rule: ScoringRule) {
    setBusy(true);
    try {
      await apiRequest(`/api/recommendations/rules/${rule.rule_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          rule_name: rule.rule_name,
          w_tag_match: Number(rule.w_tag_match),
          w_academic_fit: Number(rule.w_academic_fit),
          w_research_comp: Number(rule.w_research_comp),
          w_feedback_pref: Number(rule.w_feedback_pref),
          recompute_after_save: true,
        }),
      });
      await loadAll();
      showToast(`已保存${TARGET_LABEL[rule.target_type]}推荐权重并重新排序`);
    } catch (e: any) {
      showToast(`保存失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  const navItems: NavItem[] = [
    { key: 'cohort', label: '班级画像', icon: Users },
    { key: 'tags', label: '标签审核', icon: CheckSquare, badge: pendingTags.length },
    { key: 'scoring', label: '推荐配置', icon: Sliders },
    { key: 'observatory', label: '数据库观测台', icon: Database },
  ];

  return (
    <AppShell
      user={user}
      roleLabel="学业发展中心"
      navItems={navItems}
      activeKey={tab}
      onSelectNav={(k) => setTab(k as AdminTab)}
      onLogout={onLogout}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {loading ? (
        <div className="space-y-6">
          <SkeletonBlock className="h-12 w-64" />
          <SkeletonBlock className="h-64" />
          <SkeletonBlock className="h-72" />
        </div>
      ) : (
        <>
          {/* TAB 1: Cohort Wide Table */}
          {tab === 'cohort' && (
            <div className="space-y-8">
              <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-line">
                <div>
                  <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                    IEEE 荣誉班学生画像总览
                  </h1>
                  <p className="text-[13.5px] text-ink-secondary mt-1">
                    共 {students.length} 名在籍荣誉班学生，覆盖 {tracks.length} 个培养方向
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <select
                    value={trackFilter}
                    onChange={(e) => setTrackFilter(e.target.value)}
                    className="px-3 py-2 bg-ivory border border-line rounded-lg text-[13px] text-ink"
                  >
                    <option value="">全部方向</option>
                    {tracks.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={busy}
                    onClick={batchRefreshWide}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ivory hover:bg-oat border border-line text-[13px] font-medium text-ink transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5 stroke-[1.6]" />
                    刷新全班画像
                  </button>
                  <button
                    disabled={busy}
                    onClick={batchSnapshot}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-clay hover:bg-clay-hover text-ivory text-[13px] font-medium transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5 stroke-[1.6]" />
                    保存全班快照
                  </button>
                </div>
              </header>

              <section className="bg-ivory border border-line rounded-xl p-6">
                <h2 className="font-serif text-[17px] font-semibold text-ink mb-4">各培养方向能力分布</h2>
                <EChartBox option={trackBarOption} height={260} />
              </section>

              <section className="bg-ivory border border-line rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] text-left">
                    <thead className="bg-linen text-ink-secondary border-b border-line">
                      <tr>
                        <th className="py-3 px-6 font-medium">学生</th>
                        <th className="py-3 px-4 font-medium">培养方向</th>
                        <th className="py-3 px-4 font-medium">GPA</th>
                        <th className="py-3 px-4 font-medium">认证标签</th>
                        <th className="py-3 px-4 font-medium">竞赛 / 科研</th>
                        <th className="py-3 px-4 font-medium">四维分</th>
                        <th className="py-3 px-6 font-medium text-right">综合指数</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {visibleStudents.map((s) => (
                        <tr key={s.student_id} className="hover:bg-parchment/70 transition-colors">
                          <td className="py-3.5 px-6">
                            <div className="font-medium text-ink">{s.full_name}</div>
                            <div className="text-[11.5px] text-ink-muted tabular-nums">{s.student_no}</div>
                          </td>
                          <td className="py-3.5 px-4 text-ink-secondary">{s.major_track}</td>
                          <td className="py-3.5 px-4 tabular-nums font-medium">{s.gpa?.toFixed(2)}</td>
                          <td className="py-3.5 px-4 tabular-nums">
                            {s.approved_tag_count}
                            {(s.pending_tag_count ?? 0) > 0 && (
                              <span className="text-ochre ml-1">(+{s.pending_tag_count} 待审)</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums text-ink-secondary">
                            {s.competition_count} / {s.research_project_count}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums text-ink-muted">
                            {s.academic_radar_score} · {s.skill_radar_score} · {s.competition_radar_score} · {s.research_radar_score}
                          </td>
                          <td className="py-3.5 px-6 text-right font-serif text-[17px] font-semibold tabular-nums text-clay">
                            {s.overall_index_score}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: Tag Review Queue */}
          {tab === 'tags' && (
            <div className="space-y-8">
              <header className="pb-6 border-b border-line">
                <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                  标签审核中心
                </h1>
                <p className="text-[13.5px] text-ink-secondary mt-1">
                  审核学生申报的能力与科研标签，通过后自动更新画像与推荐匹配结果
                </p>
              </header>

              <section className="bg-ivory border border-line rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-line flex items-center justify-between">
                  <h2 className="font-serif text-[17px] font-semibold text-ink">待处理申请</h2>
                  <span className="text-[12px] text-ink-muted tabular-nums">{pendingTags.length} 项</span>
                </div>
                {pendingTags.length === 0 ? (
                  <div className="py-12 text-center text-[13.5px] text-ink-muted">全部申请已处理完成</div>
                ) : (
                  <div className="divide-y divide-line">
                    {pendingTags.map((t) => (
                      <div key={t.student_tag_id} className="p-6 flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-medium text-[15px] text-ink">{t.student_name}</span>
                            <span className="text-[12px] text-ink-muted tabular-nums">{t.student_no}</span>
                            <span className="text-[12px] px-2 py-0.5 rounded bg-linen border border-line text-ink-secondary">
                              {t.category_name} · {t.tag_name}
                            </span>
                            <span className="text-[12px] tabular-nums text-clay font-medium">
                              自评 {t.proficiency}/5
                            </span>
                          </div>
                          <p className="text-[13.5px] text-ink-secondary mt-2 leading-relaxed">
                            {t.evidence_text}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            disabled={busy}
                            onClick={() => reviewTag(t.student_tag_id, 'APPROVED')}
                            className="px-3.5 py-1.5 rounded-lg bg-sage hover:bg-sage/90 text-ivory text-[13px] font-medium transition-colors"
                          >
                            通过
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => reviewTag(t.student_tag_id, 'REVISION_REQUIRED')}
                            className="px-3 py-1.5 rounded-lg bg-parchment hover:bg-oat border border-line text-ink-secondary text-[13px] font-medium transition-colors"
                          >
                            补充材料
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => reviewTag(t.student_tag_id, 'REJECTED')}
                            className="px-3 py-1.5 rounded-lg text-ink-muted hover:text-rust hover:bg-rust-soft text-[13px] transition-colors"
                          >
                            驳回
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-ivory border border-line rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-line">
                  <h2 className="font-serif text-[17px] font-semibold text-ink">历史审核记录</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] text-left">
                    <thead className="bg-linen text-ink-secondary border-b border-line">
                      <tr>
                        <th className="py-2.5 px-6 font-medium">学生</th>
                        <th className="py-2.5 px-4 font-medium">标签</th>
                        <th className="py-2.5 px-4 font-medium">审核人</th>
                        <th className="py-2.5 px-4 font-medium">结果</th>
                        <th className="py-2.5 px-4 font-medium">意见</th>
                        <th className="py-2.5 px-6 font-medium text-right">时间</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {reviewHistory.map((h) => (
                        <tr key={h.review_log_id}>
                          <td className="py-3 px-6 font-medium text-ink">{h.student_name}</td>
                          <td className="py-3 px-4 text-ink-secondary">{h.tag_name}</td>
                          <td className="py-3 px-4 text-ink-secondary">{h.reviewer_name}</td>
                          <td className="py-3 px-4">
                            <StatusDot
                              tone={h.decision === 'APPROVED' ? 'sage' : h.decision === 'REJECTED' ? 'rust' : 'ochre'}
                              label={h.decision === 'APPROVED' ? '已通过' : h.decision === 'REJECTED' ? '已驳回' : '需补充'}
                            />
                          </td>
                          <td className="py-3 px-4 text-ink-secondary">{h.review_comment}</td>
                          <td className="py-3 px-6 text-right tabular-nums text-ink-muted">
                            {h.reviewed_at.slice(0, 16)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: Scoring Weight Sliders & Engagement Funnel */}
          {tab === 'scoring' && (
            <div className="space-y-8">
              <header className="pb-6 border-b border-line">
                <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                  推荐权重与效果分析
                </h1>
                <p className="text-[13.5px] text-ink-secondary mt-1">
                  调整导师、科研课题与学科竞赛的四维匹配权重，保存后立即对全班重新排序
                </p>
              </header>

              <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {rules.map((rule) => {
                  const sum = Number(
                    (rule.w_tag_match + rule.w_academic_fit + rule.w_research_comp + rule.w_feedback_pref).toFixed(3)
                  );
                  const valid = Math.abs(sum - 1.0) < 0.005;
                  return (
                    <div key={rule.rule_id} className="bg-ivory border border-line rounded-xl p-6 flex flex-col justify-between gap-5">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="font-serif text-[18px] font-semibold text-ink">
                            {TARGET_LABEL[rule.target_type]}推荐
                          </h2>
                          <span
                            className={`text-[12px] tabular-nums font-medium ${
                              valid ? 'text-sage' : 'text-rust'
                            }`}
                          >
                            合计 {Math.round(sum * 100)}%
                          </span>
                        </div>

                        <div className="space-y-3.5 text-[13px]">
                          {(
                            [
                              ['w_tag_match', '标签契合度'],
                              ['w_academic_fit', '学业门槛适配'],
                              ['w_research_comp', '科研与竞赛能力'],
                              ['w_feedback_pref', '历史行为偏好'],
                            ] as Array<[keyof ScoringRule, string]>
                          ).map(([k, label]) => {
                            const val = Number(rule[k]);
                            return (
                              <div key={k}>
                                <div className="flex justify-between mb-1.5">
                                  <span className="text-ink-secondary">{label}</span>
                                  <span className="tabular-nums font-medium text-ink">
                                    {Math.round(val * 100)}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min="0"
                                  max="1"
                                  step="0.05"
                                  value={val}
                                  onChange={(e) => updateLocalRule(rule.rule_id, k, Number(e.target.value))}
                                  className="w-full editorial-range"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        disabled={busy || !valid}
                        onClick={() => saveRule(rule)}
                        className="w-full py-2.5 rounded-lg bg-ink hover:bg-ink/90 text-parchment text-[13px] font-medium transition-colors disabled:opacity-40"
                      >
                        {valid ? '保存并更新推荐' : '请将权重合计调整为 100%'}
                      </button>
                    </div>
                  );
                })}
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-ivory border border-line rounded-xl p-6">
                  <h2 className="font-serif text-[17px] font-semibold text-ink mb-4">推荐互动漏斗</h2>
                  <EChartBox option={funnelBarOption} height={260} />
                </div>

                <div className="lg:col-span-7 bg-ivory border border-line rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-line">
                    <h2 className="font-serif text-[17px] font-semibold text-ink">热门对象转化明细</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[13px] text-left">
                      <thead className="bg-linen text-ink-secondary border-b border-line">
                        <tr>
                          <th className="py-2.5 px-5 font-medium">类别</th>
                          <th className="py-2.5 px-3 font-medium">推荐对象</th>
                          <th className="py-2.5 px-3 font-medium">曝光 / 点击</th>
                          <th className="py-2.5 px-3 font-medium">收藏 / 申请</th>
                          <th className="py-2.5 px-5 font-medium text-right">点击率</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {(funnel?.funnel || []).slice(0, 8).map((f: any, idx: number) => (
                          <tr key={idx}>
                            <td className="py-2.5 px-5 text-ink-secondary">
                              {TARGET_LABEL[f.target_type] || f.target_type}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-ink max-w-[200px] truncate">
                              {f.target_name}
                            </td>
                            <td className="py-2.5 px-3 tabular-nums text-ink-secondary">
                              {f.impression_cnt} / {f.click_cnt}
                            </td>
                            <td className="py-2.5 px-3 tabular-nums text-sage font-medium">
                              {f.bookmark_cnt} / {f.apply_cnt}
                            </td>
                            <td className="py-2.5 px-5 text-right tabular-nums text-ink">
                              {f.ctr_pct != null ? `${f.ctr_pct}%` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 4: Database Observatory (Minimalist Technical Reference Style) */}
          {tab === 'observatory' && observatory && (
            <div className="space-y-8">
              <header className="pb-6 border-b border-line">
                <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                  数据库观测台
                </h1>
                <p className="text-[13.5px] text-ink-secondary mt-1">
                  实时读取 MySQL 8.0 元数据、物化宽表一致性状态与核心索引执行计划
                </p>
              </header>

              <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {[
                  { label: '核心实体表', val: observatory.counts.tables },
                  { label: '业务视图', val: observatory.counts.views },
                  { label: '二级索引', val: observatory.counts.secondary_indexes },
                  { label: '触发器', val: observatory.counts.triggers },
                  { label: '存储过程', val: observatory.counts.procedures },
                  { label: '存储函数', val: observatory.counts.functions },
                ].map((k) => (
                  <div key={k.label} className="bg-ivory border border-line rounded-xl px-4 py-3.5">
                    <div className="text-[12px] text-ink-muted">{k.label}</div>
                    <div className="font-serif text-[26px] font-semibold tabular-nums text-ink mt-0.5">
                      {k.val}
                    </div>
                  </div>
                ))}
              </section>

              {/* EXPLAIN Verification */}
              <section className="bg-ivory border border-line rounded-xl p-6 space-y-5">
                <h2 className="font-serif text-[17px] font-semibold text-ink">二级索引 EXPLAIN 执行计划</h2>
                <div className="space-y-4">
                  {observatory.explain_plans.map((plan: any) => (
                    <div key={plan.query_name} className="border border-line rounded-lg overflow-hidden">
                      <div className="px-4 py-2 bg-linen border-b border-line text-[12.5px] font-medium text-ink">
                        {plan.query_name}
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[12px] font-mono text-left">
                          <thead className="bg-parchment border-b border-line text-ink-muted">
                            <tr>
                              <th className="py-2 px-4 font-medium">table</th>
                              <th className="py-2 px-4 font-medium">type</th>
                              <th className="py-2 px-4 font-medium">key</th>
                              <th className="py-2 px-4 font-medium">rows</th>
                              <th className="py-2 px-4 font-medium">Extra</th>
                            </tr>
                          </thead>
                          <tbody>
                            {plan.rows.map((r: any, i: number) => (
                              <tr key={i} className="bg-ivory">
                                <td className="py-2.5 px-4 text-ink">{r.table}</td>
                                <td className="py-2.5 px-4 text-sage font-semibold">{r.type}</td>
                                <td className="py-2.5 px-4 text-clay font-semibold">{r.key}</td>
                                <td className="py-2.5 px-4 tabular-nums">{r.rows}</td>
                                <td className="py-2.5 px-4 text-ink-secondary">{r.Extra || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Triggers / Routines & Wide vs Realtime */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-ivory border border-line rounded-xl p-6">
                  <h2 className="font-serif text-[17px] font-semibold text-ink mb-4">触发器与存储例程</h2>
                  <div className="divide-y divide-line text-[12px] font-mono">
                    {observatory.triggers.map((t: any) => (
                      <div key={t.trigger_name} className="py-2.5 flex flex-col gap-0.5">
                        <span className="text-ink font-medium">{t.trigger_name}</span>
                        <span className="text-[11px] text-ink-muted">
                          {t.timing} {t.event_type} ON {t.table_name}
                        </span>
                      </div>
                    ))}
                    {observatory.routines.map((r: any) => (
                      <div key={r.routine_name} className="py-2.5 flex items-center justify-between gap-2">
                        <span className="text-clay font-medium">{r.routine_name}</span>
                        <span className="text-[11px] text-ink-muted shrink-0">{r.routine_type}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-ivory border border-line rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-line">
                    <h2 className="font-serif text-[17px] font-semibold text-ink">实时视图与物理宽表核对</h2>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    <table className="w-full text-[12.5px] text-left">
                      <thead className="bg-linen border-b border-line text-ink-secondary sticky top-0">
                        <tr>
                          <th className="py-2 px-5 font-medium">学生</th>
                          <th className="py-2 px-3 font-medium">宽表 GPA</th>
                          <th className="py-2 px-3 font-medium">视图 GPA</th>
                          <th className="py-2 px-3 font-medium">认证标签</th>
                          <th className="py-2 px-5 font-medium text-right">版本</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {observatory.wide_vs_realtime.map((row: any) => (
                          <tr key={row.student_id}>
                            <td className="py-2.5 px-5 font-medium text-ink">{row.full_name}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums">{row.wide_gpa}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-sage">{row.realtime_gpa}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums">
                              {row.wide_approved_tags} / {row.realtime_approved_tags}
                            </td>
                            <td className="py-2.5 px-5 text-right font-mono text-ink-muted">v{row.version_no}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              {/* 23 Tables Inventory */}
              <section className="bg-ivory border border-line rounded-xl p-6">
                <h2 className="font-serif text-[17px] font-semibold text-ink mb-4">23 张实体表清点</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[12.5px]">
                  {observatory.tables.map((t: any) => (
                    <div
                      key={t.table_name}
                      className="px-3.5 py-2.5 rounded-lg bg-parchment border border-line flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-medium text-ink truncate">{t.table_name}</div>
                        <div className="text-[11.5px] text-ink-muted truncate">{t.table_comment}</div>
                      </div>
                      <span className="font-mono tabular-nums text-ink-secondary shrink-0">
                        {t.approx_rows}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}

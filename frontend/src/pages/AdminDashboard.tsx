import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Camera,
  CheckSquare,
  Database,
  RefreshCw,
  Sliders,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api';
import { EChartBox } from '../components/EChartBox';
import type { ScoringRule, WideProfile } from '../types';

type AdminTab = 'cohort' | 'tags' | 'scoring' | 'observatory';

export function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>('cohort');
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
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 5500);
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
  }

  useEffect(() => {
    loadAll().catch((e) => showToast(`加载失败: ${e.message}`));
  }, []);

  const tracks = useMemo(() => Array.from(new Set(students.map((s) => s.major_track))), [students]);
  const visibleStudents = useMemo(
    () => (trackFilter ? students.filter((s) => s.major_track === trackFilter) : students),
    [students, trackFilter]
  );

  // Track comparison bar chart
  const trackBarOption = useMemo(() => {
    const groups = new Map<string, { gpaSum: number; idxSum: number; resSum: number; cnt: number }>();
    students.forEach((s) => {
      const cur = groups.get(s.major_track) || { gpaSum: 0, idxSum: 0, resSum: 0, cnt: 0 };
      cur.gpaSum += s.gpa || 0;
      cur.idxSum += s.overall_index_score || 0;
      cur.resSum += s.research_radar_score || 0;
      cur.cnt += 1;
      groups.set(s.major_track, cur);
    });
    const names = Array.from(groups.keys());
    return {
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { top: 24, left: 40, right: 20, bottom: 44 },
      xAxis: { type: 'category', data: names, axisLabel: { fontSize: 11 } },
      yAxis: { type: 'value', max: 100 },
      series: [
        {
          name: '平均综合指数',
          type: 'bar',
          data: names.map((n) => Number((groups.get(n)!.idxSum / groups.get(n)!.cnt).toFixed(1))),
          itemStyle: { color: '#1d4ed8', borderRadius: [4, 4, 0, 0] },
        },
        {
          name: '平均科研潜力',
          type: 'bar',
          data: names.map((n) => Number((groups.get(n)!.resSum / groups.get(n)!.cnt).toFixed(1))),
          itemStyle: { color: '#10b981', borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [students]);

  // Feedback funnel chart
  const funnelBarOption = useMemo(() => {
    const sum = funnel?.summary;
    if (!sum) return {};
    return {
      tooltip: { trigger: 'axis' },
      grid: { top: 20, left: 40, right: 20, bottom: 30 },
      xAxis: { type: 'category', data: ['曝光', '点击', '收藏', '申请', '屏蔽'] },
      yAxis: { type: 'value' },
      series: [
        {
          type: 'bar',
          data: [
            { value: sum.impressions || 0, itemStyle: { color: '#64748b' } },
            { value: sum.clicks || 0, itemStyle: { color: '#2563eb' } },
            { value: sum.bookmarks || 0, itemStyle: { color: '#6366f1' } },
            { value: sum.applies || 0, itemStyle: { color: '#10b981' } },
            { value: sum.dismisses || 0, itemStyle: { color: '#ef4444' } },
          ],
          barWidth: '45%',
        },
      ],
    };
  }, [funnel]);

  async function batchRefreshWide() {
    setBusy(true);
    try {
      const res = await apiRequest('/api/profiles/refresh', { method: 'POST', body: JSON.stringify({}) });
      await loadAll();
      showToast(`全班画像宽表批量刷新完成 (${res.elapsed_ms}ms)，共刷新 ${res.result?.refreshed_count} 名学生`);
    } finally {
      setBusy(false);
    }
  }

  async function batchSnapshot() {
    setBusy(true);
    try {
      const label = `2025秋全班调度快照_${new Date().toISOString().slice(11, 16).replace(':', '')}`;
      const res = await apiRequest('/api/profiles/snapshots', {
        method: 'POST',
        body: JSON.stringify({ term_id: 3, snapshot_label: label }),
      });
      await loadAll();
      showToast(`已调用 sp_create_profile_snapshot (${res.elapsed_ms}ms) 为全班固化快照「${label}」`);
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
              ? '学业中心核验佐证无误，认证通过并同步宽表。'
              : '佐证材料不足，请补充后再提交。',
          auto_refresh_wide: true,
        }),
      });
      await loadAll();
      showToast(`标签审核完成 (${decision})：触发器同步状态 + 宽表刷新 + 推荐重算全部联动完成！`);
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
      const res = await apiRequest(`/api/recommendations/rules/${rule.rule_id}`, {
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
      showToast(
        `规则 ${rule.rule_code} 权重已保存并自动调用 sp_compute_recommendations 重算全班 ${rule.target_type} 推荐 (${res.recompute_elapsed_ms}ms)！`
      );
    } catch (e: any) {
      showToast(`保存失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="bg-indigo-900 text-white text-xs px-4 py-3 rounded-xl shadow-md flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-indigo-200 ml-4">
            关闭
          </button>
        </div>
      )}

      {/* Navigation */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm">
        {[
          { key: 'cohort', label: '全班画像宽表与快照调度', icon: Users },
          { key: 'tags', label: `标签审核中心 (${pendingTags.length})`, icon: CheckSquare },
          { key: 'scoring', label: '推荐打分调权与反馈漏斗', icon: Sliders },
          { key: 'observatory', label: '数据库观测台 (答辩验真)', icon: Database },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key as AdminTab)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              tab === key ? 'bg-indigo-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Cohort Wide Table */}
      {tab === 'cohort' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">培养方向筛选：</span>
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg"
              >
                <option value="">全部方向 ({students.length} 人)</option>
                {tracks.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                disabled={busy}
                onClick={batchRefreshWide}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-ieee-700 hover:bg-ieee-800 text-white text-xs font-semibold rounded-lg"
              >
                <RefreshCw className="w-3.5 h-3.5" /> 全班刷新画像宽表
              </button>
              <button
                disabled={busy}
                onClick={batchSnapshot}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
              >
                <Camera className="w-3.5 h-3.5" /> 全班固化新快照
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-2">各培养方向综合能力画像对比</h3>
            <EChartBox option={trackBarOption} height={260} />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
            <h3 className="text-sm font-bold text-slate-800 mb-3">IEEE 荣誉班学生画像物理宽表 (`student_profile_wide`)</h3>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3">学号</th>
                  <th className="py-2.5 px-3">姓名</th>
                  <th className="py-2.5 px-3">培养方向</th>
                  <th className="py-2.5 px-3">GPA</th>
                  <th className="py-2.5 px-3">认证/待审标签</th>
                  <th className="py-2.5 px-3">竞赛 / 科研</th>
                  <th className="py-2.5 px-3">四维分 (学/技/竞/研)</th>
                  <th className="py-2.5 px-3">综合指数</th>
                  <th className="py-2.5 px-3">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStudents.map((s) => (
                  <tr key={s.student_id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono">{s.student_no}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{s.full_name}</td>
                    <td className="py-2.5 px-3">{s.major_track}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold">{s.gpa?.toFixed(2)}</td>
                    <td className="py-2.5 px-3">
                      {s.approved_tag_count} / <span className="text-amber-600">{s.pending_tag_count}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      {s.competition_count} / {s.research_project_count}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {s.academic_radar_score} / {s.skill_radar_score} / {s.competition_radar_score} / {s.research_radar_score}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-ieee-700">{s.overall_index_score}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          s.is_dirty ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {s.is_dirty ? '待刷新' : `已同步 v${s.version_no}`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Tag Review */}
      {tab === 'tags' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">待审核学生标签申请队列</h3>
            {pendingTags.length === 0 ? (
              <div className="text-xs text-slate-400 py-8 text-center">所有学生标签已审核完毕。</div>
            ) : (
              <div className="space-y-3">
                {pendingTags.map((t) => (
                  <div key={t.student_tag_id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-bold text-slate-900 text-sm">
                        {t.student_name} ({t.student_no}) · [{t.category_name}] {t.tag_name} · 自评 Lv.{t.proficiency}
                      </div>
                      <p className="text-slate-600 mt-1">佐证：{t.evidence_text}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        disabled={busy}
                        onClick={() => reviewTag(t.student_tag_id, 'APPROVED')}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                      >
                        通过审核
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => reviewTag(t.student_tag_id, 'REVISION_REQUIRED')}
                        className="px-3.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold rounded-lg"
                      >
                        退回补充
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => reviewTag(t.student_tag_id, 'REJECTED')}
                        className="px-3.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-lg"
                      >
                        驳回
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">最近审核审计流水 (`tag_review_log`)</h3>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-y text-slate-600">
                <tr>
                  <th className="py-2 px-3">学生</th>
                  <th className="py-2 px-3">标签</th>
                  <th className="py-2 px-3">审核人</th>
                  <th className="py-2 px-3">结论</th>
                  <th className="py-2 px-3">审核意见</th>
                  <th className="py-2 px-3">时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reviewHistory.map((h) => (
                  <tr key={h.review_log_id}>
                    <td className="py-2 px-3 font-semibold">{h.student_name}</td>
                    <td className="py-2 px-3">{h.tag_name}</td>
                    <td className="py-2 px-3">{h.reviewer_name}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-emerald-700">{h.decision}</td>
                    <td className="py-2 px-3 text-slate-600">{h.review_comment}</td>
                    <td className="py-2 px-3 text-slate-400">{h.reviewed_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Scoring Rules & Funnel */}
      {tab === 'scoring' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {rules.map((rule) => {
              const sum = Number(
                (rule.w_tag_match + rule.w_academic_fit + rule.w_research_comp + rule.w_feedback_pref).toFixed(3)
              );
              const valid = Math.abs(sum - 1.0) < 0.005;
              return (
                <div key={rule.rule_id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">{rule.target_type}</span>
                    <span className="font-mono text-slate-400">{rule.rule_code}</span>
                  </div>
                  <div className="font-bold text-sm text-slate-900">{rule.rule_name}</div>
                  {[
                    ['w_tag_match', '标签匹配权重'],
                    ['w_academic_fit', '学业达标权重'],
                    ['w_research_comp', '科研/竞赛能力权重'],
                    ['w_feedback_pref', '反馈行为偏好权重'],
                  ].map(([k, label]) => (
                    <div key={k} className="flex items-center justify-between gap-2">
                      <span className="text-slate-600">{label}</span>
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="1"
                        value={(rule as any)[k]}
                        onChange={(e) => updateLocalRule(rule.rule_id, k as keyof ScoringRule, Number(e.target.value))}
                        className="w-20 px-2 py-1 border rounded text-right font-mono"
                      />
                    </div>
                  ))}
                  <div className={`flex justify-between pt-2 border-t font-mono ${valid ? 'text-emerald-700' : 'text-red-600'}`}>
                    <span>权重总和 (MySQL CHECK=1.000):</span>
                    <strong>{sum.toFixed(3)}</strong>
                  </div>
                  <button
                    disabled={busy || !valid}
                    onClick={() => saveRule(rule)}
                    className="w-full py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-semibold rounded-lg disabled:opacity-50"
                  >
                    保存权重并重算全班推荐
                  </button>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-2">推荐互动转化漏斗 (`v_rec_funnel_analytics`)</h3>
              <EChartBox option={funnelBarOption} height={260} />
            </div>
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
              <h3 className="text-sm font-bold text-slate-800 mb-3">各推荐目标点击率 (CTR) 与转化明细</h3>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-y text-slate-600">
                  <tr>
                    <th className="py-2 px-2">类型</th>
                    <th className="py-2 px-2">目标名称</th>
                    <th className="py-2 px-2">曝光/点击</th>
                    <th className="py-2 px-2">收藏/申请</th>
                    <th className="py-2 px-2">CTR%</th>
                    <th className="py-2 px-2">均分</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(funnel?.funnel || []).slice(0, 10).map((f: any, idx: number) => (
                    <tr key={idx}>
                      <td className="py-2 px-2 font-mono">{f.target_type}</td>
                      <td className="py-2 px-2 font-medium max-w-[200px] truncate">{f.target_name}</td>
                      <td className="py-2 px-2 font-mono">{f.impression_cnt} / {f.click_cnt}</td>
                      <td className="py-2 px-2 font-mono text-emerald-700">{f.bookmark_cnt} / {f.apply_cnt}</td>
                      <td className="py-2 px-2 font-mono">{f.ctr_pct ?? '-'}</td>
                      <td className="py-2 px-2 font-mono text-amber-600">{f.avg_rating ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Database Observatory (Defense Showcase!) */}
      {tab === 'observatory' && observatory && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {[
              { label: '核心实体表', val: observatory.counts.tables, sub: '要求 ≥ 20 (参考 23)' },
              { label: '业务视图 Views', val: observatory.counts.views, sub: '要求 ≥ 1' },
              { label: '非主外键索引', val: observatory.counts.secondary_indexes, sub: 'EXPLAIN 命中验证' },
              { label: '联动触发器', val: observatory.counts.triggers, sub: '要求 ≥ 1' },
              { label: '事务存储过程', val: observatory.counts.procedures, sub: '宽表/快照/推荐' },
              { label: '存储函数', val: observatory.counts.functions, sub: '标签打分/隐私鉴权' },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="text-xs text-slate-500">{k.label}</div>
                <div className="text-2xl font-extrabold text-indigo-700 mt-1">{k.val}</div>
                <div className="text-[11px] text-emerald-600 mt-1">{k.sub}</div>
              </div>
            ))}
          </div>

          {/* EXPLAIN Verification */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-700" /> 实时 MySQL `EXPLAIN` 索引命中验证
            </h3>
            {observatory.explain_plans.map((plan: any) => (
              <div key={plan.query_name} className="border border-slate-200 rounded-lg p-3">
                <div className="text-xs font-semibold text-slate-800 mb-2">{plan.query_name}</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] font-mono text-left">
                    <thead className="bg-slate-50 border-y">
                      <tr>
                        <th className="py-1.5 px-2">table</th>
                        <th className="py-1.5 px-2">type</th>
                        <th className="py-1.5 px-2">key (命中索引)</th>
                        <th className="py-1.5 px-2">rows</th>
                        <th className="py-1.5 px-2">Extra</th>
                      </tr>
                    </thead>
                    <tbody>
                      {plan.rows.map((r: any, i: number) => (
                        <tr key={i}>
                          <td className="py-1.5 px-2">{r.table}</td>
                          <td className="py-1.5 px-2 text-emerald-700 font-bold">{r.type}</td>
                          <td className="py-1.5 px-2 text-indigo-700 font-bold">{r.key}</td>
                          <td className="py-1.5 px-2">{r.rows}</td>
                          <td className="py-1.5 px-2 text-slate-600">{r.Extra || '无 filesort'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>

          {/* Triggers & Routines & Views */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-3">触发器 & 存储过程/函数实时元数据</h3>
              <div className="space-y-2 text-xs">
                {observatory.triggers.map((t: any) => (
                  <div key={t.trigger_name} className="p-2.5 rounded bg-amber-50 border border-amber-200 flex justify-between">
                    <span className="font-mono font-semibold text-amber-900">{t.trigger_name}</span>
                    <span className="font-mono text-amber-700">{t.timing} {t.event_type} ON {t.table_name}</span>
                  </div>
                ))}
                {observatory.routines.map((r: any) => (
                  <div key={r.routine_name} className="p-2.5 rounded bg-indigo-50 border border-indigo-200 flex justify-between">
                    <span className="font-mono font-semibold text-indigo-900">{r.routine_name}</span>
                    <span className="font-mono text-indigo-700">{r.routine_type}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-3">实时视图 vs 物理画像宽表核对</h3>
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-y text-slate-600">
                    <tr>
                      <th className="py-1.5 px-2">学生</th>
                      <th className="py-1.5 px-2">宽表 GPA</th>
                      <th className="py-1.5 px-2">视图 GPA</th>
                      <th className="py-1.5 px-2">宽表/视图标签</th>
                      <th className="py-1.5 px-2">版本</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {observatory.wide_vs_realtime.map((row: any) => (
                      <tr key={row.student_id}>
                        <td className="py-1.5 px-2 font-medium">{row.full_name}</td>
                        <td className="py-1.5 px-2 font-mono">{row.wide_gpa}</td>
                        <td className="py-1.5 px-2 font-mono text-emerald-700">{row.realtime_gpa}</td>
                        <td className="py-1.5 px-2 font-mono">
                          {row.wide_approved_tags} / {row.realtime_approved_tags}
                        </td>
                        <td className="py-1.5 px-2 font-mono">v{row.version_no}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Full 23 Tables Inventory */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">23 张核心实体表清点 (`information_schema.TABLES`)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {observatory.tables.map((t: any) => (
                <div key={t.table_name} className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-semibold text-slate-900">{t.table_name}</div>
                    <div className="text-[11px] text-slate-500">{t.table_comment}</div>
                  </div>
                  <span className="font-mono text-indigo-700 font-bold">{t.approx_rows}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Star,
  Tag,
  ThumbsDown,
} from 'lucide-react';
import { apiRequest } from '../api';
import { EChartBox } from '../components/EChartBox';
import type {
  AuthUser,
  PrivacyPolicy,
  ProfileSnapshot,
  RecommendationItem,
  TagCatalogItem,
  WideProfile,
} from '../types';

interface Props {
  user: AuthUser;
}

type TabKey = 'profile' | 'recommendations' | 'tags' | 'privacy';

const CAT_BADGE: Record<string, string> = {
  COURSE: 'bg-sky-50 text-sky-700 border-sky-200',
  SKILL: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  COMPETITION: 'bg-amber-50 text-amber-700 border-amber-200',
  RESEARCH: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const STATUS_BADGE: Record<string, { text: string; cls: string }> = {
  APPROVED: { text: '已认证', cls: 'bg-emerald-100 text-emerald-800' },
  PENDING: { text: '待审核', cls: 'bg-amber-100 text-amber-800' },
  REVISION_REQUIRED: { text: '需补充材料', cls: 'bg-orange-100 text-orange-800' },
  REJECTED: { text: '已驳回', cls: 'bg-red-100 text-red-700' },
};

const AUDIENCE_LABEL: Record<string, string> = {
  ALL_MENTORS: '全部导师',
  MATCHED_MENTORS: '已匹配/意向导师',
  SPECIFIC_MENTOR: '指定导师',
  PEERS: '同班同学',
};

export function StudentDashboard({ user }: Props) {
  const [tab, setTab] = useState<TabKey>('profile');
  const [profileData, setProfileData] = useState<any>(null);
  const [snapshots, setSnapshots] = useState<ProfileSnapshot[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [recs, setRecs] = useState<RecommendationItem[]>([]);
  const [recFilter, setRecFilter] = useState<'MENTOR' | 'PROJECT' | 'COMPETITION'>('PROJECT');
  const [catalog, setCatalog] = useState<TagCatalogItem[]>([]);
  const [policies, setPolicies] = useState<PrivacyPolicy[]>([]);
  const [accessLogs, setAccessLogs] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Forms
  const [snapshotLabel, setSnapshotLabel] = useState('2025秋自定义成长快照');
  const [selectedTagId, setSelectedTagId] = useState<number>(28);
  const [proficiency, setProficiency] = useState<number>(4);
  const [evidenceText, setEvidenceText] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');

  const [newPolicyAudience, setNewPolicyAudience] = useState<PrivacyPolicy['audience_type']>('SPECIFIC_MENTOR');
  const [newPolicyMentorId, setNewPolicyMentorId] = useState<number>(2);
  const [newPolicyFlags, setNewPolicyFlags] = useState({
    allow_gpa_grades: true,
    allow_skill_tags: true,
    allow_competition: true,
    allow_research: true,
    allow_contact: false,
  });

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 5000);
  }

  async function loadAll() {
    const [prof, snapRes, termRes, recRes, catRes, polRes, logRes, mentorRes] = await Promise.all([
      apiRequest('/api/profiles/me'),
      apiRequest(`/api/profiles/snapshots/${user.student_id}`),
      apiRequest('/api/profiles/terms'),
      apiRequest('/api/recommendations/my'),
      apiRequest('/api/tags/catalog'),
      apiRequest('/api/privacy/policies'),
      apiRequest('/api/privacy/access-logs'),
      apiRequest('/api/privacy/mentors'),
    ]);
    setProfileData(prof);
    setSnapshots(snapRes.snapshots || []);
    setTerms(termRes.terms || []);
    setRecs(recRes.recommendations || []);
    setCatalog(catRes.tags || []);
    setPolicies(polRes.policies || []);
    setAccessLogs(logRes.access_logs || []);
    setMentors(mentorRes.mentors || []);
  }

  useEffect(() => {
    loadAll().catch((e) => showToast(`加载失败: ${e.message}`));
  }, []);

  const wide: WideProfile | null = profileData?.wide_profile || null;
  const realtime = profileData?.realtime_view || null;

  // Radar ECharts option comparing historical snapshots + live wide table
  const radarOption = useMemo(() => {
    if (!wide) return {};
    const seriesData: any[] = [];
    const recentSnaps = snapshots.slice(-2);
    recentSnaps.forEach((s, idx) => {
      seriesData.push({
        value: [
          s.academic_radar_score,
          s.skill_radar_score,
          s.competition_radar_score,
          s.research_radar_score,
        ],
        name: s.snapshot_label,
        lineStyle: { type: idx === 0 ? 'dashed' : 'solid', width: 2 },
        areaStyle: { opacity: 0.08 },
      });
    });
    seriesData.push({
      value: [
        wide.academic_radar_score ?? 0,
        wide.skill_radar_score ?? 0,
        wide.competition_radar_score ?? 0,
        wide.research_radar_score ?? 0,
      ],
      name: `当前宽表 (v${wide.version_no})`,
      lineStyle: { width: 3, color: '#1d4ed8' },
      itemStyle: { color: '#1d4ed8' },
      areaStyle: { opacity: 0.2, color: '#3b82f6' },
    });

    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      radar: {
        radius: '62%',
        indicator: [
          { name: '学业能力', max: 100 },
          { name: '工程技能', max: 100 },
          { name: '竞赛竞争力', max: 100 },
          { name: '科研潜力', max: 100 },
        ],
      },
      series: [{ type: 'radar', data: seriesData }],
    };
  }, [wide, snapshots]);

  // Longitudinal growth line chart across snapshots
  const growthOption = useMemo(() => {
    const labels = snapshots.map((s) => s.snapshot_label);
    return {
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { top: 24, left: 42, right: 20, bottom: 42 },
      xAxis: { type: 'category', data: labels, axisLabel: { fontSize: 11 } },
      yAxis: { type: 'value', min: 0, max: 100 },
      series: [
        {
          name: '综合画像指数',
          type: 'line',
          smooth: true,
          data: snapshots.map((s) => s.overall_index_score),
          lineStyle: { width: 3, color: '#1d4ed8' },
          itemStyle: { color: '#1d4ed8' },
        },
        {
          name: '科研潜力分',
          type: 'line',
          smooth: true,
          data: snapshots.map((s) => s.research_radar_score),
          lineStyle: { width: 2, color: '#10b981' },
          itemStyle: { color: '#10b981' },
        },
        {
          name: '工程技能分',
          type: 'line',
          smooth: true,
          data: snapshots.map((s) => s.skill_radar_score),
          lineStyle: { width: 2, color: '#6366f1' },
          itemStyle: { color: '#6366f1' },
        },
      ],
    };
  }, [snapshots]);

  async function handleRefreshWide() {
    setBusy(true);
    try {
      const res = await apiRequest('/api/profiles/refresh', {
        method: 'POST',
        body: JSON.stringify({ student_id: user.student_id }),
      });
      await loadAll();
      showToast(`已执行存储过程 sp_refresh_student_profile_wide (${res.elapsed_ms}ms)，宽表版本升级至 v${res.result?.version_no}`);
    } catch (e: any) {
      showToast(`刷新失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSnapshot() {
    if (!snapshotLabel.trim()) return;
    setBusy(true);
    try {
      const currentTerm = terms.find((t) => t.is_current === 1) || terms[terms.length - 1];
      const res = await apiRequest('/api/profiles/snapshots', {
        method: 'POST',
        body: JSON.stringify({
          term_id: currentTerm?.term_id || 3,
          snapshot_label: snapshotLabel.trim(),
        }),
      });
      await loadAll();
      showToast(`已调用 sp_create_profile_snapshot (${res.elapsed_ms}ms) 固化快照「${snapshotLabel.trim()}」`);
    } catch (e: any) {
      showToast(`创建快照失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleFeedback(
    rec: RecommendationItem,
    action_type: 'CLICK' | 'BOOKMARK' | 'APPLY' | 'DISMISS' | 'RATE',
    rating_value?: number
  ) {
    setBusy(true);
    try {
      await apiRequest('/api/recommendations/feedback', {
        method: 'POST',
        body: JSON.stringify({
          rec_id: rec.rec_id,
          target_type: rec.target_type,
          target_id: rec.target_id,
          action_type,
          rating_value: rating_value ?? null,
          dwell_seconds: action_type === 'CLICK' ? 65 : 120,
          feedback_note: `学生端执行 ${action_type} 交互`,
        }),
      });
      const recRes = await apiRequest('/api/recommendations/my');
      setRecs(recRes.recommendations || []);
      showToast(`已写入 rec_feedback_log 并触发 trg_rec_feedback_after_insert (${action_type})`);
    } catch (e: any) {
      showToast(`反馈提交失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeclareTag(e: React.FormEvent) {
    e.preventDefault();
    if (!evidenceText.trim()) return;
    setBusy(true);
    try {
      await apiRequest('/api/tags/student', {
        method: 'POST',
        body: JSON.stringify({
          tag_id: selectedTagId,
          proficiency,
          evidence_text: evidenceText.trim(),
          evidence_url: evidenceUrl.trim() || null,
        }),
      });
      setEvidenceText('');
      setEvidenceUrl('');
      await loadAll();
      showToast('已提交自报标签申请，进入待审核队列（学业中心管理员或导师审核后自动刷新宽表与推荐）');
    } catch (e: any) {
      showToast(`提交失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function togglePolicyFlag(pol: PrivacyPolicy, field: keyof PrivacyPolicy) {
    setBusy(true);
    try {
      const updated = {
        audience_type: pol.audience_type,
        specific_mentor_id: pol.specific_mentor_id,
        allow_gpa_grades: Boolean(field === 'allow_gpa_grades' ? !pol.allow_gpa_grades : pol.allow_gpa_grades),
        allow_skill_tags: Boolean(field === 'allow_skill_tags' ? !pol.allow_skill_tags : pol.allow_skill_tags),
        allow_competition: Boolean(field === 'allow_competition' ? !pol.allow_competition : pol.allow_competition),
        allow_research: Boolean(field === 'allow_research' ? !pol.allow_research : pol.allow_research),
        allow_contact: Boolean(field === 'allow_contact' ? !pol.allow_contact : pol.allow_contact),
        valid_from: pol.valid_from,
        valid_until: pol.valid_until,
        is_active: Boolean(pol.is_active),
      };
      await apiRequest(`/api/privacy/policies/${pol.policy_id}`, {
        method: 'PUT',
        body: JSON.stringify(updated),
      });
      await loadAll();
      showToast('隐私授权策略已实时更新，导师端视角立即按最新策略生效！');
    } catch (e: any) {
      showToast(`更新失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePolicy(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/privacy/policies', {
        method: 'POST',
        body: JSON.stringify({
          audience_type: newPolicyAudience,
          specific_mentor_id: newPolicyAudience === 'SPECIFIC_MENTOR' ? newPolicyMentorId : null,
          ...newPolicyFlags,
          valid_from: '2025-09-01 00:00:00',
          valid_until: '2027-09-01 00:00:00',
          is_active: true,
        }),
      });
      await loadAll();
      showToast('新增隐私授权策略成功！');
    } catch (e: any) {
      showToast(`创建失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  const filteredRecs = recs.filter((r) => r.target_type === recFilter);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="bg-ieee-900 text-white text-xs px-4 py-3 rounded-xl shadow-md flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-blue-200 hover:text-white ml-4">
            关闭
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm">
        {[
          { key: 'profile', label: '360° 画像与多期快照', icon: Sparkles },
          { key: 'recommendations', label: '科研推荐打分 (导师/课题/竞赛)', icon: Star },
          { key: 'tags', label: '四维标签与申报', icon: Tag },
          { key: 'privacy', label: '隐私授权与访问审计', icon: Shield },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key as TabKey)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              tab === key
                ? 'bg-ieee-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Profile & Snapshots */}
      {tab === 'profile' && wide && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">综合画像指数</div>
              <div className="text-2xl font-bold text-ieee-700 mt-1">{wide.overall_index_score}</div>
              <div className="text-[11px] text-slate-400 mt-1">宽表版本 v{wide.version_no}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">加权平均 GPA</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{wide.gpa?.toFixed(2)}</div>
              <div className="text-[11px] text-emerald-600 mt-1">
                实时视图核对: {realtime?.realtime_gpa?.toFixed(2)} ({wide.is_dirty ? '待刷新' : '一致'})
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">已认证 / 待审标签</div>
              <div className="text-2xl font-bold text-indigo-700 mt-1">
                {wide.approved_tag_count} <span className="text-sm text-amber-600">/ {wide.pending_tag_count}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">仅认证标签参与推荐打分</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">学科竞赛获奖</div>
              <div className="text-2xl font-bold text-amber-600 mt-1">{wide.competition_count} 项</div>
              <div className="text-[11px] text-slate-400 mt-1">竞赛竞争力 {wide.competition_radar_score} 分</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">科研课题 / 产出</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                {wide.research_project_count} / {wide.research_output_count}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">科研潜力 {wide.research_radar_score} 分</div>
            </div>
          </div>

          {/* Action Bar: Refresh Wide Table & Create Snapshot */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={handleRefreshWide}
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 bg-ieee-700 hover:bg-ieee-800 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                刷新物理画像宽表 (sp_refresh_student_profile_wide)
              </button>
              <span className="text-xs text-slate-500">最近刷新：{wide.last_refreshed_at}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-52"
                placeholder="输入快照名称"
              />
              <button
                onClick={handleCreateSnapshot}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition"
              >
                <Camera className="w-3.5 h-3.5" />
                固化新画像快照
              </button>
            </div>
          </div>

          {/* ECharts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-1">四维能力画像雷达图（当前宽表 vs 历史快照）</h3>
              <p className="text-xs text-slate-500 mb-3">直接读取 `student_profile_wide` 与 `student_profile_snapshot`</p>
              <EChartBox option={radarOption} height={310} />
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-1">跨学期成长轨迹（画像快照纵览）</h3>
              <p className="text-xs text-slate-500 mb-3">追踪 2024秋 → 2025春 → 2025秋 综合能力演进</p>
              <EChartBox option={growthOption} height={310} />
            </div>
          </div>

          {/* Snapshot Delta Table */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">历次画像快照明细对比</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">学期</th>
                    <th className="py-2.5 px-3">快照标签</th>
                    <th className="py-2.5 px-3">GPA</th>
                    <th className="py-2.5 px-3">认证标签</th>
                    <th className="py-2.5 px-3">竞赛 / 科研</th>
                    <th className="py-2.5 px-3">四维雷达 (学/技/竞/研)</th>
                    <th className="py-2.5 px-3">综合指数</th>
                    <th className="py-2.5 px-3">固化时间</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {snapshots.map((s) => (
                    <tr key={s.snapshot_id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono">{s.term_code}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{s.snapshot_label}</td>
                      <td className="py-2.5 px-3">{s.gpa.toFixed(2)}</td>
                      <td className="py-2.5 px-3">{s.approved_tag_count} 个</td>
                      <td className="py-2.5 px-3">{s.competition_count} / {s.research_project_count}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        {s.academic_radar_score} / {s.skill_radar_score} / {s.competition_radar_score} / {s.research_radar_score}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-ieee-700">{s.overall_index_score}</td>
                      <td className="py-2.5 px-3 text-slate-400">{s.snapshot_time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Courses / Research / Competitions Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-3">核心荣誉课程成绩</h3>
              <div className="space-y-2">
                {(profileData?.grades || []).map((g: any) => (
                  <div key={g.grade_id} className="flex items-center justify-between text-xs py-2 border-b border-slate-100 last:border-0">
                    <div>
                      <span className="font-semibold text-slate-800">{g.course_name}</span>
                      <span className="text-slate-400 ml-2">{g.term_code} · {g.credits} 学分</span>
                    </div>
                    <div className="font-mono">
                      <span className="font-bold text-slate-900">{g.numeric_score}</span>
                      <span className="text-ieee-700 ml-2">GP {g.grade_point}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-800 mb-3">科研经历与学科竞赛成果</h3>
              <div className="space-y-3">
                {(profileData?.research || []).map((r: any) => (
                  <div key={r.res_rec_id} className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 text-xs">
                    <div className="font-semibold text-emerald-900">{r.project_title}</div>
                    <div className="text-emerald-700 mt-1">
                      导师: {r.mentor_name} · 角色: {r.contribution_role} · 折算分 {r.research_score}
                    </div>
                    {r.output_title && <div className="text-slate-600 mt-1">代表产出: {r.output_title}</div>}
                  </div>
                ))}
                {(profileData?.competitions || []).map((c: any) => (
                  <div key={c.comp_rec_id} className="p-3 rounded-lg bg-amber-50/60 border border-amber-200 text-xs">
                    <div className="font-semibold text-amber-900">{c.comp_name}</div>
                    <div className="text-amber-700 mt-1">
                      级别: {c.comp_level} · 奖项: {c.award_tier} · 角色: {c.role_in_team} · 折算分 {c.award_score}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Explainable Recommendations */}
      {tab === 'recommendations' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {[
                { key: 'PROJECT', label: '推荐科研课题' },
                { key: 'MENTOR', label: '推荐科研导师' },
                { key: 'COMPETITION', label: '推荐学科竞赛' },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => setRecFilter(item.key as any)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                    recFilter === item.key
                      ? 'bg-ieee-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await apiRequest('/api/recommendations/recompute', {
                    method: 'POST',
                    body: JSON.stringify({ target_type: recFilter }),
                  });
                  await loadAll();
                  showToast(`已调用 sp_compute_recommendations(${recFilter}) 完成重算 (${res.elapsed_ms}ms)`);
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              重新计算推荐打分
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {filteredRecs.map((rec) => (
              <div
                key={rec.rec_id}
                className={`bg-white rounded-xl border p-5 transition ${
                  rec.is_dismissed ? 'border-slate-200 opacity-60 bg-slate-50' : 'border-slate-200 shadow-sm'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-ieee-700 text-white text-xs font-bold">
                        Top #{rec.rank_no}
                      </span>
                      <h4 className="text-base font-bold text-slate-900">{rec.target_name}</h4>
                      {rec.latest_action !== 'NONE' && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border">
                          最近交互: {rec.latest_action} (点击 {rec.click_count})
                        </span>
                      )}
                      {rec.is_dismissed === 1 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-100 text-red-700">已屏蔽</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{rec.target_subtitle}</p>
                    <p className="text-xs text-slate-700 bg-blue-50/70 border border-blue-100 rounded-lg px-3 py-2 mt-2">
                      <span className="font-semibold text-ieee-800">可解释推荐理由：</span>
                      {rec.explanation_text}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">推荐综合总分</div>
                    <div className="text-3xl font-extrabold text-ieee-700">{rec.total_score}</div>
                    <div className="text-[11px] text-slate-400">规则: {rec.rule_code}</div>
                  </div>
                </div>

                {/* 4-Factor Score Bars */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
                  {[
                    { label: '标签匹配分', val: rec.tag_match_score, cls: 'bg-indigo-600' },
                    { label: '学业门槛适配', val: rec.academic_fit_score, cls: 'bg-sky-500' },
                    { label: '科研/竞赛能力', val: rec.research_comp_score, cls: 'bg-emerald-500' },
                    { label: '行为反馈偏好', val: rec.feedback_pref_score, cls: 'bg-amber-500' },
                  ].map((bar) => (
                    <div key={bar.label} className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-slate-600">{bar.label}</span>
                        <span className="font-bold text-slate-800">{bar.val}</span>
                      </div>
                      <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div className={`h-full ${bar.cls}`} style={{ width: `${Math.min(100, bar.val)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Matched vs Missing Tags */}
                <div className="flex flex-wrap items-center gap-4 mt-4 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-500 font-medium">命中认证标签:</span>
                    {(rec.matched_tags_json || []).length > 0 ? (
                      rec.matched_tags_json.map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-medium">
                          ✓ {t}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400">暂无</span>
                    )}
                  </div>
                  {(rec.missing_tags_json || []).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-slate-500 font-medium">建议补齐标签:</span>
                      {rec.missing_tags_json.map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          + {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Feedback Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-slate-100">
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback(rec, 'CLICK')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
                  >
                    <Eye className="w-3.5 h-3.5" /> 记录点击详情
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback(rec, 'BOOKMARK')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium"
                  >
                    <Bookmark className="w-3.5 h-3.5" /> 收藏意向
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback(rec, 'APPLY')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                  >
                    <Send className="w-3.5 h-3.5" /> 提交科研申请
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback(rec, 'RATE', 5)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-medium"
                  >
                    <Star className="w-3.5 h-3.5" /> 推荐很准 (5★)
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleFeedback(rec, 'DISMISS')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium ml-auto"
                  >
                    <ThumbsDown className="w-3.5 h-3.5" /> 不感兴趣 (降权屏蔽)
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Tags & Self-Declaration */}
      {tab === 'tags' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">我的四维标签清单（课程 / 技能 / 竞赛 / 科研）</h3>
            <div className="space-y-2.5">
              {(profileData?.tags || []).map((t: any) => {
                const st = STATUS_BADGE[t.review_status] || { text: t.review_status, cls: 'bg-slate-100' };
                return (
                  <div key={t.student_tag_id} className="p-3 rounded-lg border border-slate-200 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] px-2 py-0.5 rounded border font-medium ${CAT_BADGE[t.category_code] || ''}`}>
                          {t.category_name}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">{t.tag_name}</span>
                        <span className="text-xs font-mono text-indigo-700">Lv.{t.proficiency}/5</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">佐证: {t.evidence_text || '系统自动映射'}</p>
                    </div>
                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 ${st.cls}`}>
                      {st.text}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 h-fit">
            <h3 className="text-sm font-bold text-slate-800 mb-1">申报新标签（进入标签审核闭环）</h3>
            <p className="text-xs text-slate-500 mb-4">提交后状态为 PENDING，学业中心或导师审核通过后由触发器同步宽表并提升推荐匹配分。</p>
            <form onSubmit={handleDeclareTag} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">选择四维标签</label>
                <select
                  value={selectedTagId}
                  onChange={(e) => setSelectedTagId(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  {catalog.map((c) => (
                    <option key={c.tag_id} value={c.tag_id}>
                      [{c.category_name}] {c.tag_name} (权重 {c.base_weight})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">自评熟练度 ({proficiency} / 5)</label>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={proficiency}
                  onChange={(e) => setProficiency(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">佐证材料说明（必填）</label>
                <textarea
                  rows={3}
                  required
                  value={evidenceText}
                  onChange={(e) => setEvidenceText(e.target.value)}
                  placeholder="例如：完成开源多智能体 RAG 项目，实现工具调用评测框架..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">GitHub / 论文链接（选填）</label>
                <input
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 bg-ieee-700 hover:bg-ieee-800 text-white font-semibold rounded-lg"
              >
                提交标签审核申请
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: Privacy Policies & Access Audit */}
      {tab === 'privacy' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-1">细粒度隐私授权矩阵（点击开关即时生效）</h3>
            <p className="text-xs text-slate-500 mb-4">
              权限优先级：<span className="font-mono font-semibold">SPECIFIC_MENTOR &gt; MATCHED_MENTORS &gt; ALL_MENTORS</span>，由 MySQL 存储函数 `fn_check_privacy_access` 在数据库层执行。
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">授权范围</th>
                    <th className="py-2.5 px-3">成绩与GPA</th>
                    <th className="py-2.5 px-3">技能与标签</th>
                    <th className="py-2.5 px-3">竞赛经历</th>
                    <th className="py-2.5 px-3">科研经历</th>
                    <th className="py-2.5 px-3">联系方式</th>
                    <th className="py-2.5 px-3">有效期至</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {policies.map((pol) => (
                    <tr key={pol.policy_id}>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {AUDIENCE_LABEL[pol.audience_type]}
                        {pol.specific_mentor_name ? ` (${pol.specific_mentor_name})` : ''}
                      </td>
                      {(
                        [
                          'allow_gpa_grades',
                          'allow_skill_tags',
                          'allow_competition',
                          'allow_research',
                          'allow_contact',
                        ] as Array<keyof PrivacyPolicy>
                      ).map((field) => {
                        const on = Boolean(pol[field]);
                        return (
                          <td key={field} className="py-3 px-3">
                            <button
                              disabled={busy}
                              onClick={() => togglePolicyFlag(pol, field)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold transition ${
                                on
                                  ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                              }`}
                            >
                              {on ? <CheckCircle2 className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              {on ? '允许' : '脱敏'}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-3 px-3 font-mono text-slate-500">{pol.valid_until.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add new scoped policy */}
            <form onSubmit={handleCreatePolicy} className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-end gap-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">新增授权对象范围</label>
                <select
                  value={newPolicyAudience}
                  onChange={(e) => setNewPolicyAudience(e.target.value as any)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg"
                >
                  <option value="SPECIFIC_MENTOR">指定导师</option>
                  <option value="MATCHED_MENTORS">已匹配导师</option>
                  <option value="ALL_MENTORS">全部导师</option>
                  <option value="PEERS">同班同学</option>
                </select>
              </div>
              {newPolicyAudience === 'SPECIFIC_MENTOR' && (
                <div>
                  <label className="block text-slate-600 mb-1">选择导师</label>
                  <select
                    value={newPolicyMentorId}
                    onChange={(e) => setNewPolicyMentorId(Number(e.target.value))}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  >
                    {mentors.map((m) => (
                      <option key={m.mentor_id} value={m.mentor_id}>
                        {m.full_name} ({m.lab_name})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex items-center gap-3 pb-1.5">
                {[
                  ['allow_gpa_grades', 'GPA'],
                  ['allow_skill_tags', '标签'],
                  ['allow_competition', '竞赛'],
                  ['allow_research', '科研'],
                  ['allow_contact', '联系'],
                ].map(([k, label]) => (
                  <label key={k} className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(newPolicyFlags as any)[k]}
                      onChange={(e) => setNewPolicyFlags((prev) => ({ ...prev, [k]: e.target.checked }))}
                    />
                    {label}
                  </label>
                ))}
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 bg-ieee-700 hover:bg-ieee-800 text-white font-semibold rounded-lg"
              >
                添加授权策略
              </button>
            </form>
          </div>

          {/* Access Audit Logs */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">画像访问审计日志 (`profile_access_log`)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3">访问者</th>
                    <th className="py-2 px-3">角色</th>
                    <th className="py-2 px-3">鉴权结果</th>
                    <th className="py-2 px-3">放行模块</th>
                    <th className="py-2 px-3">脱敏拦截模块</th>
                    <th className="py-2 px-3">访问时间</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accessLogs.map((log) => (
                    <tr key={log.access_log_id}>
                      <td className="py-2.5 px-3 font-semibold">{log.viewer_name}</td>
                      <td className="py-2.5 px-3 font-mono">{log.viewer_role}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-semibold ${
                            log.access_result === 'FULL_GRANTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {log.access_result}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-emerald-700">{log.accessed_modules}</td>
                      <td className="py-2.5 px-3 font-mono text-red-600">{log.denied_modules || '无'}</td>
                      <td className="py-2.5 px-3 text-slate-400">{log.accessed_at}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

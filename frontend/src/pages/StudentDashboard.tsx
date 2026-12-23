import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  Check,
  Compass,
  Eye,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Tag,
  ThumbsDown,
  User,
} from 'lucide-react';
import { apiRequest } from '../api';
import { EChartBox } from '../components/EChartBox';
import {
  AppShell,
  SkeletonBlock,
  SlideDrawer,
  StatusDot,
  ToggleSwitch,
  type NavItem,
} from '../components/ui';
import {
  canSend,
  recState,
  useRecFeedback,
  useSeenCards,
  type Decision,
  type RecState,
} from '../lib/recFeedback';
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
  onLogout: () => void;
}

type TabKey = 'profile' | 'recommendations' | 'tags' | 'privacy';

const AUDIENCE_LABEL: Record<string, string> = {
  ALL_MENTORS: '全部导师',
  MATCHED_MENTORS: '已匹配导师',
  SPECIFIC_MENTOR: '指定导师',
  PEERS: '同班同学',
};

const TAG_STATUS: Record<string, { label: string; tone: 'sage' | 'ochre' | 'rust' | 'neutral' }> = {
  APPROVED: { label: '已认证', tone: 'sage' },
  PENDING: { label: '审核中', tone: 'ochre' },
  REVISION_REQUIRED: { label: '需补充', tone: 'ochre' },
  REJECTED: { label: '未通过', tone: 'rust' },
};

const REC_STATUS: Record<RecState, { label: string; tone: 'sage' | 'clay' | 'neutral' } | null> = {
  NEW: null,
  RATED: { label: '已评分', tone: 'neutral' },
  BOOKMARKED: { label: '已收藏', tone: 'clay' },
  APPLIED: { label: '已申请', tone: 'sage' },
  DISMISSED: { label: '已忽略', tone: 'neutral' },
};

const DECISION_TOAST: Record<Decision, string> = {
  BOOKMARK: '已收藏到意向清单',
  APPLY: '已提交科研意向申请',
  RATE: '评分已记录，推荐结果会随之调整',
  DISMISS: '已降低此类推荐优先级',
};

const MODULE_LABELS: Record<string, string> = {
  BASIC: '基本信息',
  GPA_GRADES: '成绩与 GPA',
  SKILL_TAGS: '技能标签',
  COMPETITION: '竞赛经历',
  RESEARCH: '科研经历',
  CONTACT: '联系方式',
};

const ENUM_CN: Record<string, string> = {
  NSFC: '国家自然科学基金',
  KEY_LAB: '重点实验室课题',
  ENTERPRISE: '校企联合课题',
  UNDERGRAD_INNOVATION: '本科科研创新',
  INTERNATIONAL: '国际级',
  NATIONAL: '国家级',
  PROVINCIAL: '省级',
  UNIVERSITY: '校级',
  SPECIAL: '特等奖',
  FIRST: '一等奖',
  SECOND: '二等奖',
  THIRD: '三等奖',
  PARTICIPATION: '参与奖',
};

function humanizeSubtitle(text: string): string {
  return text.replace(
    /\b(NSFC|KEY_LAB|ENTERPRISE|UNDERGRAD_INNOVATION|INTERNATIONAL|NATIONAL|PROVINCIAL|UNIVERSITY)\b/g,
    (m) => ENUM_CN[m] || m
  );
}

function formatModules(csv: string): string {
  if (!csv) return '无';
  return csv
    .split(',')
    .filter(Boolean)
    .map((m) => MODULE_LABELS[m.trim()] || m.trim())
    .join('、');
}

function RecStatus({ rec }: { rec: RecommendationItem }) {
  const status = REC_STATUS[recState(rec)];
  return status && <StatusDot tone={status.tone} label={status.label} />;
}

export function StudentDashboard({ user, onLogout }: Props) {
  const [tab, setTab] = useState<TabKey>('profile');
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState<any>(null);
  const [snapshots, setSnapshots] = useState<ProfileSnapshot[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [recs, setRecs] = useState<RecommendationItem[]>([]);
  const [recFilter, setRecFilter] = useState<'PROJECT' | 'MENTOR' | 'COMPETITION'>('PROJECT');
  const [selectedRecId, setSelectedRecId] = useState<number | null>(null);
  const [catalog, setCatalog] = useState<TagCatalogItem[]>([]);
  const [policies, setPolicies] = useState<PrivacyPolicy[]>([]);
  const [accessLogs, setAccessLogs] = useState<any[]>([]);
  const [mentors, setMentors] = useState<any[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Drawers
  const [snapshotDrawerOpen, setSnapshotDrawerOpen] = useState(false);
  const [policyDrawerOpen, setPolicyDrawerOpen] = useState(false);

  // Forms
  const [snapshotLabel, setSnapshotLabel] = useState('2025秋阶段成长快照');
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
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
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
    setLoading(false);
  }

  useEffect(() => {
    loadAll().catch((e) => {
      setLoading(false);
      showToast(`数据加载失败：${e.message}`);
    });
  }, []);

  const wide: WideProfile | null = profileData?.wide_profile || null;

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
        symbolSize: 4,
        lineStyle: {
          type: idx === 0 ? 'dashed' : 'solid',
          width: 1.5,
          color: idx === 0 ? '#87867F' : '#3D6B59',
        },
        itemStyle: { color: idx === 0 ? '#87867F' : '#3D6B59' },
        areaStyle: { opacity: 0.04 },
      });
    });
    seriesData.push({
      value: [
        wide.academic_radar_score ?? 0,
        wide.skill_radar_score ?? 0,
        wide.competition_radar_score ?? 0,
        wide.research_radar_score ?? 0,
      ],
      name: '当前画像',
      symbolSize: 5,
      lineStyle: { width: 2.5, color: '#D97757' },
      itemStyle: { color: '#D97757' },
      areaStyle: { opacity: 0.14, color: '#D97757' },
    });

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: '#141413',
        borderWidth: 0,
        textStyle: { color: '#FAF9F5', fontSize: 12 },
      },
      legend: { bottom: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { fontSize: 12, color: '#5E5D59' } },
      radar: {
        radius: '62%',
        splitNumber: 4,
        axisName: { color: '#5E5D59', fontSize: 12 },
        splitLine: { lineStyle: { color: '#E8E6DC' } },
        splitArea: { areaStyle: { color: ['#FFFFFF', '#FAF9F5'] } },
        axisLine: { lineStyle: { color: '#E8E6DC' } },
        indicator: [
          { name: '学业基础', max: 100 },
          { name: '工程技能', max: 100 },
          { name: '学科竞赛', max: 100 },
          { name: '科研潜力', max: 100 },
        ],
      },
      series: [{ type: 'radar', data: seriesData }],
    };
  }, [wide, snapshots]);

  const growthOption = useMemo(() => {
    const labels = snapshots.map((s) => s.snapshot_label);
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
        data: labels,
        axisLine: { lineStyle: { color: '#E8E6DC' } },
        axisTick: { show: false },
        axisLabel: { color: '#5E5D59', fontSize: 11.5 },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        splitLine: { lineStyle: { color: '#EFECE3' } },
        axisLabel: { color: '#87867F', fontSize: 11 },
      },
      series: [
        {
          name: '综合指数',
          type: 'line',
          smooth: 0.3,
          symbolSize: 6,
          data: snapshots.map((s) => s.overall_index_score),
          lineStyle: { width: 2.5, color: '#D97757' },
          itemStyle: { color: '#D97757' },
        },
        {
          name: '科研潜力',
          type: 'line',
          smooth: 0.3,
          symbolSize: 5,
          data: snapshots.map((s) => s.research_radar_score),
          lineStyle: { width: 2, color: '#3D6B59' },
          itemStyle: { color: '#3D6B59' },
        },
        {
          name: '工程技能',
          type: 'line',
          smooth: 0.3,
          symbolSize: 5,
          data: snapshots.map((s) => s.skill_radar_score),
          lineStyle: { width: 1.75, color: '#4A5568' },
          itemStyle: { color: '#4A5568' },
        },
      ],
    };
  }, [snapshots]);

  async function handleRefreshWide() {
    setBusy(true);
    try {
      await apiRequest('/api/profiles/refresh', {
        method: 'POST',
        body: JSON.stringify({ student_id: user.student_id }),
      });
      await loadAll();
      showToast('个人画像已更新至最新状态');
    } catch (e: any) {
      showToast(`更新失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSnapshot(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshotLabel.trim()) return;
    setBusy(true);
    try {
      const currentTerm = terms.find((t) => t.is_current === 1) || terms[terms.length - 1];
      await apiRequest('/api/profiles/snapshots', {
        method: 'POST',
        body: JSON.stringify({
          term_id: currentTerm?.term_id || 3,
          snapshot_label: snapshotLabel.trim(),
        }),
      });
      setSnapshotDrawerOpen(false);
      await loadAll();
      showToast(`已保存成长快照「${snapshotLabel.trim()}」`);
    } catch (e: any) {
      showToast(`保存失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  const replaceRec = useCallback((updated: RecommendationItem) => {
    setRecs((prev) => prev.map((r) => (r.rec_id === updated.rec_id ? updated : r)));
  }, []);
  const feedback = useRecFeedback(recs, replaceRec);

  function openRec(rec: RecommendationItem) {
    setSelectedRecId(rec.rec_id);
    feedback.openView(rec.rec_id);
  }

  const closeRec = useCallback(() => {
    setSelectedRecId(null);
    feedback.closeView();
  }, [feedback.closeView]);

  async function handleDecision(rec: RecommendationItem, action: Decision, rating?: number) {
    setBusy(true);
    try {
      await feedback.decide(rec.rec_id, action, rating);
      const recRes = await apiRequest('/api/recommendations/my');
      setRecs(recRes.recommendations || []);
      showToast(DECISION_TOAST[action]);
    } catch (e: any) {
      showToast(`操作失败：${e.message}`);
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
      showToast('标签申请已提交，等待导师或学业中心审核');
    } catch (e: any) {
      showToast(`提交失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function togglePolicyFlag(pol: PrivacyPolicy, field: keyof PrivacyPolicy) {
    setBusy(true);
    try {
      await apiRequest(`/api/privacy/policies/${pol.policy_id}`, {
        method: 'PUT',
        body: JSON.stringify({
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
        }),
      });
      await loadAll();
      showToast('隐私授权设置已生效');
    } catch (e: any) {
      showToast(`更新失败：${e.message}`);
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
      setPolicyDrawerOpen(false);
      await loadAll();
      showToast('已添加新的隐私授权规则');
    } catch (e: any) {
      showToast(`添加失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  const navItems: NavItem[] = [
    { key: 'profile', label: '个人画像', icon: User },
    { key: 'recommendations', label: '科研推荐', icon: Compass },
    { key: 'tags', label: '标签管理', icon: Tag, badge: wide?.pending_tag_count || 0 },
    { key: 'privacy', label: '隐私与访问', icon: Shield },
  ];

  const filteredRecs = recs.filter((r) => r.target_type === recFilter);
  const selectedRec = recs.find((r) => r.rec_id === selectedRecId) || null;

  const recListRef = useRef<HTMLDivElement>(null);
  const recListKey = tab === 'recommendations' ? filteredRecs.map((r) => r.rec_id).join() : '';
  useSeenCards(recListRef, recListKey, feedback.recordSeen);

  return (
    <AppShell
      user={user}
      roleLabel={user.major_track || 'IEEE 荣誉班学生'}
      navItems={navItems}
      activeKey={tab}
      onSelectNav={(k) => setTab(k as TabKey)}
      onLogout={onLogout}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {loading ? (
        <div className="space-y-6">
          <SkeletonBlock className="h-12 w-64" />
          <div className="grid grid-cols-4 gap-4">
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
          </div>
          <SkeletonBlock className="h-80" />
        </div>
      ) : (
        <>
          {/* TAB 1: Profile & Longitudinal Snapshots */}
          {tab === 'profile' && wide && (
            <div className="space-y-8">
              <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-line">
                <div>
                  <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                    {wide.full_name}的学术画像
                  </h1>
                  <p className="text-[13.5px] text-ink-secondary mt-1">
                    {wide.major_track} · {wide.grade_year} 级 · {wide.student_no}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={handleRefreshWide}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ivory hover:bg-oat border border-line text-[13px] font-medium text-ink transition-colors duration-150 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5 stroke-[1.6]" />
                    更新画像
                  </button>
                  <button
                    onClick={() => setSnapshotDrawerOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-clay hover:bg-clay-hover text-ivory text-[13px] font-medium transition-colors duration-150"
                  >
                    <Camera className="w-3.5 h-3.5 stroke-[1.6]" />
                    保存快照
                  </button>
                </div>
              </header>

              {/* Editorial Metric Strip */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: '综合画像指数', value: wide.overall_index_score.toFixed(1), accent: true },
                  { label: '加权平均 GPA', value: wide.gpa?.toFixed(2) ?? '—' },
                  { label: '已认证能力标签', value: `${wide.approved_tag_count ?? 0}` },
                  {
                    label: '竞赛与科研经历',
                    value: `${(wide.competition_count ?? 0) + (wide.research_project_count ?? 0)} 项`,
                  },
                ].map((m) => (
                  <div key={m.label} className="bg-ivory border border-line rounded-xl px-5 py-4">
                    <div className="text-[12px] text-ink-muted">{m.label}</div>
                    <div
                      className={`font-serif text-[28px] font-semibold tabular-nums mt-1 tracking-[-0.02em] ${
                        m.accent ? 'text-clay' : 'text-ink'
                      }`}
                    >
                      {m.value}
                    </div>
                  </div>
                ))}
              </section>

              {/* Charts Row */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-ivory border border-line rounded-xl p-6">
                  <h2 className="font-serif text-[17px] font-semibold text-ink mb-4">四维能力对比</h2>
                  <EChartBox option={radarOption} height={300} />
                </div>
                <div className="bg-ivory border border-line rounded-xl p-6">
                  <h2 className="font-serif text-[17px] font-semibold text-ink mb-4">跨学期成长轨迹</h2>
                  <EChartBox option={growthOption} height={300} />
                </div>
              </section>

              {/* Longitudinal Snapshots Table */}
              <section className="bg-ivory border border-line rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-line flex items-center justify-between">
                  <h2 className="font-serif text-[17px] font-semibold text-ink">历史画像快照</h2>
                  <span className="text-[12px] text-ink-muted tabular-nums">共 {snapshots.length} 期</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] text-left">
                    <thead className="bg-linen text-ink-secondary border-b border-line">
                      <tr>
                        <th className="py-2.5 px-6 font-medium">快照名称</th>
                        <th className="py-2.5 px-4 font-medium">学期</th>
                        <th className="py-2.5 px-4 font-medium">GPA</th>
                        <th className="py-2.5 px-4 font-medium">认证标签</th>
                        <th className="py-2.5 px-4 font-medium">四维分（学 / 技 / 竞 / 研）</th>
                        <th className="py-2.5 px-6 font-medium text-right">综合指数</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {snapshots.map((s) => (
                        <tr key={s.snapshot_id} className="hover:bg-parchment/70 transition-colors">
                          <td className="py-3 px-6 font-medium text-ink">{s.snapshot_label}</td>
                          <td className="py-3 px-4 text-ink-secondary tabular-nums">{s.term_code}</td>
                          <td className="py-3 px-4 tabular-nums">{s.gpa.toFixed(2)}</td>
                          <td className="py-3 px-4 tabular-nums">{s.approved_tag_count}</td>
                          <td className="py-3 px-4 tabular-nums text-ink-secondary">
                            {s.academic_radar_score} / {s.skill_radar_score} / {s.competition_radar_score} / {s.research_radar_score}
                          </td>
                          <td className="py-3 px-6 text-right font-semibold tabular-nums text-clay">
                            {s.overall_index_score}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Courses & Experiences */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-ivory border border-line rounded-xl p-6">
                  <h2 className="font-serif text-[17px] font-semibold text-ink mb-4">核心课程成绩</h2>
                  <div className="divide-y divide-line">
                    {(profileData?.grades || []).map((g: any) => (
                      <div key={g.grade_id} className="py-3 flex items-center justify-between gap-4 text-[13.5px]">
                        <div className="min-w-0">
                          <div className="font-medium text-ink truncate">{g.course_name}</div>
                          <div className="text-[12px] text-ink-muted mt-0.5 tabular-nums">
                            {g.term_code} · {g.credits} 学分
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <span className="font-semibold text-ink">{g.numeric_score}</span>
                          <span className="text-[12px] text-ink-muted ml-2">GP {g.grade_point}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-ivory border border-line rounded-xl p-6">
                  <h2 className="font-serif text-[17px] font-semibold text-ink mb-4">科研与竞赛经历</h2>
                  <div className="space-y-4">
                    {(profileData?.research || []).map((r: any) => (
                      <div key={r.res_rec_id} className="pb-4 border-b border-line last:border-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-[14px] font-medium text-ink">{r.project_title}</div>
                          <StatusDot tone="sage" label="科研" />
                        </div>
                        <div className="text-[12.5px] text-ink-secondary mt-1">
                          指导教师：{r.mentor_name}
                        </div>
                        {r.output_title && (
                          <div className="text-[12.5px] text-ink-muted mt-1">{r.output_title}</div>
                        )}
                      </div>
                    ))}
                    {(profileData?.competitions || []).map((c: any) => (
                      <div key={c.comp_rec_id} className="pb-4 border-b border-line last:border-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-[14px] font-medium text-ink">{c.comp_name}</div>
                          <StatusDot tone="ochre" label="竞赛" />
                        </div>
                        <div className="text-[12.5px] text-ink-secondary mt-1">
                          {ENUM_CN[c.comp_level] || c.comp_level} · {ENUM_CN[c.award_tier] || c.award_tier}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: Explainable Recommendations */}
          {tab === 'recommendations' && (
            <div className="space-y-6">
              <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-line">
                <div>
                  <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                    个性化科研推荐
                  </h1>
                  <p className="text-[13.5px] text-ink-secondary mt-1">
                    基于已认证能力标签、学业背景与历史偏好的综合匹配排序
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="inline-flex bg-linen p-1 rounded-lg border border-line">
                    {(
                      [
                        ['PROJECT', '科研课题'],
                        ['MENTOR', '科研导师'],
                        ['COMPETITION', '学科竞赛'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        onClick={() => setRecFilter(key)}
                        className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors duration-150 ${
                          recFilter === key
                            ? 'bg-ivory text-ink shadow-hairline'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await apiRequest('/api/recommendations/recompute', {
                          method: 'POST',
                          body: JSON.stringify({ target_type: recFilter }),
                        });
                        await loadAll();
                        showToast('推荐匹配度已重新计算');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ivory hover:bg-oat border border-line text-[13px] font-medium text-ink transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5 stroke-[1.6]" />
                    刷新推荐
                  </button>
                </div>
              </header>

              <div ref={recListRef} className="space-y-4">
                {filteredRecs.map((rec) => (
                  <article
                    key={rec.rec_id}
                    data-rec-id={rec.rec_id}
                    className={`bg-ivory border rounded-xl p-6 transition-colors duration-150 ${
                      rec.is_dismissed
                        ? 'border-line opacity-60 bg-linen/50'
                        : 'border-line hover:border-line-strong'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-6">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5 mb-1.5">
                          <span className="text-[12px] font-mono tabular-nums text-clay font-semibold">
                            #{rec.rank_no}
                          </span>
                          <h3 className="font-serif text-[19px] font-semibold text-ink tracking-[-0.015em]">
                            {rec.target_name}
                          </h3>
                          <RecStatus rec={rec} />
                        </div>
                        <p className="text-[13px] text-ink-secondary">{humanizeSubtitle(rec.target_subtitle)}</p>
                        <p className="text-[13px] text-ink mt-3 leading-relaxed">{rec.explanation_text}</p>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-serif text-[32px] font-semibold tabular-nums leading-none text-ink">
                          {rec.total_score}
                        </div>
                        <div className="text-[11.5px] text-ink-muted mt-1">匹配分</div>
                      </div>
                    </div>

                    {/* 4-Factor Quiet Bars */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-5 pt-4 border-t border-line">
                      {[
                        { label: '标签契合', val: rec.tag_match_score, tone: 'bg-clay' },
                        { label: '学业适配', val: rec.academic_fit_score, tone: 'bg-ink' },
                        { label: '科研/竞赛', val: rec.research_comp_score, tone: 'bg-sage' },
                        { label: '偏好修正', val: rec.feedback_pref_score, tone: 'bg-ochre' },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex justify-between text-[12px] mb-1.5">
                            <span className="text-ink-muted">{bar.label}</span>
                            <span className="tabular-nums font-medium text-ink">{bar.val}</span>
                          </div>
                          <div className="h-1 bg-oat rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${bar.tone}`}
                              style={{ width: `${Math.min(100, bar.val)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Tags */}
                    <div className="flex flex-wrap items-center gap-2 mt-4">
                      {(rec.matched_tags_json || []).map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-sage-soft text-sage border border-sage-border text-[12px]"
                        >
                          <Check className="w-3 h-3 stroke-[1.8]" />
                          {t}
                        </span>
                      ))}
                      {(rec.missing_tags_json || []).map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-parchment text-ink-secondary border border-line text-[12px]"
                        >
                          <Plus className="w-3 h-3 stroke-[1.6]" />
                          建议补齐：{t}
                        </span>
                      ))}
                    </div>

                    {/* Quiet Action Row */}
                    <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-line">
                      <button
                        onClick={() => openRec(rec)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-parchment hover:bg-oat border border-line text-[12.5px] font-medium text-ink transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 stroke-[1.6]" />
                        详情
                      </button>
                      {canSend(rec, 'BOOKMARK') && (
                        <button
                          disabled={busy}
                          onClick={() => handleDecision(rec, 'BOOKMARK')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-parchment hover:bg-oat border border-line text-[12.5px] font-medium text-ink transition-colors"
                        >
                          <Bookmark className="w-3.5 h-3.5 stroke-[1.6]" />
                          收藏
                        </button>
                      )}
                      {canSend(rec, 'APPLY') && (
                        <button
                          disabled={busy}
                          onClick={() => handleDecision(rec, 'APPLY')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-clay hover:bg-clay-hover text-ivory text-[12.5px] font-medium transition-colors"
                        >
                          <Send className="w-3.5 h-3.5 stroke-[1.6]" />
                          提交申请
                        </button>
                      )}
                      {canSend(rec, 'DISMISS') && (
                        <button
                          disabled={busy}
                          onClick={() => handleDecision(rec, 'DISMISS')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-ink-muted hover:text-rust hover:bg-rust-soft text-[12.5px] transition-colors ml-auto"
                        >
                          <ThumbsDown className="w-3.5 h-3.5 stroke-[1.6]" />
                          不感兴趣
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Tags & Self-Declaration */}
          {tab === 'tags' && (
            <div className="space-y-8">
              <header className="pb-6 border-b border-line">
                <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                  能力标签管理
                </h1>
                <p className="text-[13.5px] text-ink-secondary mt-1">
                  涵盖课程、工程技能、学科竞赛与科研方向四个维度
                </p>
              </header>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7 bg-ivory border border-line rounded-xl divide-y divide-line">
                  {(profileData?.tags || []).map((t: any) => {
                    const st = TAG_STATUS[t.review_status] || { label: t.review_status, tone: 'neutral' as const };
                    return (
                      <div key={t.student_tag_id} className="p-5 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-[15px] font-medium text-ink">{t.tag_name}</span>
                            <span className="text-[11.5px] px-2 py-0.5 rounded bg-linen text-ink-secondary border border-line">
                              {t.category_name}
                            </span>
                            <span className="text-[12px] tabular-nums text-ink-muted">
                              熟练度 {t.proficiency} / 5
                            </span>
                          </div>
                          {t.evidence_text && (
                            <p className="text-[13px] text-ink-secondary mt-1.5 leading-relaxed">
                              {t.evidence_text}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 pt-0.5">
                          <StatusDot tone={st.tone} label={st.label} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="lg:col-span-5">
                  <div className="bg-ivory border border-line rounded-xl p-6 sticky top-8">
                    <h2 className="font-serif text-[18px] font-semibold text-ink mb-4">申报新标签</h2>
                    <form onSubmit={handleDeclareTag} className="space-y-4 text-[13px]">
                      <div>
                        <label className="block text-ink-secondary font-medium mb-1.5">选择标签</label>
                        <select
                          value={selectedTagId}
                          onChange={(e) => setSelectedTagId(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-parchment border border-line rounded-lg text-ink"
                        >
                          {catalog.map((c) => (
                            <option key={c.tag_id} value={c.tag_id}>
                              {c.category_name} · {c.tag_name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex justify-between mb-1.5">
                          <label className="text-ink-secondary font-medium">自评熟练度</label>
                          <span className="tabular-nums font-medium text-clay">{proficiency} / 5</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={proficiency}
                          onChange={(e) => setProficiency(Number(e.target.value))}
                          className="w-full editorial-range"
                        />
                      </div>

                      <div>
                        <label className="block text-ink-secondary font-medium mb-1.5">佐证说明</label>
                        <textarea
                          rows={3}
                          required
                          value={evidenceText}
                          onChange={(e) => setEvidenceText(e.target.value)}
                          placeholder="简述相关课程项目、代码实现或论文经历"
                          className="w-full px-3 py-2 bg-parchment border border-line rounded-lg text-ink placeholder:text-ink-muted"
                        />
                      </div>

                      <div>
                        <label className="block text-ink-secondary font-medium mb-1.5">作品或仓库链接（选填）</label>
                        <input
                          value={evidenceUrl}
                          onChange={(e) => setEvidenceUrl(e.target.value)}
                          placeholder="https://github.com/..."
                          className="w-full px-3 py-2 bg-parchment border border-line rounded-lg text-ink placeholder:text-ink-muted"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2.5 bg-ink hover:bg-ink/90 text-parchment font-medium rounded-lg transition-colors disabled:opacity-50"
                      >
                        提交审核
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Privacy & Access Audit */}
          {tab === 'privacy' && (
            <div className="space-y-8">
              <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-line">
                <div>
                  <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                    隐私授权与访问记录
                  </h1>
                  <p className="text-[13.5px] text-ink-secondary mt-1">
                    自主控制各数据模块对不同范围导师的可见性，指定导师授权优先于通用规则
                  </p>
                </div>
                <button
                  onClick={() => setPolicyDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-clay hover:bg-clay-hover text-ivory text-[13px] font-medium transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[1.8]" />
                  新增授权规则
                </button>
              </header>

              {/* Toggle Switch Matrix */}
              <section className="bg-ivory border border-line rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] text-left">
                    <thead className="bg-linen text-ink-secondary border-b border-line">
                      <tr>
                        <th className="py-3 px-6 font-medium">授权对象</th>
                        <th className="py-3 px-4 font-medium">成绩与 GPA</th>
                        <th className="py-3 px-4 font-medium">技能标签</th>
                        <th className="py-3 px-4 font-medium">竞赛经历</th>
                        <th className="py-3 px-4 font-medium">科研经历</th>
                        <th className="py-3 px-4 font-medium">联系方式</th>
                        <th className="py-3 px-6 font-medium text-right">有效期至</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {policies.map((pol) => (
                        <tr key={pol.policy_id} className="hover:bg-parchment/60 transition-colors">
                          <td className="py-3.5 px-6 font-medium text-ink">
                            {AUDIENCE_LABEL[pol.audience_type]}
                            {pol.specific_mentor_name && (
                              <span className="text-ink-secondary font-normal ml-1.5">
                                ({pol.specific_mentor_name})
                              </span>
                            )}
                          </td>
                          {(
                            [
                              ['allow_gpa_grades', '成绩与 GPA'],
                              ['allow_skill_tags', '技能标签'],
                              ['allow_competition', '竞赛经历'],
                              ['allow_research', '科研经历'],
                              ['allow_contact', '联系方式'],
                            ] as Array<[keyof PrivacyPolicy, string]>
                          ).map(([field, label]) => (
                            <td key={field} className="py-3.5 px-4">
                              <ToggleSwitch
                                checked={Boolean(pol[field])}
                                disabled={busy}
                                label={`${AUDIENCE_LABEL[pol.audience_type]} ${label}`}
                                onChange={() => togglePolicyFlag(pol, field)}
                              />
                            </td>
                          ))}
                          <td className="py-3.5 px-6 text-right tabular-nums text-ink-muted">
                            {pol.valid_until.slice(0, 10)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Access History */}
              <section className="bg-ivory border border-line rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-line">
                  <h2 className="font-serif text-[17px] font-semibold text-ink">近期画像访问记录</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] text-left">
                    <thead className="bg-linen text-ink-secondary border-b border-line">
                      <tr>
                        <th className="py-2.5 px-6 font-medium">访问人</th>
                        <th className="py-2.5 px-4 font-medium">状态</th>
                        <th className="py-2.5 px-4 font-medium">已展示内容</th>
                        <th className="py-2.5 px-4 font-medium">已隐藏内容</th>
                        <th className="py-2.5 px-6 font-medium text-right">时间</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {accessLogs.map((log) => (
                        <tr key={log.access_log_id}>
                          <td className="py-3 px-6 font-medium text-ink whitespace-nowrap">{log.viewer_name}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusDot
                              tone={log.access_result === 'FULL_GRANTED' ? 'sage' : 'ochre'}
                              label={log.access_result === 'FULL_GRANTED' ? '完整查看' : '部分隐藏'}
                            />
                          </td>
                          <td className="py-3 px-4 text-ink-secondary">{formatModules(log.accessed_modules)}</td>
                          <td className="py-3 px-4 text-ink-muted">{formatModules(log.denied_modules)}</td>
                          <td className="py-3 px-6 text-right tabular-nums text-ink-muted">
                            {log.accessed_at.slice(0, 16)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </>
      )}

      {/* Snapshot Slide Drawer */}
      <SlideDrawer
        open={snapshotDrawerOpen}
        title="保存当前画像快照"
        subtitle="将此刻的四维能力分、GPA 与已认证标签存档，用于跨学期成长对比"
        onClose={() => setSnapshotDrawerOpen(false)}
      >
        <form onSubmit={handleCreateSnapshot} className="space-y-5 text-[13.5px]">
          <div>
            <label className="block text-ink-secondary font-medium mb-1.5">快照名称</label>
            <input
              required
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-ivory border border-line rounded-lg text-ink"
              placeholder="例如：2025秋期末归档快照"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-clay hover:bg-clay-hover text-ivory font-medium rounded-lg transition-colors"
          >
            确认保存
          </button>
        </form>
      </SlideDrawer>

      {/* Recommendation Detail Drawer */}
      <SlideDrawer
        open={Boolean(selectedRec)}
        title={selectedRec?.target_name || ''}
        subtitle={selectedRec ? humanizeSubtitle(selectedRec.target_subtitle) : undefined}
        onClose={closeRec}
      >
        {selectedRec && (
          <div className="space-y-6 text-[13.5px]">
            <div className="bg-ivory border border-line rounded-xl p-5 flex items-center justify-between">
              <div>
                <div className="text-[12px] text-ink-muted">综合推荐匹配分</div>
                <div className="font-serif text-[36px] font-semibold tabular-nums text-clay leading-tight mt-0.5">
                  {selectedRec.total_score}
                </div>
              </div>
              <div className="text-right text-[12.5px] text-ink-secondary">
                <div>当前排序 #{selectedRec.rank_no}</div>
                <div className="mt-1">建议最低 GPA：{selectedRec.target_min_gpa}</div>
              </div>
            </div>

            <div>
              <div className="text-[12.5px] font-medium text-ink-secondary mb-2">推荐理由</div>
              <p className="text-ink leading-relaxed bg-ivory border border-line rounded-xl p-4">
                {selectedRec.explanation_text}
              </p>
            </div>

            <div className="space-y-3">
              <div className="text-[12.5px] font-medium text-ink-secondary">维度打分明细</div>
              {[
                { label: '标签契合度', val: selectedRec.tag_match_score },
                { label: '学业门槛适配', val: selectedRec.academic_fit_score },
                { label: '科研/竞赛匹配', val: selectedRec.research_comp_score },
                { label: '历史交互偏好', val: selectedRec.feedback_pref_score },
              ].map((item) => (
                <div key={item.label} className="bg-ivory border border-line rounded-lg px-4 py-3 flex justify-between">
                  <span className="text-ink-secondary">{item.label}</span>
                  <span className="font-semibold tabular-nums text-ink">{item.val} 分</span>
                </div>
              ))}
            </div>

            {canSend(selectedRec, 'RATE') && (
              <div>
                <div className="text-[12.5px] font-medium text-ink-secondary mb-2">这条推荐准不准？</div>
                <div role="group" aria-label="为这条推荐评分" className="flex items-center gap-2">
                  <span className="text-[12px] text-ink-secondary">不准</span>
                  {[1, 2, 3, 4, 5].map((score) => (
                    <button
                      key={score}
                      disabled={busy}
                      aria-label={`${score} 分`}
                      onClick={() => handleDecision(selectedRec, 'RATE', score)}
                      className="w-10 h-10 rounded-lg bg-ivory hover:bg-oat border border-line font-medium tabular-nums text-ink transition-colors"
                    >
                      {score}
                    </button>
                  ))}
                  <span className="text-[12px] text-ink-secondary">很准</span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              <RecStatus rec={selectedRec} />
              {canSend(selectedRec, 'BOOKMARK') && (
                <button
                  disabled={busy}
                  onClick={() => handleDecision(selectedRec, 'BOOKMARK')}
                  className="flex-1 py-2.5 rounded-lg bg-ivory hover:bg-oat border border-line font-medium text-ink"
                >
                  收藏意向
                </button>
              )}
              {canSend(selectedRec, 'APPLY') && (
                <button
                  disabled={busy}
                  onClick={() => handleDecision(selectedRec, 'APPLY')}
                  className="flex-1 py-2.5 rounded-lg bg-clay hover:bg-clay-hover text-ivory font-medium"
                >
                  提交意向申请
                </button>
              )}
            </div>
          </div>
        )}
      </SlideDrawer>

      {/* New Privacy Policy Drawer */}
      <SlideDrawer
        open={policyDrawerOpen}
        title="新增隐私授权规则"
        subtitle="针对特定导师或群体单独设定画像数据的访问范围"
        onClose={() => setPolicyDrawerOpen(false)}
      >
        <form onSubmit={handleCreatePolicy} className="space-y-5 text-[13.5px]">
          <div>
            <label className="block text-ink-secondary font-medium mb-1.5">授权范围</label>
            <select
              value={newPolicyAudience}
              onChange={(e) => setNewPolicyAudience(e.target.value as any)}
              className="w-full px-3.5 py-2.5 bg-ivory border border-line rounded-lg text-ink"
            >
              <option value="SPECIFIC_MENTOR">指定导师</option>
              <option value="MATCHED_MENTORS">已匹配导师</option>
              <option value="ALL_MENTORS">全部导师</option>
              <option value="PEERS">同班同学</option>
            </select>
          </div>

          {newPolicyAudience === 'SPECIFIC_MENTOR' && (
            <div>
              <label className="block text-ink-secondary font-medium mb-1.5">选择导师</label>
              <select
                value={newPolicyMentorId}
                onChange={(e) => setNewPolicyMentorId(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-ivory border border-line rounded-lg text-ink"
              >
                {mentors.map((m) => (
                  <option key={m.mentor_id} value={m.mentor_id}>
                    {m.full_name} · {m.lab_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="bg-ivory border border-line rounded-xl divide-y divide-line">
            {(
              [
                ['allow_gpa_grades', '成绩与 GPA'],
                ['allow_skill_tags', '技能与认证标签'],
                ['allow_competition', '学科竞赛经历'],
                ['allow_research', '科研项目经历'],
                ['allow_contact', '手机与邮箱联系方式'],
              ] as const
            ).map(([k, label]) => (
              <div key={k} className="px-4 py-3 flex items-center justify-between">
                <span className="text-ink">{label}</span>
                <ToggleSwitch
                  checked={newPolicyFlags[k]}
                  label={label}
                  onChange={() => setNewPolicyFlags((prev) => ({ ...prev, [k]: !prev[k] }))}
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-ink hover:bg-ink/90 text-parchment font-medium rounded-lg transition-colors"
          >
            保存授权规则
          </button>
        </form>
      </SlideDrawer>
    </AppShell>
  );
}

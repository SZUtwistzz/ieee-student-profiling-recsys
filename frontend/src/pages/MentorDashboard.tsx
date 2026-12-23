import { useEffect, useState } from 'react';
import { BookOpen, CheckSquare, ChevronRight, Lock, Plus, Users } from 'lucide-react';
import { apiRequest } from '../api';
import {
  AppShell,
  SkeletonBlock,
  SlideDrawer,
  StatusDot,
  type NavItem,
} from '../components/ui';
import type { AuthUser, TagCatalogItem, WideProfile } from '../types';

interface Props {
  user: AuthUser;
  onLogout: () => void;
}

type MentorTab = 'candidates' | 'projects' | 'reviews';
type StudentScope = 'matched' | 'all';

/** Fields a mentor lacks permission for arrive as null. */
type ListedStudent = WideProfile & { can_view_gpa: number };

const MODULE_LABELS: Record<string, string> = {
  GPA_GRADES: '成绩与 GPA',
  SKILL_TAGS: '技能标签',
  COMPETITION: '竞赛经历',
  RESEARCH: '科研经历',
  CONTACT: '联系方式',
};

const PROJECT_TYPE_LABEL: Record<string, string> = {
  NSFC: '国家自然科学基金',
  KEY_LAB: '重点实验室课题',
  ENTERPRISE: '校企联合课题',
  UNDERGRAD_INNOVATION: '本科科研创新',
};

export function MentorDashboard({ user, onLogout }: Props) {
  const [tab, setTab] = useState<MentorTab>('candidates');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [scope, setScope] = useState<StudentScope>('matched');
  const [allStudents, setAllStudents] = useState<ListedStudent[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [projectDrawerOpen, setProjectDrawerOpen] = useState(false);
  const [pendingReviews, setPendingReviews] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<TagCatalogItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // New project form
  const [projCode, setProjCode] = useState('RP-2026-09');
  const [projTitle, setProjTitle] = useState('');
  const [projType, setProjType] = useState<'NSFC' | 'KEY_LAB' | 'ENTERPRISE' | 'UNDERGRAD_INNOVATION'>('KEY_LAB');
  const [projMinGpa, setProjMinGpa] = useState(3.5);
  const [projSummary, setProjSummary] = useState('');
  const [selectedTags, setSelectedTags] = useState<number[]>([27, 10]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3800);
  }

  async function loadAll() {
    const [ov, list, rev, cat] = await Promise.all([
      apiRequest('/api/mentor/overview'),
      apiRequest<{ students: ListedStudent[] }>('/api/profiles/students'),
      apiRequest('/api/tags/reviews/pending'),
      apiRequest('/api/tags/catalog'),
    ]);
    setOverview(ov);
    setAllStudents(list.students.sort((a, b) => a.student_no.localeCompare(b.student_no)));
    setPendingReviews(rev.pending || []);
    setCatalog(cat.tags || []);
    setLoading(false);
  }

  useEffect(() => {
    loadAll().catch((e) => {
      setLoading(false);
      showToast(`数据加载失败：${e.message}`);
    });
  }, []);

  async function inspectStudent(studentId: number) {
    setBusy(true);
    try {
      const detail = await apiRequest(`/api/profiles/students/${studentId}`);
      setSelectedStudent(detail);
    } catch (e: any) {
      showToast(`无法查看画像：${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projTitle.trim() || !projSummary.trim()) return;
    setBusy(true);
    try {
      await apiRequest('/api/mentor/projects', {
        method: 'POST',
        body: JSON.stringify({
          project_code: projCode.trim(),
          title: projTitle.trim(),
          project_type: projType,
          difficulty_level: 4,
          min_gpa_req: projMinGpa,
          max_students: 3,
          summary: projSummary.trim(),
          tag_requirements: selectedTags.map((tid) => ({
            tag_id: tid,
            required_proficiency: 4,
            importance_weight: 1.8,
            is_mandatory: true,
          })),
        }),
      });
      setProjTitle('');
      setProjSummary('');
      setProjectDrawerOpen(false);
      await loadAll();
      showToast('科研课题已发布，学生推荐列表已同步更新');
    } catch (e: any) {
      showToast(`发布失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(studentTagId: number, decision: 'APPROVED' | 'REJECTED') {
    setBusy(true);
    try {
      await apiRequest('/api/tags/reviews', {
        method: 'POST',
        body: JSON.stringify({
          student_tag_id: studentTagId,
          decision,
          review_comment:
            decision === 'APPROVED'
              ? `${user.display_name} 核验佐证属实，认证通过。`
              : '佐证材料不够充分，请补充后重新提交。',
          auto_refresh_wide: true,
        }),
      });
      await loadAll();
      showToast(decision === 'APPROVED' ? '已通过标签认证' : '已退回该标签申请');
    } catch (e: any) {
      showToast(`审核失败：${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  const mentor = overview?.mentor;
  const matched: any[] = overview?.matched_candidates || [];
  const matchScore = new Map(matched.map((c) => [c.student_id, c.total_score]));
  const listedStudents =
    scope === 'matched'
      ? matched.map((c) => ({ ...c, gpa: c.visible_gpa }))
      : allStudents.map((s) => ({ ...s, total_score: matchScore.get(s.student_id) ?? null }));
  const navItems: NavItem[] = [
    { key: 'candidates', label: '候选学生', icon: Users },
    { key: 'projects', label: '科研课题', icon: BookOpen },
    { key: 'reviews', label: '标签审核', icon: CheckSquare, badge: pendingReviews.length },
  ];

  return (
    <AppShell
      user={user}
      roleLabel={mentor?.lab_name || '科研导师'}
      navItems={navItems}
      activeKey={tab}
      onSelectNav={(k) => setTab(k as MentorTab)}
      onLogout={onLogout}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {loading ? (
        <div className="space-y-6">
          <SkeletonBlock className="h-12 w-72" />
          <SkeletonBlock className="h-80" />
        </div>
      ) : (
        <>
          {/* TAB 1: Matched Student Candidates */}
          {tab === 'candidates' && (
            <div className="space-y-8">
              <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-line">
                <div>
                  <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                    {scope === 'matched' ? '高匹配候选学生' : '全部学生'}
                  </h1>
                  <p className="text-[13.5px] text-ink-secondary mt-1">
                    {mentor?.lab_name} · {mentor?.research_direction}
                  </p>
                </div>
                {mentor && (
                  <div className="flex items-center gap-6 text-[13px]">
                    <div>
                      <span className="text-ink-muted">带生名额</span>
                      <span className="ml-2 font-semibold tabular-nums text-ink">
                        {mentor.current_mentee_count} / {mentor.max_mentee_quota}
                      </span>
                    </div>
                    <div>
                      <span className="text-ink-muted">建议 GPA</span>
                      <span className="ml-2 font-semibold tabular-nums text-clay">
                        {mentor.min_gpa_req}
                      </span>
                    </div>
                  </div>
                )}
              </header>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="inline-flex bg-linen p-1 rounded-lg border border-line">
                  {(
                    [
                      ['matched', '高匹配'],
                      ['all', '全部学生'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      aria-pressed={scope === key}
                      onClick={() => setScope(key)}
                      className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors duration-150 ${
                        scope === key
                          ? 'bg-ivory text-ink shadow-hairline'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-[13px] text-ink-secondary">
                  {scope === 'matched'
                    ? '按匹配度排序，不含对你标记了不感兴趣的学生'
                    : '按学号排列，未向你授权的内容会隐藏'}
                </p>
              </div>

              <section className="bg-ivory border border-line rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-[13.5px] text-left">
                    <thead className="bg-linen text-ink-secondary border-b border-line text-[12.5px]">
                      <tr>
                        <th className="py-3 px-6 font-medium">学生</th>
                        <th className="py-3 px-4 font-medium">培养方向</th>
                        <th className="py-3 px-4 font-medium">GPA 可见状态</th>
                        <th className="py-3 px-4 font-medium">匹配度</th>
                        <th className="py-3 px-6 font-medium text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {listedStudents.map((c) => (
                        <tr
                          key={c.student_id}
                          onClick={() => inspectStudent(c.student_id)}
                          className="hover:bg-parchment/80 cursor-pointer transition-colors"
                        >
                          <td className="py-3.5 px-6">
                            <div className="font-medium text-ink">{c.full_name}</div>
                            <div className="text-[12px] text-ink-muted tabular-nums">{c.student_no}</div>
                          </td>
                          <td className="py-3.5 px-4 text-ink-secondary">{c.major_track}</td>
                          <td className="py-3.5 px-4 tabular-nums">
                            {c.can_view_gpa ? (
                              <span className="font-medium text-ink">{c.gpa}</span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-muted">
                                <Lock className="w-3.5 h-3.5 stroke-[1.6]" />
                                未授权
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            {c.total_score === null ? (
                              <span className="text-[12.5px] text-ink-secondary">未进入候选</span>
                            ) : (
                              <span className="font-serif text-[18px] font-semibold tabular-nums text-clay">
                                {c.total_score}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-6 text-right">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={(e) => {
                                e.stopPropagation();
                                inspectStudent(c.student_id);
                              }}
                              className="inline-flex items-center gap-1 text-[13px] font-medium text-ink hover:text-clay transition-colors"
                            >
                              查看画像
                              <ChevronRight className="w-4 h-4 stroke-[1.6]" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: Mentor's Research Projects */}
          {tab === 'projects' && (
            <div className="space-y-8">
              <header className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-line">
                <div>
                  <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                    我的科研课题
                  </h1>
                  <p className="text-[13.5px] text-ink-secondary mt-1">
                    管理当前招募中的本科生科研课题与期望能力标签
                  </p>
                </div>
                <button
                  onClick={() => setProjectDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-clay hover:bg-clay-hover text-ivory text-[13px] font-medium transition-colors"
                >
                  <Plus className="w-4 h-4 stroke-[1.6]" />
                  发布新课题
                </button>
              </header>

              <div className="space-y-4">
                {(overview?.projects || []).map((p: any) => (
                  <article key={p.project_id} className="bg-ivory border border-line rounded-xl p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5 mb-1">
                          <span className="text-[12px] font-mono text-ink-muted">{p.project_code}</span>
                          <span className="text-[12px] text-ink-secondary">
                            {PROJECT_TYPE_LABEL[p.project_type] || p.project_type}
                          </span>
                        </div>
                        <h3 className="font-serif text-[19px] font-semibold text-ink">{p.title}</h3>
                      </div>
                      <StatusDot
                        tone={p.status === 'RECRUITING' ? 'sage' : 'neutral'}
                        label={`招募中 ${p.current_students}/${p.max_students}`}
                      />
                    </div>
                    <p className="text-[13.5px] text-ink-secondary mt-3 leading-relaxed">{p.summary}</p>
                    <div className="flex flex-wrap gap-2 mt-4">
                      {(p.required_tags_json || []).map((t: string) => (
                        <span
                          key={t}
                          className="px-2.5 py-0.5 rounded-md bg-linen text-ink-secondary border border-line text-[12px]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Tag Reviews */}
          {tab === 'reviews' && (
            <div className="space-y-8">
              <header className="pb-6 border-b border-line">
                <h1 className="font-serif text-[28px] font-semibold tracking-[-0.02em] text-ink">
                  待审核学生标签
                </h1>
                <p className="text-[13.5px] text-ink-secondary mt-1">
                  核验学生提交的科研与工程技能佐证，认证通过后将纳入画像与推荐匹配
                </p>
              </header>

              {pendingReviews.length === 0 ? (
                <div className="bg-ivory border border-line rounded-xl py-16 text-center text-[13.5px] text-ink-muted">
                  当前没有待审核的标签申请
                </div>
              ) : (
                <div className="bg-ivory border border-line rounded-xl divide-y divide-line">
                  {pendingReviews.map((item) => (
                    <div key={item.student_tag_id} className="p-6 flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-medium text-[15px] text-ink">{item.student_name}</span>
                          <span className="text-[12.5px] text-ink-muted tabular-nums">{item.student_no}</span>
                          <span className="text-[12px] px-2 py-0.5 rounded bg-linen border border-line text-ink-secondary">
                            {item.category_name} · {item.tag_name}
                          </span>
                          <span className="text-[12px] tabular-nums text-clay font-medium">
                            自评 {item.proficiency}/5
                          </span>
                        </div>
                        <p className="text-[13.5px] text-ink-secondary mt-2 leading-relaxed">
                          {item.evidence_text}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          disabled={busy}
                          onClick={() => handleReview(item.student_tag_id, 'APPROVED')}
                          className="px-3.5 py-1.5 rounded-lg bg-sage hover:bg-sage/90 text-ivory text-[13px] font-medium transition-colors"
                        >
                          通过
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => handleReview(item.student_tag_id, 'REJECTED')}
                          className="px-3.5 py-1.5 rounded-lg bg-parchment hover:bg-rust-soft border border-line text-ink-secondary hover:text-rust text-[13px] font-medium transition-colors"
                        >
                          退回
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Slide-over Drawer: Authorized Student Profile */}
      <SlideDrawer
        open={Boolean(selectedStudent)}
        title={selectedStudent ? `${selectedStudent.student.full_name}的授权画像` : ''}
        subtitle={
          selectedStudent
            ? `${selectedStudent.student.student_no} · ${selectedStudent.student.major_track}`
            : undefined
        }
        onClose={() => setSelectedStudent(null)}
      >
        {selectedStudent && (
          <div className="space-y-6 text-[13.5px]">
            <div className="flex items-center justify-between bg-ivory border border-line rounded-xl px-4 py-3.5">
              <span className="text-ink-secondary">当前授权范围</span>
              <StatusDot
                tone={selectedStudent.privacy.access_result === 'FULL_GRANTED' ? 'sage' : 'ochre'}
                label={selectedStudent.privacy.access_result === 'FULL_GRANTED' ? '完整授权' : '部分受限'}
              />
            </div>

            {selectedStudent.privacy.denied_modules.length > 0 && (
              <div className="bg-ochre-soft border border-ochre-border rounded-xl p-4 flex items-start gap-2.5 text-[13px] text-ochre">
                <Lock className="w-4 h-4 stroke-[1.6] shrink-0 mt-0.5" />
                <div>
                  该学生暂未向你开放{' '}
                  <span className="font-medium">
                    {selectedStudent.privacy.denied_modules
                      .map((m: string) => MODULE_LABELS[m] || m)
                      .join('、')}
                  </span>
                  ，相关内容已自动隐藏。
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3.5">
              <div className="bg-ivory border border-line rounded-xl p-4">
                <div className="text-[12px] text-ink-muted">加权平均 GPA</div>
                <div className="mt-1.5">
                  {selectedStudent.wide_profile?.gpa !== null ? (
                    <span className="font-serif text-[26px] font-semibold tabular-nums text-ink">
                      {selectedStudent.wide_profile.gpa}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted">
                      <Lock className="w-3.5 h-3.5 stroke-[1.6]" /> 未授权查看
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-ivory border border-line rounded-xl p-4">
                <div className="text-[12px] text-ink-muted">联系方式</div>
                <div className="mt-2 text-[13px] text-ink break-all">
                  {selectedStudent.privacy.permissions.CONTACT ? (
                    <div>
                      <div className="tabular-nums">{selectedStudent.student.phone}</div>
                      <div className="text-ink-secondary text-[12px] mt-0.5">
                        {selectedStudent.student.email}
                      </div>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <Lock className="w-3.5 h-3.5 stroke-[1.6]" /> 未授权查看
                    </span>
                  )}
                </div>
              </div>
            </div>

            {selectedStudent.privacy.permissions.GPA_GRADES && selectedStudent.grades.length > 0 && (
              <div>
                <div className="text-[12.5px] font-medium text-ink-secondary mb-2.5">核心课程成绩</div>
                <div className="bg-ivory border border-line rounded-xl divide-y divide-line">
                  {selectedStudent.grades.map((g: any) => (
                    <div key={g.grade_id} className="px-4 py-2.5 flex justify-between text-[13px]">
                      <span className="text-ink">{g.course_name}</span>
                      <span className="tabular-nums text-ink-secondary">
                        {g.numeric_score}（GP {g.grade_point}）
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-[12.5px] font-medium text-ink-secondary mb-2.5">已认证能力标签</div>
              {selectedStudent.privacy.permissions.SKILL_TAGS ? (
                <div className="flex flex-wrap gap-2">
                  {(selectedStudent.tags || [])
                    .filter((t: any) => t.review_status === 'APPROVED')
                    .map((t: any) => (
                      <span
                        key={t.student_tag_id}
                        className="px-2.5 py-1 rounded-md bg-ivory border border-line text-[12.5px] text-ink"
                      >
                        {t.tag_name}
                        <span className="text-ink-muted ml-1.5 tabular-nums">Lv.{t.proficiency}</span>
                      </span>
                    ))}
                </div>
              ) : (
                <div className="text-ink-muted text-[13px] inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 stroke-[1.6]" /> 未授权查看
                </div>
              )}
            </div>

            <div>
              <div className="text-[12.5px] font-medium text-ink-secondary mb-2.5">科研经历</div>
              {selectedStudent.privacy.permissions.RESEARCH ? (
                selectedStudent.research.length > 0 ? (
                  <div className="space-y-2.5">
                    {selectedStudent.research.map((r: any) => (
                      <div key={r.res_rec_id} className="bg-ivory border border-line rounded-xl p-4">
                        <div className="font-medium text-ink">{r.project_title}</div>
                        {r.output_title && (
                          <div className="text-[12.5px] text-ink-secondary mt-1">{r.output_title}</div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-ink-muted text-[13px]">暂无科研记录</div>
                )
              ) : (
                <div className="text-ink-muted text-[13px] inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 stroke-[1.6]" /> 未授权查看
                </div>
              )}
            </div>
          </div>
        )}
      </SlideDrawer>

      {/* Slide-over Drawer: Publish Research Project */}
      <SlideDrawer
        open={projectDrawerOpen}
        title="发布新科研课题"
        subtitle="发布后系统将按所需标签自动更新学生匹配推荐"
        onClose={() => setProjectDrawerOpen(false)}
      >
        <form onSubmit={handlePublishProject} className="space-y-4 text-[13.5px]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-ink-secondary font-medium mb-1.5">课题编号</label>
              <input
                required
                value={projCode}
                onChange={(e) => setProjCode(e.target.value)}
                className="w-full px-3 py-2 bg-ivory border border-line rounded-lg text-ink"
              />
            </div>
            <div>
              <label className="block text-ink-secondary font-medium mb-1.5">课题类型</label>
              <select
                value={projType}
                onChange={(e) => setProjType(e.target.value as any)}
                className="w-full px-3 py-2 bg-ivory border border-line rounded-lg text-ink"
              >
                <option value="NSFC">国家自然科学基金</option>
                <option value="KEY_LAB">重点实验室课题</option>
                <option value="ENTERPRISE">校企联合课题</option>
                <option value="UNDERGRAD_INNOVATION">本科科研创新</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-ink-secondary font-medium mb-1.5">课题名称</label>
            <input
              required
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="例如：面向端侧推理的稀疏注意力算子设计"
              className="w-full px-3 py-2 bg-ivory border border-line rounded-lg text-ink"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1.5">
              <label className="text-ink-secondary font-medium">建议最低 GPA</label>
              <span className="tabular-nums font-medium text-clay">{projMinGpa.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="2.5"
              max="4.0"
              step="0.05"
              value={projMinGpa}
              onChange={(e) => setProjMinGpa(Number(e.target.value))}
              className="w-full editorial-range"
            />
          </div>

          <div>
            <label className="block text-ink-secondary font-medium mb-1.5">期望能力标签</label>
            <div className="max-h-40 overflow-y-auto bg-ivory border border-line rounded-xl p-3 grid grid-cols-2 gap-2 text-[12.5px]">
              {catalog.map((t) => (
                <label key={t.tag_id} className="inline-flex items-center gap-2 cursor-pointer text-ink">
                  <input
                    type="checkbox"
                    className="accent-clay"
                    checked={selectedTags.includes(t.tag_id)}
                    onChange={(e) =>
                      setSelectedTags((prev) =>
                        e.target.checked ? [...prev, t.tag_id] : prev.filter((id) => id !== t.tag_id)
                      )
                    }
                  />
                  <span className="truncate">{t.tag_name}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-ink-secondary font-medium mb-1.5">研究内容简介</label>
            <textarea
              rows={4}
              required
              value={projSummary}
              onChange={(e) => setProjSummary(e.target.value)}
              className="w-full px-3 py-2 bg-ivory border border-line rounded-lg text-ink"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-clay hover:bg-clay-hover text-ivory font-medium rounded-lg transition-colors"
          >
            确认发布
          </button>
        </form>
      </SlideDrawer>
    </AppShell>
  );
}

import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle, Lock, PlusCircle, ShieldAlert, Users } from 'lucide-react';
import { apiRequest } from '../api';
import type { AuthUser, TagCatalogItem } from '../types';

interface Props {
  user: AuthUser;
}

type MentorTab = 'candidates' | 'projects' | 'reviews';

export function MentorDashboard({ user }: Props) {
  const [tab, setTab] = useState<MentorTab>('candidates');
  const [overview, setOverview] = useState<any>(null);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [pendingReviews, setPendingReviews] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<TagCatalogItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Publish new project form
  const [projCode, setProjCode] = useState('RP-2026-NEW');
  const [projTitle, setProjTitle] = useState('');
  const [projType, setProjType] = useState<'NSFC' | 'KEY_LAB' | 'ENTERPRISE' | 'UNDERGRAD_INNOVATION'>('KEY_LAB');
  const [projMinGpa, setProjMinGpa] = useState(3.5);
  const [projSummary, setProjSummary] = useState('');
  const [selectedTags, setSelectedTags] = useState<number[]>([27, 10]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 5000);
  }

  async function loadAll() {
    const [ov, rev, cat] = await Promise.all([
      apiRequest('/api/mentor/overview'),
      apiRequest('/api/tags/reviews/pending'),
      apiRequest('/api/tags/catalog'),
    ]);
    setOverview(ov);
    setPendingReviews(rev.pending || []);
    setCatalog(cat.tags || []);
  }

  useEffect(() => {
    loadAll().catch((e) => showToast(`加载失败: ${e.message}`));
  }, []);

  async function inspectStudent(studentId: number) {
    setBusy(true);
    try {
      const detail = await apiRequest(`/api/profiles/students/${studentId}`);
      setSelectedStudent(detail);
      showToast(
        `已按数据库隐私函数鉴权查看 ${detail.student.full_name} (${detail.privacy.access_result})，并自动写入 profile_access_log`
      );
    } catch (e: any) {
      showToast(`查看失败: ${e.message}`);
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
      await loadAll();
      showToast('课题发布成功，并已自动调用 sp_compute_recommendations 刷新全班学生课题推荐！');
    } catch (e: any) {
      showToast(`发布失败: ${e.message}`);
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
          review_comment: decision === 'APPROVED' ? `${user.display_name} 核验材料属实，认证通过。` : '请补充更具体的代码或实验佐证。',
          auto_refresh_wide: true,
        }),
      });
      await loadAll();
      showToast(`审核完成 (${decision})：触发器已联动更新 student_tag 并自动刷新宽表与推荐排名`);
    } catch (e: any) {
      showToast(`审核失败: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  const mentor = overview?.mentor;

  return (
    <div className="space-y-6">
      {toast && (
        <div className="bg-emerald-900 text-white text-xs px-4 py-3 rounded-xl shadow-md flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-emerald-200 ml-4">
            关闭
          </button>
        </div>
      )}

      {mentor && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {mentor.full_name} · <span className="text-ieee-700">{mentor.lab_name}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">研究方向：{mentor.research_direction}</p>
          </div>
          <div className="flex gap-4 text-xs">
            <div className="bg-slate-50 px-3.5 py-2 rounded-lg border">
              <div className="text-slate-500">带生名额</div>
              <div className="font-bold text-slate-900 text-sm">
                {mentor.current_mentee_count} / {mentor.max_mentee_quota}
              </div>
            </div>
            <div className="bg-slate-50 px-3.5 py-2 rounded-lg border">
              <div className="text-slate-500">建议 GPA 门槛</div>
              <div className="font-bold text-ieee-700 text-sm">{mentor.min_gpa_req}</div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm">
        {[
          { key: 'candidates', label: '双向推荐候选学生 & 隐私画像查看', icon: Users },
          { key: 'projects', label: '我的科研课题与标签需求发布', icon: BookOpen },
          { key: 'reviews', label: `学生标签审核 (${pendingReviews.length})`, icon: CheckCircle },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key as MentorTab)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              tab === key ? 'bg-emerald-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'candidates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-1">与本课题组匹配度最高的学生候选</h3>
            <p className="text-xs text-slate-500 mb-3">点击「查看授权画像」将实时执行数据库隐私鉴权函数并记录审计日志</p>
            <div className="space-y-2.5">
              {(overview?.matched_candidates || []).map((c: any) => (
                <div
                  key={c.student_id}
                  className="p-3.5 rounded-xl border border-slate-200 hover:border-emerald-500 transition flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{c.full_name}</span>
                      <span className="text-xs font-mono text-slate-400">{c.student_no}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700">{c.major_track}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                      <span>匹配总分: <strong className="text-emerald-700">{c.total_score}</strong></span>
                      <span>
                        GPA:{' '}
                        {c.can_view_gpa ? (
                          <strong>{c.visible_gpa}</strong>
                        ) : (
                          <span className="text-amber-600 inline-flex items-center gap-0.5">
                            <Lock className="w-3 h-3" /> 隐私未授权
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => inspectStudent(c.student_id)}
                    className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg shrink-0"
                  >
                    查看授权画像
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Authorized Student Detail Drawer */}
          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">导师视角学生画像（实时隐私策略生效）</h3>
            {!selectedStudent ? (
              <div className="text-center py-16 text-xs text-slate-400">
                请点击左侧任意候选学生的「查看授权画像」，观察数据库隐私授权脱敏效果。
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border">
                  <div>
                    <div className="text-base font-bold text-slate-900">
                      {selectedStudent.student.full_name} ({selectedStudent.student.student_no})
                    </div>
                    <div className="text-slate-500">{selectedStudent.student.major_track}</div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full font-semibold ${
                      selectedStudent.privacy.access_result === 'FULL_GRANTED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {selectedStudent.privacy.access_result}
                  </span>
                </div>

                {selectedStudent.privacy.denied_modules.length > 0 && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>数据库隐私策略拦截：</strong>该学生未向你授权{' '}
                      <span className="font-mono font-semibold">
                        {selectedStudent.privacy.denied_modules.join(', ')}
                      </span>
                      ，以下对应字段已脱敏隐藏。
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border">
                    <div className="text-slate-500">加权 GPA</div>
                    <div className="text-lg font-bold mt-0.5">
                      {selectedStudent.wide_profile?.gpa !== null
                        ? selectedStudent.wide_profile.gpa
                        : '🔒 未授权查看'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border">
                    <div className="text-slate-500">联系电话 / 邮箱</div>
                    <div className="font-mono mt-1 text-slate-700">{selectedStudent.student.phone}</div>
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700 mb-1.5">已授权可见认证标签</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedStudent.tags || []).length > 0 ? (
                      selectedStudent.tags
                        .filter((t: any) => t.review_status === 'APPROVED')
                        .map((t: any) => (
                          <span key={t.student_tag_id} className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {t.tag_name} Lv.{t.proficiency}
                          </span>
                        ))
                    ) : (
                      <span className="text-slate-400">未授权或暂无</span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700 mb-1.5">科研经历（{selectedStudent.research.length} 项）</div>
                  {selectedStudent.privacy.permissions.RESEARCH ? (
                    selectedStudent.research.map((r: any) => (
                      <div key={r.res_rec_id} className="p-2.5 rounded bg-emerald-50 border border-emerald-200 mb-1.5">
                        <div className="font-semibold text-emerald-900">{r.project_title}</div>
                        <div className="text-emerald-700">产出：{r.output_title || '进行中'}</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-amber-700">🔒 科研模块未授权</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'projects' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">我发布的科研课题</h3>
            <div className="space-y-3">
              {(overview?.projects || []).map((p: any) => (
                <div key={p.project_id} className="p-4 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">{p.title}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                      {p.status} ({p.current_students}/{p.max_students})
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5">{p.summary}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(p.required_tags_json || []).map((t: string) => (
                      <span key={t} className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 h-fit">
            <h3 className="text-sm font-bold text-slate-800 mb-1 flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4 text-emerald-700" /> 发布新科研课题（自动触发全班推荐重算）
            </h3>
            <form onSubmit={handlePublishProject} className="space-y-3 mt-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 mb-1">课题编号</label>
                  <input value={projCode} onChange={(e) => setProjCode(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg" required />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">课题类型</label>
                  <select value={projType} onChange={(e) => setProjType(e.target.value as any)} className="w-full px-2.5 py-1.5 border rounded-lg">
                    <option value="NSFC">国自然项目 (NSFC)</option>
                    <option value="KEY_LAB">重点实验室课题</option>
                    <option value="ENTERPRISE">校企联合课题</option>
                    <option value="UNDERGRAD_INNOVATION">本科科研创新</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">课题名称</label>
                <input value={projTitle} onChange={(e) => setProjTitle(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg" placeholder="如：面向端侧芯片的稀疏注意力加速引擎" required />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">建议最低 GPA ({projMinGpa})</label>
                <input type="number" step="0.05" min="2.0" max="4.0" value={projMinGpa} onChange={(e) => setProjMinGpa(Number(e.target.value))} className="w-full px-2.5 py-1.5 border rounded-lg" />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">所需核心标签（多选）</label>
                <div className="max-h-32 overflow-y-auto border rounded-lg p-2 grid grid-cols-2 gap-1.5">
                  {catalog.map((t) => (
                    <label key={t.tag_id} className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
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
                <label className="block text-slate-600 mb-1">研究目标简介</label>
                <textarea rows={3} value={projSummary} onChange={(e) => setProjSummary(e.target.value)} className="w-full px-2.5 py-1.5 border rounded-lg" required />
              </div>
              <button type="submit" disabled={busy} className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg">
                发布课题并刷新推荐打分
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-800 mb-3">待审核学生科研与技能标签队列</h3>
          {pendingReviews.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">当前暂无待审核标签。</div>
          ) : (
            <div className="space-y-3">
              {pendingReviews.map((item) => (
                <div key={item.student_tag_id} className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs">
                    <div className="font-bold text-slate-900 text-sm">
                      {item.student_name} ({item.student_no}) → [{item.category_name}] {item.tag_name} (自评 Lv.{item.proficiency})
                    </div>
                    <div className="text-slate-600 mt-1">佐证材料：{item.evidence_text}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      disabled={busy}
                      onClick={() => handleReview(item.student_tag_id, 'APPROVED')}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                    >
                      通过并刷新宽表
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => handleReview(item.student_tag_id, 'REJECTED')}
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
      )}
    </div>
  );
}

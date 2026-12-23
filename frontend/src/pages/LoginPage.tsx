import { useEffect, useState } from 'react';
import { Database, GraduationCap, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { apiRequest, setToken } from '../api';
import type { AuthUser, DemoAccount } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser) => void;
}

const ROLE_META: Record<string, { label: string; color: string }> = {
  STUDENT: { label: '学生', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  MENTOR: { label: '教师/导师', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  ADMIN: { label: '学业中心管理员', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
};

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [username, setUsername] = useState('stu_lin');
  const [password, setPassword] = useState('Ieee2026!');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.accounts))
      .catch(() => {});
  }, []);

  async function doLogin(u: string, p: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ access_token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: u, password: p }),
      });
      setToken(res.access_token);
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || '登录失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-ieee-900 to-slate-900 flex items-center justify-center p-6">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Hero Panel */}
        <div className="lg:col-span-7 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-8 text-white flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-300/30 text-blue-100 text-xs font-medium mb-6">
              <Database className="w-3.5 h-3.5" />
              数据库课程设计 Lab 04 · 选题 12 · MySQL 8.0
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-3">
              IEEE 荣誉班学生画像与科研推荐系统
            </h1>
            <p className="text-blue-100/80 text-sm leading-relaxed mb-8">
              面向拔尖创新人才培养的数据驱动平台：基于 23 实体规范化关系模型与物理画像宽表，实现四维标签治理审核、多期成长快照对比、可解释导师/课题/竞赛推荐打分以及数据库级细粒度隐私授权脱敏。
            </p>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white/10 rounded-xl p-3.5 border border-white/10">
                <div className="flex items-center gap-1.5 font-semibold text-blue-200 mb-1">
                  <Sparkles className="w-4 h-4" /> 画像宽表 & 快照对比
                </div>
                <p className="text-blue-100/75">MySQL 存储过程物化刷新 + 实时视图核对 + 跨学期 ECharts 雷达成长轨迹</p>
              </div>
              <div className="bg-white/10 rounded-xl p-3.5 border border-white/10">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-200 mb-1">
                  <GraduationCap className="w-4 h-4" /> 可解释推荐打分引擎
                </div>
                <p className="text-blue-100/75">动态调权四因子模型 + 标签匹配函数 + 点击/收藏/屏蔽反馈闭环触发器</p>
              </div>
              <div className="bg-white/10 rounded-xl p-3.5 border border-white/10">
                <div className="flex items-center gap-1.5 font-semibold text-amber-200 mb-1">
                  <ShieldCheck className="w-4 h-4" /> 数据库级隐私授权
                </div>
                <p className="text-blue-100/75">按模块 × 受众 × 有效期细粒度控制，导师视角实时脱敏并记录访问审计日志</p>
              </div>
              <div className="bg-white/10 rounded-xl p-3.5 border border-white/10">
                <div className="flex items-center gap-1.5 font-semibold text-purple-200 mb-1">
                  <UserCheck className="w-4 h-4" /> 23 实体 · 答辩观测台
                </div>
                <p className="text-blue-100/75">4 视图 · 6 非主外键索引(EXPLAIN 验证) · 4 触发器 · 5 存储过程/函数</p>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-blue-200/70">
            <span>三类角色：学业中心管理员 · 学生 · 教师/导师</span>
            <span>统一演示密码：Ieee2026!</span>
          </div>
        </div>

        {/* Right Login Card */}
        <div className="lg:col-span-5 bg-white rounded-2xl shadow-2xl p-7 flex flex-col justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-1">账号登录</h2>
            <p className="text-xs text-slate-500 mb-5">输入账号密码，或点击下方快捷角色一键体验</p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                doLogin(username, password);
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">用户名</label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-ieee-600"
                  placeholder="如 stu_lin / mentor_chen / admin"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">密码</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-ieee-600"
                />
              </div>
              {error && (
                <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-ieee-700 hover:bg-ieee-800 text-white text-sm font-semibold rounded-lg transition disabled:opacity-60"
              >
                {loading ? '正在验证 MySQL 账号...' : '登 录 系 统'}
              </button>
            </form>

            <div className="mt-6">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
                快捷答辩演示账号（一键登录）
              </div>
              <div className="grid grid-cols-1 gap-2">
                {demoAccounts.map((acc) => {
                  const meta = ROLE_META[acc.role] || { label: acc.role, color: 'bg-slate-100 text-slate-700' };
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setUsername(acc.username);
                        setPassword('Ieee2026!');
                        doLogin(acc.username, 'Ieee2026!');
                      }}
                      className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 hover:border-ieee-600 hover:bg-ieee-50/50 transition text-left"
                    >
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          {acc.display_name}{' '}
                          <span className="text-xs font-mono text-slate-400">({acc.username})</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{acc.org_label}</div>
                      </div>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${meta.color}`}>
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

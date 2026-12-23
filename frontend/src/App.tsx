import { useEffect, useState } from 'react';
import { Database, LogOut } from 'lucide-react';
import { apiRequest, getToken, setToken } from './api';
import { AdminDashboard } from './pages/AdminDashboard';
import { LoginPage } from './pages/LoginPage';
import { MentorDashboard } from './pages/MentorDashboard';
import { StudentDashboard } from './pages/StudentDashboard';
import type { AuthUser } from './types';

const ROLE_TITLE: Record<string, string> = {
  STUDENT: '学生工作台',
  MENTOR: '教师/导师工作台',
  ADMIN: '学业中心管理台',
};

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setChecking(false);
      return;
    }
    apiRequest<{ user: AuthUser }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setToken(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        正在连接 IEEE 荣誉班数据库服务...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={setUser} />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-ieee-900 text-white shadow-md sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-300/30 flex items-center justify-center">
              <Database className="w-4 h-4 text-blue-200" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight">IEEE 荣誉班学生画像与科研推荐系统</div>
              <div className="text-[11px] text-blue-200/80">
                Lab 04 · 选题 12 · {ROLE_TITLE[user.role]}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold">{user.display_name}</div>
              <div className="text-[11px] text-blue-200/80 font-mono">
                {user.student_no || user.employee_no || user.staff_no || user.username}
              </div>
            </div>
            <button
              onClick={() => {
                setToken(null);
                setUser(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              切换角色 / 退出
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {user.role === 'STUDENT' && <StudentDashboard user={user} />}
        {user.role === 'MENTOR' && <MentorDashboard user={user} />}
        {user.role === 'ADMIN' && <AdminDashboard />}
      </main>
    </div>
  );
}

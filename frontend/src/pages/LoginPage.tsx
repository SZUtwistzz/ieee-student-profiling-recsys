import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { apiRequest, setToken } from '../api';
import type { AuthUser, DemoAccount } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser) => void;
}

const ROLE_LABEL: Record<string, string> = {
  STUDENT: '学生',
  MENTOR: '导师',
  ADMIN: '学业中心',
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
      setError(err.message || '账号或密码不正确');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-parchment flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-[420px]">
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 mb-4">
            <span className="w-2.5 h-2.5 rounded-full bg-clay" />
            <span className="text-[12px] tracking-[0.08em] uppercase text-ink-secondary font-medium">
              IEEE Honors Class
            </span>
          </div>
          <h1 className="font-serif text-[32px] font-semibold tracking-[-0.025em] text-ink leading-tight">
            学生画像与科研推荐
          </h1>
        </div>

        {/* Minimal Editorial Card */}
        <div className="bg-ivory border border-line rounded-2xl p-7 shadow-hairline">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(username, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[12.5px] font-medium text-ink-secondary mb-1.5">
                用户名
              </label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className="w-full px-3.5 py-2.5 text-[14px] bg-parchment border border-line rounded-lg text-ink placeholder:text-ink-muted focus:bg-ivory focus:border-clay transition-colors duration-150"
                placeholder="输入学号或工号"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-medium text-ink-secondary mb-1.5">
                密码
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full px-3.5 py-2.5 text-[14px] bg-parchment border border-line rounded-lg text-ink focus:bg-ivory focus:border-clay transition-colors duration-150"
              />
            </div>

            {error && (
              <div className="text-[12.5px] text-rust bg-rust-soft border border-rust-border rounded-lg px-3.5 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-ink hover:bg-ink/90 text-parchment text-[14px] font-medium rounded-lg transition-colors duration-150 ease-editorial flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? '正在登录...' : '登录'}</span>
              {!loading && <ArrowRight className="w-4 h-4 stroke-[1.6]" />}
            </button>
          </form>

          {/* Compact Quick-Switch Strip */}
          {demoAccounts.length > 0 && (
            <div className="mt-7 pt-6 border-t border-line">
              <div className="text-[12px] text-ink-muted mb-3">快捷切换体验身份</div>
              <div className="grid grid-cols-2 gap-2">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setUsername(acc.username);
                      setPassword('Ieee2026!');
                      doLogin(acc.username, 'Ieee2026!');
                    }}
                    className="group flex items-center justify-between px-3 py-2 rounded-lg bg-parchment hover:bg-oat border border-line hover:border-line-strong transition-colors duration-150 text-left"
                  >
                    <span className="text-[13px] font-medium text-ink truncate">
                      {acc.display_name.replace(/\(.*\)/, '').trim()}
                    </span>
                    <span className="text-[11px] text-ink-muted group-hover:text-clay transition-colors shrink-0 ml-1">
                      {ROLE_LABEL[acc.role] || acc.role}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

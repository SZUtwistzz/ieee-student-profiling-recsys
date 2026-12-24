import { useState } from 'react';
import { send, setToken } from '../api';
import { arrive } from '../lib/address';
import { personName } from '../lib/format';
import { useApi } from '../lib/store';
import { Button, Failed, Field, Problem, Title, useAction } from '../components/ui';
import type { AuthUser, DemoAccount } from '../types';

const DEMO_PASSWORD = 'Ieee2026!';
const ROLES: { role: DemoAccount['role']; title: string; does: string }[] = [
  { role: 'STUDENT', title: '学生', does: '看画像和推荐，申报标签，决定谁能看' },
  { role: 'MENTOR', title: '导师', does: '找候选学生，发布课题，审核标签' },
  { role: 'ADMIN', title: '学业中心', does: '看供需图谱，审核标签，调整推荐权重' },
];

export function LoginPage({ expired, onSignedIn }: { expired: boolean; onSignedIn: (user: AuthUser) => void }) {
  const demo = useApi<{ accounts: DemoAccount[] }>('/api/auth/demo-accounts');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const signIn = useAction(async (name: string, secret: string) => {
    const res = await send<{ access_token: string; user: AuthUser }>('POST', '/api/auth/login', {
      username: name,
      password: secret,
    });
    setToken(res.access_token);
    arrive();
    onSignedIn(res.user);
  });

  return (
    <main className="mx-auto grid min-h-dvh max-w-[1040px] content-center gap-x-20 gap-y-12 px-4 py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:px-10">
      <div>
        <Title page="登录">学生画像与科研推荐</Title>
        <p className="mt-3 max-w-[30em] text-ink-2">
          把 IEEE 荣誉班每名学生的成绩、技能、竞赛和科研记录汇成一份画像，再据此推荐导师、课题和竞赛。学生自己决定谁能看到什么。
        </p>
        <form
          className="mt-8 max-w-[360px] space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void signIn.run(username.trim(), password);
          }}
        >
          {expired && !signIn.error && <Problem>登录已经过期，请重新登录。</Problem>}
          {signIn.error && <Problem>{signIn.error}</Problem>}
          <Field label="用户名">
            {(control) => (
              <input
                {...control}
                className="field"
                autoComplete="username"
                autoCapitalize="none"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            )}
          </Field>
          <Field label="密码">
            {(control) => (
              <input
                {...control}
                type="password"
                className="field"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" look="main" busy={signIn.busy}>
            {signIn.busy ? '正在登录' : '登录'}
          </Button>
        </form>
      </div>

      <section aria-labelledby="demo" className="border-t border-line-2 pt-4 md:border-t-0 md:pt-2">
        <h2 id="demo" className="text-20">
          用演示账号进入
        </h2>
        {demo.error && !demo.data ? (
          <div className="mt-4">
            <Failed what="演示账号" why={demo.error} retry={demo.retry} />
          </div>
        ) : (
          ROLES.map(({ role, title, does }) => (
            <div key={role} className="mt-5">
              <p className="text-13 text-ink-2">
                {title}：{does}
              </p>
              <ul className="mt-1 border-t border-line">
                {(demo.data?.accounts.filter((a) => a.role === role) ?? [undefined]).map((a, i) => (
                  <li key={a?.username ?? i} className="border-b border-line">
                    {a ? (
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-center justify-between gap-4 text-left transition-colors hover:bg-linen"
                        onClick={() => void signIn.run(a.username, DEMO_PASSWORD)}
                      >
                        <span>{personName(a.display_name)}</span>
                        <span className="text-13 text-ink-3">{a.org_label}</span>
                      </button>
                    ) : (
                      <div className="flex min-h-11 items-center">
                        <div className="bone h-4 w-24" />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </main>
  );
}

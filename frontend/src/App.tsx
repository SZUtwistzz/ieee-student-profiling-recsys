import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { apiRequest, because, getToken, setToken, SIGNED_OUT } from './api';
import { Guard } from './components/Guard';
import { Bones, BoneRows, Failed } from './components/ui';
import { go } from './lib/address';
import { forget } from './lib/store';
import { LoginPage } from './pages/LoginPage';
import type { AuthUser } from './types';

// Each role downloads only its own pages, and only after signing in.
const HOME = {
  STUDENT: lazy(() => import('./pages/StudentDashboard')),
  MENTOR: lazy(() => import('./pages/MentorDashboard')),
  ADMIN: lazy(() => import('./pages/AdminDashboard')),
};

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(() => getToken() !== null);
  const [problem, setProblem] = useState<string>();
  const [expired, setExpired] = useState(false);

  const signOut = useCallback((why: 'expired' | 'chosen') => {
    // The page goes first: it may still have a decision to write in this account's name.
    flushSync(() => {
      setUser(null);
      setChecking(false);
      setExpired(why === 'expired');
    });
    setToken(null);
    forget();
    if (why === 'chosen') go('/', 'replace');
  }, []);

  const resume = useCallback(() => {
    setProblem(undefined);
    apiRequest<{ user: AuthUser }>('/api/auth/me').then(
      (res) => {
        setUser(res.user);
        setChecking(false);
      },
      (e) => getToken() && setProblem(because(e))
    );
  }, []);

  useEffect(() => {
    const onSignedOut = () => signOut('expired');
    window.addEventListener(SIGNED_OUT, onSignedOut);
    if (getToken()) resume();
    return () => window.removeEventListener(SIGNED_OUT, onSignedOut);
  }, [resume, signOut]);

  if (checking)
    return problem ? (
      <div className="mx-auto max-w-[560px] px-4 pt-[20vh]">
        <Failed what="登录状态" why={problem} retry={resume} />
      </div>
    ) : (
      <Waiting />
    );
  if (!user)
    return (
      <LoginPage
        expired={expired}
        onSignedIn={(signedIn) => {
          setExpired(false);
          setUser(signedIn);
        }}
      />
    );

  const Home = HOME[user.role];
  return (
    <Guard key={user.user_id}>
      <Suspense fallback={<Waiting />}>
        <Home user={user} onSwitch={() => signOut('chosen')} />
      </Suspense>
    </Guard>
  );
}

/** The outline of a page: the navigation, a title and some rows. */
const Waiting = () => (
  <div className="md:grid md:grid-cols-[80px_minmax(0,1fr)]">
    <div className="h-14 border-b border-line bg-linen md:h-dvh md:border-b-0 md:border-r" />
    <div className="px-4 pt-5 md:px-10 md:pt-7">
      <Bones>
        <div className="bone mb-8 h-10 w-2/3 max-w-[520px]" />
        <BoneRows rows={6} height={64} />
      </Bones>
    </div>
  </div>
);

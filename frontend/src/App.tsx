import { useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from './api';
import { AdminDashboard } from './pages/AdminDashboard';
import { LoginPage } from './pages/LoginPage';
import { MentorDashboard } from './pages/MentorDashboard';
import { StudentDashboard } from './pages/StudentDashboard';
import type { AuthUser } from './types';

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

  function handleLogout() {
    setToken(null);
    setUser(null);
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-parchment flex items-center justify-center text-[13.5px] text-ink-muted">
        正在载入...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={setUser} />;
  }

  if (user.role === 'STUDENT') {
    return <StudentDashboard user={user} onLogout={handleLogout} />;
  }
  if (user.role === 'MENTOR') {
    return <MentorDashboard user={user} onLogout={handleLogout} />;
  }
  return <AdminDashboard user={user} onLogout={handleLogout} />;
}

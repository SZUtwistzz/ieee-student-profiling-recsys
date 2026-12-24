import { useEffect, type ReactNode } from 'react';
import { X, type LucideIcon } from 'lucide-react';
import { go, useAddress } from '../lib/address';
import { personName } from '../lib/format';
import { closeNotice, useNotices } from '../lib/notices';
import type { AuthUser } from '../types';
import { Guard } from './Guard';
import { Button, cx, Link } from './ui';

export interface Page {
  path: string;
  label: string;
  icon: LucideIcon;
  /** How many things wait there. */
  waiting?: number;
  view: ReactNode;
}
export interface RoleProps {
  user: AuthUser;
  onSwitch: () => void;
}

/** Navigation on the left, at the bottom on a phone. An address that is not one of this role's pages opens the first. */
export function Shell({ user, onSwitch, pages }: RoleProps & { pages: Page[] }) {
  const { path } = useAddress();
  const current = pages.find((p) => p.path === path) ?? pages[0];
  useEffect(() => {
    if (current.path !== path) go(current.path, 'replace');
  }, [current.path, path]);

  return (
    <div className="md:grid md:grid-cols-[80px_minmax(0,1fr)]">
      <a
        href="#main"
        className="btn absolute left-4 top-3 z-30 -translate-y-20 focus:translate-y-0"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>('main h1')?.focus();
        }}
      >
        跳到正文
      </a>
      <header className="flex items-center justify-between gap-3 border-b border-line bg-linen px-4 py-1.5 md:sticky md:top-0 md:h-dvh md:flex-col md:justify-start md:border-b-0 md:border-r md:px-0 md:py-6">
        <i className="h-2.5 w-2.5 rounded-full bg-[--clay-spot]" />
        <nav
          aria-label="页面"
          className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line-2 bg-linen pb-[env(safe-area-inset-bottom)] md:static md:mt-5 md:w-full md:flex-col md:gap-2 md:border-0 md:pb-0"
        >
          {pages.map(({ path: to, label, icon: Icon, waiting }) => (
            <Link
              key={to}
              to={to}
              aria-current={current.path === to ? 'page' : undefined}
              className={cx(
                'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 border-t-2 text-12 transition-colors md:min-h-16 md:border-l-2 md:border-t-0 md:pr-0.5',
                current.path === to
                  ? 'border-clay font-medium text-ink'
                  : 'border-transparent text-ink-2 hover:text-ink'
              )}
            >
              <span className="relative">
                <Icon size={20} strokeWidth={1.5} />
                {waiting ? (
                  <b className="absolute -top-1.5 left-full ml-0.5 font-medium text-clay-text">
                    {waiting}
                    <span className="sr-only">项待处理，</span>
                  </b>
                ) : null}
              </span>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 text-12 md:mt-auto md:flex-col md:gap-0">
          <span className="text-13 md:px-1.5 md:text-center md:text-12">{personName(user.display_name)}</span>
          <Button look="quiet" className="!px-2 !text-12" onClick={onSwitch}>
            切换账号
          </Button>
        </div>
      </header>
      <main id="main" className="min-w-0 px-4 pb-28 pt-5 md:px-10 md:pb-16 md:pt-7">
        <Guard key={current.path}>{current.view}</Guard>
      </main>
      <Notices />
    </div>
  );
}

function Notices() {
  const notices = useNotices();
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-20 z-20 flex flex-col items-end gap-2 md:bottom-6 md:left-auto md:right-6">
      {notices.map(({ id, text, bad }) => (
        <div
          key={id}
          role={bad ? 'alert' : 'status'}
          className={cx(
            'pointer-events-auto flex max-w-[420px] items-center gap-2 rounded border bg-white py-1 pl-4 pr-1 shadow-float',
            bad ? 'border-bad' : 'border-line-2'
          )}
        >
          <span className="py-1">{text}</span>
          <Button look="quiet" aria-label="关闭这条消息" onClick={() => closeNotice(id)}>
            <X size={16} strokeWidth={1.5} />
          </Button>
        </div>
      ))}
    </div>
  );
}

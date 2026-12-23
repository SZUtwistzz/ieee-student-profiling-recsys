import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, X } from 'lucide-react';
import type { AuthUser } from '../types';

export interface NavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface AppShellProps {
  user: AuthUser;
  roleLabel: string;
  navItems: NavItem[];
  activeKey: string;
  onSelectNav: (key: string) => void;
  onLogout: () => void;
  toast: string | null;
  onDismissToast: () => void;
  children: ReactNode;
}

export function AppShell({
  user,
  roleLabel,
  navItems,
  activeKey,
  onSelectNav,
  onLogout,
  toast,
  onDismissToast,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-parchment text-ink flex flex-col md:flex-row">
      {/* Quiet Left Rail */}
      <aside className="w-full md:w-60 shrink-0 bg-linen border-b md:border-b-0 md:border-r border-line flex flex-col justify-between md:sticky md:top-0 md:h-screen">
        <div className="p-5">
          <div className="flex items-center gap-2.5 px-2 mb-8">
            <span className="w-2.5 h-2.5 rounded-full bg-clay shrink-0" />
            <span className="font-serif text-[17px] font-semibold tracking-[-0.02em] text-ink">
              IEEE 科研画像
            </span>
          </div>

          <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
            {navItems.map(({ key, label, icon: Icon, badge }) => {
              const active = key === activeKey;
              return (
                <button
                  key={key}
                  onClick={() => onSelectNav(key)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13.5px] transition-colors duration-150 ease-editorial whitespace-nowrap ${
                    active
                      ? 'bg-ivory text-ink font-medium border border-line shadow-hairline'
                      : 'text-ink-secondary hover:text-ink hover:bg-oat/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 stroke-[1.6] ${active ? 'text-clay' : 'text-ink-muted'}`} />
                    {label}
                  </span>
                  {typeof badge === 'number' && badge > 0 && (
                    <span className="text-[11px] tabular-nums px-1.5 py-0.5 rounded-full bg-clay-soft text-clay font-medium">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-line flex items-center justify-between gap-2">
          <div className="min-w-0 px-1">
            <div className="text-[13px] font-medium text-ink truncate">{user.display_name}</div>
            <div className="text-[11.5px] text-ink-muted truncate">{roleLabel}</div>
          </div>
          <button
            onClick={onLogout}
            title="切换账号"
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-oat transition-colors duration-150 ease-editorial"
          >
            <LogOut className="w-4 h-4 stroke-[1.6]" />
          </button>
        </div>
      </aside>

      {/* Main Editorial Content Stream */}
      <main className="flex-1 min-w-0">
        <div className="max-w-[1040px] mx-auto px-6 sm:px-10 py-8 sm:py-10 animate-fade-in">
          {children}
        </div>
      </main>

      {/* Subtle Bottom-Right Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-ink text-parchment text-[13px] px-4 py-2.5 rounded-lg shadow-toast flex items-center gap-3 animate-fade-in"
        >
          <span>{toast}</span>
          <button
            onClick={onDismissToast}
            className="text-ink-muted hover:text-parchment transition-colors"
            aria-label="关闭提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

interface ToggleSwitchProps {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  label: string;
}

export function ToggleSwitch({ checked, disabled, onChange, label }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-150 ease-editorial disabled:opacity-50 ${
        checked ? 'bg-clay' : 'bg-line-strong'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-ivory shadow-hairline transition-transform duration-150 ease-editorial mt-0.5 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

interface SlideDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function SlideDrawer({ open, title, subtitle, onClose, children }: SlideDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  // Rendered on <body>: a transformed ancestor would become the containing block for position: fixed.
  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-ink/25 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-xl bg-parchment h-full border-l border-line shadow-drawer flex flex-col animate-slide-right">
        <div className="px-6 py-5 border-b border-line bg-ivory flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-ink tracking-[-0.015em]">{title}</h3>
            {subtitle && <p className="text-[13px] text-ink-secondary mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-oat transition-colors"
            aria-label="关闭抽屉"
          >
            <X className="w-4 h-4 stroke-[1.6]" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function StatusDot({
  tone,
  label,
}: {
  tone: 'sage' | 'ochre' | 'rust' | 'neutral' | 'clay';
  label: string;
}) {
  const dotClass: Record<string, string> = {
    sage: 'bg-sage',
    ochre: 'bg-ochre',
    rust: 'bg-rust',
    clay: 'bg-clay',
    neutral: 'bg-ink-muted',
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-secondary font-medium whitespace-nowrap shrink-0">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass[tone]}`} />
      {label}
    </span>
  );
}

export function SkeletonBlock({ className = 'h-24 w-full' }: { className?: string }) {
  return <div className={`rounded-xl bg-oat/80 animate-pulse ${className}`} />;
}

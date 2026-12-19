'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bot,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Radar,
  ScrollText,
  Shield,
  Terminal,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { logout } from '@/lib/api';
import { cn } from '@/lib/cn';

interface ShellUser {
  username: string;
  role: string;
  full_name?: string | null;
}

const NAV_ITEMS = [
  { href: '/', label: '仪表盘', icon: LayoutDashboard },
  { href: '/agent', label: 'Agent', icon: Bot },
  { href: '/chat', label: '聊天', icon: MessageSquare },
  { href: '/log-analysis', label: '日志', icon: ScrollText },
  { href: '/report-generation', label: '报告', icon: FileText },
  { href: '/threat-intel-agent', label: '情报', icon: Radar },
  { href: '/security-tools', label: '工具', icon: Wrench },
  { href: '/toolbox', label: 'CTF', icon: Terminal },
  { href: '/team', label: '协作', icon: Users },
];

function readStoredUser(): ShellUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem('user');
    return raw ? (JSON.parse(raw) as ShellUser) : null;
  } catch {
    return null;
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setUser(readStoredUser());
  }, []);

  const handleLogout = async () => {
    await logout();
    window.localStorage.removeItem('user');
    window.localStorage.removeItem('token');
    router.push('/login');
  };

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-ink-900/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1500px] items-center gap-3 px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-accent/35 bg-accent/10 shadow-glow">
              <Shield className="h-5 w-5 text-accent" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold">安网智鉴 <span className="text-accent">SEC-LLM</span></span>
              <span className="block text-[9px] tracking-[0.2em] text-slate-500">AI 网络安全协作平台</span>
            </span>
          </Link>

          <nav className="ml-6 hidden flex-1 items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors',
                    active ? 'bg-accent/10 text-accent-dim' : 'text-slate-400 hover:bg-ink-800 hover:text-slate-100'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                  {active ? (
                    <span className="absolute inset-x-3 bottom-0.5 h-px bg-accent shadow-glow" />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-strong text-xs font-bold text-ink-950">
                {(user?.full_name || user?.username || 'U').slice(0, 1).toUpperCase()}
              </span>
              <span className="text-sm text-slate-300">{user?.full_name || user?.username || '未登录'}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="退出登录"
              className="hidden rounded-lg p-2 text-slate-400 transition-colors hover:bg-danger/10 hover:text-danger-dim sm:block"
            >
              <LogOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="rounded-lg p-2 text-slate-300 hover:bg-ink-800 lg:hidden"
              aria-label="菜单"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <nav className="border-t border-line px-4 py-2 lg:hidden">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-3 py-2 text-sm',
                    active ? 'bg-accent/10 text-accent-dim' : 'text-slate-400 hover:bg-ink-800'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-6 md:px-6">{children}</main>
    </div>
  );
}

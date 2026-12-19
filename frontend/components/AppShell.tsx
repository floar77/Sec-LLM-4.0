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
import { Badge } from '@/components/ui/Badge';

interface ShellUser {
  username: string;
  role: string;
  full_name?: string | null;
}

const NAV_ITEMS = [
  { href: '/', label: '仪表盘', icon: LayoutDashboard },
  { href: '/agent', label: 'Agent 控制台', icon: Bot },
  { href: '/chat', label: '智能聊天', icon: MessageSquare },
  { href: '/log-analysis', label: '日志分析', icon: ScrollText },
  { href: '/report-generation', label: '报告生成', icon: FileText },
  { href: '/threat-intel-agent', label: '威胁情报', icon: Radar },
  { href: '/security-tools', label: '安全工具', icon: Wrench },
  { href: '/toolbox', label: 'CTF 工具箱', icon: Terminal },
  { href: '/team', label: '团队协作', icon: Users },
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

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/30 bg-accent/10">
        <Shield className="h-5 w-5 text-accent" />
      </span>
      <div className="leading-tight">
        <div className="text-sm font-bold text-slate-100">安网智鉴</div>
        <div className="text-[11px] tracking-widest text-slate-400">SEC-LLM</div>
      </div>
    </div>
  );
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

  const nav = (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-accent/10 text-accent-dim shadow-[inset_0_0_0_1px_rgba(34,211,238,0.2)]'
                : 'text-slate-400 hover:bg-ink-800 hover:text-slate-100'
            )}
          >
            <Icon className={cn('h-4 w-4', active ? 'text-accent' : 'text-slate-500 group-hover:text-slate-300')} />
            <span className="flex-1">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-4 py-4">
        <Brand />
      </div>
      {nav}
      <div className="border-t border-line p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-750 text-sm font-bold text-accent-dim">
            {(user?.full_name || user?.username || 'U').slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-slate-100">
              {user?.full_name || user?.username || '未登录'}
            </div>
            <div className="flex items-center gap-1.5">
              <Badge tone={user?.role === 'admin' ? 'accent' : 'neutral'}>
                {user?.role === 'admin' ? '管理员' : '成员'}
              </Badge>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="退出登录"
            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-danger/10 hover:text-danger-dim"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ink-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line bg-ink-900 lg:block">
        {sidebar}
      </aside>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-ink-950/80 px-4 backdrop-blur lg:hidden">
          <Brand />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-md p-2 text-slate-300 hover:bg-ink-800"
            aria-label="切换菜单"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        {mobileOpen ? (
          <div className="fixed inset-0 z-20 lg:hidden">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-64 border-r border-line bg-ink-900">
              {sidebar}
            </div>
          </div>
        ) : null}

        <main className="min-h-screen p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

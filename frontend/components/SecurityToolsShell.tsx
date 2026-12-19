'use client';

import { type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, Code2, FileSearch, MailWarning, Wrench } from 'lucide-react';
import LLMProviderToggle from '@/components/LLMProviderToggle';
import { AppShell } from '@/components/AppShell';
import { cn } from '@/lib/cn';

type ToolKey = 'hub' | 'phishing' | 'code-audit' | 'rule-generator' | 'report-explainer';

interface SecurityToolsShellProps {
  title: string;
  subtitle: string;
  activeTool: ToolKey;
  children: ReactNode;
}

const toolTabs: Array<{ key: ToolKey; label: string; path: string; icon: ReactNode }> = [
  { key: 'hub', label: '工具箱首页', path: '/security-tools', icon: <Wrench className="h-3.5 w-3.5" /> },
  { key: 'phishing', label: '钓鱼邮件鉴定', path: '/security-tools/phishing-analyzer', icon: <MailWarning className="h-3.5 w-3.5" /> },
  { key: 'code-audit', label: '源码漏洞审计', path: '/security-tools/code-vulnerability-scanner', icon: <Code2 className="h-3.5 w-3.5" /> },
  { key: 'rule-generator', label: '蓝队规则生成', path: '/security-tools/rule-generator', icon: <ClipboardList className="h-3.5 w-3.5" /> },
  { key: 'report-explainer', label: '扫描报告解析', path: '/security-tools/report-explainer', icon: <FileSearch className="h-3.5 w-3.5" /> },
];

export default function SecurityToolsShell({
  title,
  subtitle,
  activeTool,
  children,
}: SecurityToolsShellProps) {
  const router = useRouter();

  const handleAuthExpired = () => {
    window.localStorage.removeItem('token');
    window.localStorage.removeItem('user');
    router.push('/login');
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-slate-400">
              <Wrench className="h-4 w-4" />
              <span className="text-xs">安全工具</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-100">{title}</h1>
            <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
          </div>
          <LLMProviderToggle onAuthExpired={handleAuthExpired} />
        </header>

        <div className="flex flex-wrap gap-2">
          {toolTabs.map((tool) => (
            <button
              key={tool.key}
              type="button"
              onClick={() => router.push(tool.path)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors',
                activeTool === tool.key
                  ? 'border-accent/40 bg-accent/10 text-accent-dim'
                  : 'border-line bg-ink-900 text-slate-400 hover:text-slate-100'
              )}
            >
              {tool.icon}
              {tool.label}
            </button>
          ))}
        </div>

        {children}
      </div>
    </AppShell>
  );
}

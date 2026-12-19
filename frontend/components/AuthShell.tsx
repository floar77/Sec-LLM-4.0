'use client';

import { Shield } from 'lucide-react';

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-6 py-12">
      <div className="pointer-events-none absolute left-1/2 top-24 h-72 w-72 -translate-x-1/2 rounded-full bg-accent/10 blur-[90px]" />

      <div className="relative z-10 w-full max-w-md">
        <div className="relative overflow-hidden rounded-2xl border border-line bg-ink-900/70 p-8 shadow-panel backdrop-blur-xl">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/70 to-transparent" />

          <div className="mb-7 flex flex-col items-center gap-3 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/35 bg-accent/10 shadow-glow">
              <Shield className="h-7 w-7 text-accent" />
            </span>
            <div>
              <div className="text-xl font-bold tracking-wide">
                安网智鉴 <span className="text-accent">SEC-LLM</span>
              </div>
              <div className="mt-1 text-[11px] tracking-[0.3em] text-slate-500">
                AI 网络安全协作平台
              </div>
            </div>
          </div>

          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>

          <div className="mt-7">{children}</div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          引擎 <span className="text-ok">●</span> 正常 · 沙箱 Docker 已就绪 · SEC-LLM 4.0
        </p>
      </div>
    </div>
  );
}

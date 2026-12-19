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
    <div className="flex min-h-screen bg-ink-950">
      <div className="relative hidden w-1/2 overflow-hidden border-r border-line lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(34,211,238,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(14,165,233,0.1),transparent_55%)]" />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(103,232,249,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(103,232,249,0.8) 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />
        <div className="relative z-10 flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent/30 bg-accent/10">
              <Shield className="h-5 w-5 text-accent" />
            </span>
            <div className="leading-tight">
              <div className="text-lg font-bold text-white">安网智鉴</div>
              <div className="text-xs tracking-widest text-slate-400">SEC-LLM</div>
            </div>
          </div>

          <div>
            <h1 className="mb-4 max-w-md text-4xl font-bold leading-tight text-white">
              AI 驱动的网络安全 Agent 协作平台
            </h1>
            <p className="max-w-md text-base leading-relaxed text-slate-300">
              自主编排多智能体执行安全测试，沉淀可验证的证据链，让团队在同一个工作台完成
              侦察、扫描、分析与报告。
            </p>
          </div>

          <div className="text-xs text-slate-500">
            © 2026 安网智鉴—Sec-LLM 平台 · 仅供授权测试使用
          </div>
        </div>
      </div>

      <div className="flex w-full items-center justify-center px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/30 bg-accent/10">
              <Shield className="h-5 w-5 text-accent" />
            </span>
            <span className="text-sm font-bold text-slate-100">安网智鉴 · SEC-LLM</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-100">{title}</h2>
          <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

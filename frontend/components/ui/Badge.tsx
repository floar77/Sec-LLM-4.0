import * as React from 'react';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger' | 'info';

const tones: Record<Tone, string> = {
  neutral: 'bg-ink-750 text-slate-300 border-line',
  accent: 'bg-accent/10 text-accent-dim border-accent/30',
  ok: 'bg-ok/10 text-ok-dim border-ok/30',
  warn: 'bg-warn/10 text-warn-dim border-warn/30',
  danger: 'bg-danger/10 text-danger-dim border-danger/30',
  info: 'bg-severity-info/10 text-severity-info border-severity-info/30',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const severityTone: Record<string, Tone> = {
  critical: 'danger',
  high: 'danger',
  medium: 'warn',
  low: 'ok',
  info: 'info',
};

export function SeverityBadge({ severity }: { severity?: string | null }) {
  const key = (severity || '').toLowerCase();
  const tone = severityTone[key] ?? 'neutral';
  return <Badge tone={tone}>{severity || '未知'}</Badge>;
}

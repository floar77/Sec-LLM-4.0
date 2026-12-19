'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { Badge, SeverityBadge } from '@/components/ui/Badge';
import {
  getDashboardStats,
  getLogRecords,
  type DashboardStatsResponse,
  type LogRecord,
  type SecurityScore,
} from '@/lib/api';
import { cn } from '@/lib/cn';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const DONUT_COLORS = ['#38d8ff', '#ff5f6d', '#fbbf24', '#2f7dff', '#34d399', '#7f93aa'];

const scoreColor = (v: number | undefined) =>
  v == null ? '#7f93aa' : v >= 80 ? '#34d399' : v >= 60 ? '#fbbf24' : '#ff5f6d';

function StatTile({
  label,
  value,
  hint,
  valueClass,
  valueStyle,
}: {
  label: string;
  value: string | number;
  hint: string;
  valueClass?: string;
  valueStyle?: React.CSSProperties;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-ink-900/70 px-4 py-3 backdrop-blur">
      <span className="absolute inset-y-0 left-0 w-0.5 bg-gradient-to-b from-accent to-accent-strong shadow-glow" />
      <div className="text-xs text-slate-500">{label}</div>
      <div className={cn('mt-1 text-2xl font-bold leading-none', valueClass)} style={valueStyle}>{value}</div>
      <div className="mt-1 text-[11px] text-slate-500">{hint}</div>
    </div>
  );
}

function Panel({
  title,
  sub,
  className,
  children,
}: {
  title: string;
  sub?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-ink-900/70 p-4 backdrop-blur',
        className
      )}
    >
      <header className="mb-3 flex items-center gap-2">
        <span className="h-2 w-2 rounded-[2px] bg-accent shadow-glow" />
        <h2 className="text-sm font-semibold">{title}</h2>
        {sub ? <span className="ml-auto text-[11px] text-slate-500">{sub}</span> : null}
      </header>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [chartData, setChartData] = useState<Array<{ time: string; threats: number }>>([]);
  const [score, setScore] = useState<SecurityScore | null>(null);
  const [logs, setLogs] = useState<LogRecord[]>([]);

  const load = async () => {
    try {
      const s = await getDashboardStats();
      setStats(s);
      setScore(s.security_score ?? null);
      setChartData((s.chart_data || []).map((p) => ({ time: p.time, threats: p.value })));
    } catch {
      setStats(null);
      setScore(null);
      setChartData([]);
    }
    try {
      const r = await getLogRecords(50, 0);
      if (r.status === 'success') setLogs(r.records || []);
    } catch {
      setLogs([]);
    }
  };

  useEffect(() => {
    if (!localStorage.getItem('user')) {
      router.push('/login');
      return;
    }
    void load();
  }, [router]);

  const attackTypes = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of logs) {
      const key = l.attack_type || '未知';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [logs]);

  const sourceTop = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of logs) {
      const key = l.source_ip || '—';
      map.set(key, (map.get(key) || 0) + 1);
    }
    const list = Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = list[0]?.[1] || 1;
    return list.map(([ip, n]) => ({ ip, n, pct: Math.round((n / max) * 100) }));
  }, [logs]);

  const scoreValue = typeof score?.score === 'number' ? score.score : undefined;
  const scoreColorValue = scoreColor(scoreValue);

  return (
    <AppShell>
      <div className="mx-auto flex max-w-[1500px] flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <StatTile
            label="风险评分"
            value={scoreValue ?? '—'}
            hint={score?.grade || '/ 100'}
            valueStyle={scoreValue != null ? { color: scoreColorValue } : undefined}
          />
          <StatTile
            label="活跃威胁"
            value={stats?.active_threats ?? '—'}
            hint="实时攻击事件"
            valueClass="text-danger"
          />
          <StatTile
            label="在线用户"
            value={stats?.online_users ?? '—'}
            hint="团队在线"
            valueClass="text-ok"
          />
          <StatTile
            label="系统负载"
            value={typeof stats?.system_load === 'number' ? `${stats.system_load}%` : '—'}
            hint="cpu / mem"
          />
          <StatTile
            label="今日事件"
            value={stats?.total_events ?? '—'}
            hint="累计审计"
            valueClass="text-warn"
          />
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[1fr_320px]">
          <div className="grid min-h-0 grid-rows-[1.35fr_1fr] gap-3">
            <Panel title="威胁趋势" sub="24H">
              <div className="h-64 w-full md:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="threatGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38d8ff" stopOpacity={0.85} />
                        <stop offset="95%" stopColor="#38d8ff" stopOpacity={0.06} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#16324a" />
                    <XAxis dataKey="time" stroke="#7f93aa" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#7f93aa" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: '#0e1622',
                        border: '1px solid #16324a',
                        borderRadius: 8,
                        color: '#e8f1fa',
                      }}
                    />
                    <Area type="monotone" dataKey="threats" stroke="#38d8ff" strokeWidth={2} fill="url(#threatGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <div className="grid min-h-0 grid-cols-1 gap-3 md:grid-cols-2">
              <Panel title="攻击类型分布">
                <div className="flex min-h-0 flex-1 items-center gap-4">
                  <div className="h-28 w-28 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={attackTypes.length ? attackTypes : [{ name: '暂无', value: 1 }]}
                          dataKey="value"
                          innerRadius={34}
                          outerRadius={52}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {(attackTypes.length ? attackTypes : [{ name: '暂无', value: 1 }]).map((_, i) => (
                            <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs text-slate-400">
                    {attackTypes.length ? (
                      attackTypes.map((t, i) => (
                        <div key={t.name} className="flex items-center gap-2">
                          <i
                            className="inline-block h-2 w-2 rounded-[2px]"
                            style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }}
                          />
                          <span className="truncate">{t.name}</span>
                          <span className="ml-auto">{t.value}</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-slate-500">暂无攻击数据</span>
                    )}
                  </div>
                </div>
              </Panel>

              <Panel title="来源 TOP">
                <div className="flex min-h-0 flex-1 flex-col justify-center gap-2.5">
                  {sourceTop.length ? (
                    sourceTop.map((s) => (
                      <div key={s.ip} className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="w-24 truncate font-mono">{s.ip}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-accent-strong to-accent"
                            style={{ width: `${s.pct}%` }}
                          />
                        </div>
                        <span className="w-8 text-right">{s.n}</span>
                      </div>
                    ))
                  ) : (
                    <span className="text-slate-500">暂无来源数据</span>
                  )}
                </div>
              </Panel>
            </div>
          </div>

          <div className="grid min-h-0 grid-rows-[auto_1fr] gap-3">
            <Panel title="最近告警">
              <div className="overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500">
                      <th className="pb-2 pr-2 font-medium">时间</th>
                      <th className="pb-2 pr-2 font-medium">类型</th>
                      <th className="pb-2 font-medium">状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.slice(0, 6).map((l) => (
                      <tr key={l.id} className="border-t border-line">
                        <td className="py-2 pr-2 text-slate-400">
                          {l.upload_time ? new Date(l.upload_time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '-'}
                        </td>
                        <td className="py-2 pr-2">{l.attack_type || '—'}</td>
                        <td className="py-2">
                          <Badge tone={l.status === 'unresolved' ? 'danger' : l.status === 'resolved' ? 'ok' : 'neutral'}>
                            {l.status === 'unresolved' ? '未处理' : l.status === 'resolved' ? '已处理' : l.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {!logs.length ? (
                      <tr>
                        <td colSpan={3} className="py-4 text-center text-slate-500">暂无告警</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </Panel>

            <Panel title="安全评分">
              <div className="flex min-h-0 flex-1 items-center gap-5">
                <div className="relative grid h-24 w-24 shrink-0 place-items-center">
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background: `conic-gradient(${scoreColorValue} ${scoreValue ?? 0}%, #24344b ${scoreValue ?? 0}% 100%)`,
                      WebkitMask: 'radial-gradient(farthest-side, transparent 66%, #000 67%)',
                      mask: 'radial-gradient(farthest-side, transparent 66%, #000 67%)',
                    }}
                  />
                  <span className="text-2xl font-bold" style={{ color: scoreColorValue }}>
                    {scoreValue ?? '—'}
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5 text-xs text-slate-400">
                  <div className="flex justify-between">
                    <span>等级</span>
                    <SeverityBadge severity={score?.grade} />
                  </div>
                  {score?.penalties?.length ? (
                    score.penalties.slice(0, 3).map((p) => (
                      <div key={p.reason} className="flex justify-between gap-2">
                        <span className="truncate">{p.reason} ×{p.count}</span>
                        <span className="text-danger">−{p.points}</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-500">暂无扣分项</div>
                  )}
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Activity, Bot } from 'lucide-react';
import AgentTaskPanel from '@/components/AgentTaskPanel';
import AgentLogStream from '@/components/AgentLogStream';
import {
  createAgentStream,
  getAgentReport,
  getAgentStatus,
  listAgentSessions,
} from '@/lib/agent-api';
import { logout } from '@/lib/api';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { cn } from '@/lib/cn';

interface SessionRow {
  id: string;
  status: string;
  target?: string;
}

export default function AgentPage() {
  const router = useRouter();
  const [isAuth, setIsAuth] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [findingsCount, setFindingsCount] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  useEffect(() => {
    if (!localStorage.getItem('user')) {
      router.push('/login');
      return;
    }
    setIsAuth(true);
    listAgentSessions()
      .then((data) => {
        const recent = (data.sessions || []) as SessionRow[];
        setSessions(recent);
        const saved = sessionStorage.getItem('agent_session_id');
        const selected =
          recent.find((s) => s.id === saved) || recent.find((s) => s.status === 'running');
        if (selected) setSessionId(selected.id);
      })
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    if (!isAuth || !sessionId) return;
    sessionStorage.setItem('agent_session_id', sessionId);
    let active = true;
    let stream: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let reconnects = 0;
    setLogs([]);
    setReport(null);

    const showReport = async () => {
      try {
        const result = await getAgentReport(sessionId);
        if (active) setReport(result.report);
      } catch {
        // status and logs remain available if report loading fails
      }
    };

    const recover = (error: string) => {
      if (!active) return;
      stream?.abort();
      if (error.includes('401')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        void logout();
        router.push('/login');
        return;
      }
      setStatus('reconnecting');
      setLogs((previous) =>
        previous[previous.length - 1] === `[STREAM] ${error}`
          ? previous
          : [...previous, `[STREAM] ${error}`]
      );
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void syncStatus();
      }, 3000);
    };

    const refreshSessions = async () => {
      try {
        const data = await listAgentSessions();
        setSessions((data.sessions || []) as SessionRow[]);
      } catch {
        // ignore
      }
    };

    const syncStatus = async () => {
      try {
        const data = await getAgentStatus(sessionId);
        if (!active) return;
        setStatus(data.status);
        setFindingsCount(data.findings_count);
        setLogs(data.logs || []);
        if (data.status !== 'running') {
          void refreshSessions();
          await showReport();
          return;
        }
        if (reconnects >= 5) {
          setStatus('disconnected');
          setLogs((previous) => [...previous, '[STREAM] 重连次数已达上限，请刷新页面']);
          return;
        }
        reconnects += 1;
        setStatus('reconnecting');
        setLogs([]);
        stream = createAgentStream(
          sessionId,
          (message) => {
            if (active) setLogs((previous) => [...previous, message]);
          },
          async (finalStatus, count) => {
            if (!active) return;
            setStatus(finalStatus);
            setFindingsCount(count);
            void refreshSessions();
            await showReport();
          },
          recover
        );
      } catch (error: any) {
        recover(error.message || 'Status connection lost');
      }
    };

    void syncStatus();
    return () => {
      active = false;
      stream?.abort();
      if (timer) clearTimeout(timer);
    };
  }, [isAuth, sessionId, router]);

  const refreshSessions = async () => {
    try {
      const data = await listAgentSessions();
      setSessions((data.sessions || []) as SessionRow[]);
    } catch {
      // ignore
    }
  };

  const handleTaskStart = (sid: string) => {
    setSessionId(sid);
    setLogs([]);
    setStatus('running');
    setFindingsCount(0);
    setReport(null);
    void refreshSessions();
  };

  if (!isAuth) return null;

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <div className="flex items-center gap-2 text-slate-400">
            <Bot className="h-4 w-4" />
            <span className="text-xs">Agent 控制台</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-100">Agent 控制台</h1>
            {sessionId ? <Badge tone="accent">{sessionId}</Badge> : null}
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="space-y-6">
            <Card>
              <CardHeader title="新建任务" description="提交扫描 / 代码审计 / 综合任务" />
              <CardBody>
                <AgentTaskPanel
                  onTaskStart={handleTaskStart}
                  running={status === 'running' || status === 'reconnecting'}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="最近任务" description="点击切换查看" />
              <CardBody className="space-y-1">
                {sessions.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">暂无任务记录</p>
                ) : null}
                {sessions.slice(0, 10).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSessionId(s.id)}
                    className={cn(
                      'w-full rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                      sessionId === s.id
                        ? 'bg-accent/10 text-accent-dim'
                        : 'text-slate-400 hover:bg-ink-800 hover:text-slate-200'
                    )}
                  >
                    <span
                      className={cn(
                        'mr-1.5 inline-block h-1.5 w-1.5 rounded-full',
                        s.status === 'completed'
                          ? 'bg-ok'
                          : s.status === 'running'
                          ? 'bg-warn'
                          : 'bg-slate-500'
                      )}
                    />
                    {(s.target || s.id).slice(0, 28)}
                  </button>
                ))}
              </CardBody>
            </Card>
          </div>

          <div className="space-y-6">
            <AgentLogStream logs={logs} status={status} findingsCount={findingsCount} />

            {report ? (
              <Card>
                <CardHeader
                  title={
                    <span className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-accent" />
                      报告
                    </span>
                  }
                />
                <CardBody>
                  <div className="mono whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                    {report}
                  </div>
                </CardBody>
              </Card>
            ) : null}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

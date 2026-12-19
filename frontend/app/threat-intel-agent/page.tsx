'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Activity, Globe, Radar, ShieldAlert } from 'lucide-react';
import LLMProviderToggle from '@/components/LLMProviderToggle';
import { AppShell } from '@/components/AppShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  enrichThreatIntel,
  type ThreatIntelEnrichResponse,
  type ThreatIntelIocType,
} from '@/lib/api';

const IOC_PATTERNS = {
  ipv4: /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/,
  md5: /^[a-fA-F0-9]{32}$/,
  sha256: /^[a-fA-F0-9]{64}$/,
  domain: /^(?!:\/\/)([a-zA-Z0-9-_]+\.)*[a-zA-Z0-9][a-zA-Z0-9-_]+\.[a-zA-Z]{2,11}?$/,
};

const isValidIPv4 = (value: string) => {
  if (!IOC_PATTERNS.ipv4.test(value)) return false;
  const parts = value.split('.').map((n) => Number(n));
  return parts.length === 4 && parts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255);
};

const detectIocType = (input: string): ThreatIntelIocType | 'unknown' => {
  const value = input.trim();
  if (!value) return 'unknown';
  if (isValidIPv4(value)) return 'ip';
  if (IOC_PATTERNS.md5.test(value)) return 'md5';
  if (IOC_PATTERNS.sha256.test(value)) return 'sha256';
  if (IOC_PATTERNS.domain.test(value)) return 'domain';
  return 'unknown';
};

export default function ThreatIntelAgentPage() {
  const router = useRouter();
  const [iocInput, setIocInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enrichResult, setEnrichResult] = useState<ThreatIntelEnrichResponse | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportOutput, setReportOutput] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);

  const detectedType = useMemo(() => detectIocType(iocInput), [iocInput]);

  useEffect(() => {
    if (!localStorage.getItem('user')) {
      router.push('/login');
    }
  }, [router]);

  const streamReport = async (result: ThreatIntelEnrichResponse) => {
    setReportLoading(true);
    setReportError(null);
    setReportOutput('');
    try {
      const backendBaseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');
      const response = await fetch(`${backendBaseUrl}/api/security-tools/threat-intel/report`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ioc: result.normalized_ioc,
          detected_type: result.detected_type,
          enrichment: result.enrichment,
        }),
      });
      if (!response.ok) throw new Error(response.statusText);
      if (!response.body) throw new Error('No response body');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let content = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        content += decoder.decode(value, { stream: true });
        setReportOutput(content);
      }
      localStorage.setItem(
        'cyberguard_threat_intel_report',
        JSON.stringify({
          ioc: result.normalized_ioc,
          detectedType: result.detected_type,
          verdict: result.verdict,
          score: result.total_score,
          sourceHits: result.source_hits,
          enrichment: result.enrichment,
          reportText: content,
          savedAt: new Date().toISOString(),
        })
      );
    } catch (err: any) {
      setReportError(err?.message || '报告生成失败');
    } finally {
      setReportLoading(false);
    }
  };

  const handleAnalyze = async () => {
    const value = iocInput.trim();
    if (!value) return;
    setLoading(true);
    setError(null);
    setEnrichResult(null);
    setReportOutput('');
    setReportError(null);
    try {
      const result = await enrichThreatIntel(value, 'auto');
      setEnrichResult(result);
      await streamReport(result);
    } catch (err: any) {
      setError(err?.response?.data?.detail || '情报富化失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-slate-400">
              <Radar className="h-4 w-4" />
              <span className="text-xs">威胁情报</span>
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-100">威胁情报自动化研判</h1>
            <p className="mt-1 text-sm text-slate-400">输入 IOC 自动富化情报，并生成中文研判报告</p>
          </div>
          <LLMProviderToggle
            onAuthExpired={() => {
              window.localStorage.removeItem('token');
              window.localStorage.removeItem('user');
              router.push('/login');
            }}
          />
        </header>

        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-accent" />
                IOC 自动识别与情报富化
              </span>
            }
          />
          <CardBody className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                value={iocInput}
                onChange={(e) => setIocInput(e.target.value)}
                placeholder="输入可疑 IP / 域名 / MD5 / SHA256"
                className="flex-1"
              />
              <Button loading={loading} disabled={!iocInput.trim()} onClick={() => void handleAnalyze()}>
                开始研判
              </Button>
            </div>
            <div className="text-sm text-slate-400">
              检测类型：
              <Badge tone={detectedType === 'unknown' ? 'warn' : 'accent'} className="ml-2">
                {detectedType}
              </Badge>
            </div>
            {error ? <p className="text-sm text-danger-dim">{error}</p> : null}
          </CardBody>
        </Card>

        {enrichResult ? (
          <Card>
            <CardHeader title="富化结果" />
            <CardBody className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['IOC 类型', enrichResult.detected_type],
                  ['风险评分', `${enrichResult.total_score} / 100`],
                  ['判定结果', enrichResult.verdict],
                  ['命中源', String(enrichResult.source_hits)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-line bg-ink-950/60 p-3">
                    <div className="text-xs text-slate-500">{label}</div>
                    <div className="mt-1 text-sm font-semibold text-slate-100">{value}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-line bg-ink-950/60 p-4 text-sm text-slate-300">
                <div>标准化摘要：{enrichResult.enrichment.summary || '无'}</div>
                <div className="mt-2">
                  标签：
                  {enrichResult.enrichment.tags?.length
                    ? enrichResult.enrichment.tags.map((tag) => (
                        <Badge key={tag} tone="info" className="mr-1.5">
                          {tag}
                        </Badge>
                      ))
                    : '无'}
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {Object.entries(enrichResult.source_status || {}).map(([source, statusObj]) => (
                  <div key={source} className="rounded-lg border border-line bg-ink-950/60 p-3">
                    <div className="flex items-center gap-2 text-sm text-slate-100">
                      <Globe className="h-4 w-4 text-accent" />
                      <span className="font-medium">{source}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">状态：{statusObj.status}</div>
                    {statusObj.reason ? (
                      <div className="mt-1 text-xs text-slate-500">原因：{statusObj.reason}</div>
                    ) : null}
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        ) : null}

        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-accent" />
                AI 研判报告
              </span>
            }
          />
          <CardBody>
            {reportError ? <p className="mb-2 text-sm text-danger-dim">{reportError}</p> : null}
            <pre className="mono min-h-[260px] whitespace-pre-wrap break-words rounded-lg border border-line bg-ink-950 px-4 py-3 text-sm text-slate-200">
              {reportOutput ||
                (reportLoading
                  ? '正在生成研判报告...'
                  : '完成情报富化后将自动生成研判报告。')}
            </pre>
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}

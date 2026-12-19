'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Shield, XCircle } from 'lucide-react';
import { verifyEmail } from '@/lib/api';
import { Button } from '@/components/ui/Button';

function VerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [tokenInput, setTokenInput] = useState(token || '');
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState('正在验证您的邮箱，请稍候...');

  const runVerify = async (verifyToken: string) => {
    if (!verifyToken) {
      setSuccess(false);
      setMessage('请输入激活令牌。');
      setLoading(false);
      return;
    }

    try {
      const res = await verifyEmail(verifyToken);
      setSuccess(true);
      setMessage(res.message || '账户激活成功！现在可以登录了。');
    } catch (err: any) {
      setSuccess(false);
      setMessage(err.response?.data?.detail || '验证失败，链接可能已过期。');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const run = async () => {
      if (!token) {
        setSuccess(false);
        setMessage('未检测到链接令牌，可手动粘贴邮件中的激活令牌完成验证。');
        setLoading(false);
        return;
      }
      await runVerify(token);
    };
    void run();
  }, [token]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 px-6">
      <div className="w-full max-w-lg rounded-2xl border border-line bg-ink-900 p-8 shadow-panel">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-accent/30 bg-accent/10">
            <Shield className="h-5 w-5 text-accent" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-100">邮箱验证</h1>
            <p className="text-xs text-slate-400">Sec-LLM 账户激活流程</p>
          </div>
        </div>

        <div
          className={
            'mb-6 flex items-start gap-3 rounded-xl border p-4 ' +
            (loading
              ? 'border-accent/30 bg-accent/10'
              : success
              ? 'border-ok/30 bg-ok/10'
              : 'border-danger/30 bg-danger/10')
          }
        >
          {loading ? (
            <span className="mt-0.5 h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          ) : success ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ok-dim" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger-dim" />
          )}
          <p className="text-sm text-slate-200">{message}</p>
        </div>

        {!success ? (
          <div className="mb-6">
            <label htmlFor="manualToken" className="mb-1.5 block text-sm text-slate-300">
              手动激活令牌
            </label>
            <textarea
              id="manualToken"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="粘贴邮件中的 token（eyJ...）"
              rows={4}
              className="mono w-full rounded-lg border border-line bg-ink-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-accent/70 focus:outline-none focus:ring-2 focus:ring-accent/25"
            />
            <Button
              type="button"
              variant="secondary"
              className="mt-3 w-full"
              loading={loading}
              disabled={!tokenInput.trim()}
              onClick={() => {
                setLoading(true);
                void runVerify(tokenInput.trim());
              }}
            >
              手动激活
            </Button>
          </div>
        ) : null}

        <Button type="button" className="w-full" onClick={() => router.push('/login')}>
          返回登录
        </Button>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-ink-950">
          <div className="animate-pulse text-accent">加载中...</div>
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}

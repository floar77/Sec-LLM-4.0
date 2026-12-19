'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { login, resendVerification } from '@/lib/api';
import { AuthShell } from '@/components/AuthShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showResendBox, setShowResendBox] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await login({ username, password });
      localStorage.removeItem('cyberguard_chat_history');
      localStorage.removeItem('cyberguard_log_analysis');
      localStorage.removeItem('cyberguard_latest_log_report');
      localStorage.removeItem('token');
      localStorage.setItem('user', JSON.stringify(response.user));
      router.push('/');
    } catch (err: any) {
      const detail = err.response?.data?.detail || '登录失败，请检查用户名和密码';
      setError(detail);
      if (typeof detail === 'string' && detail.includes('账户未激活')) {
        setShowResendBox(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setResendError('');
    setResendMessage('');
    setResendLoading(true);
    try {
      const res = await resendVerification(verifyEmail);
      setResendMessage(res.message || '验证邮件已发送，请查收。');
    } catch (err: any) {
      setResendError(err.response?.data?.detail || '发送失败，请稍后重试');
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <AuthShell title="欢迎回来" subtitle="输入凭据以访问安全协作平台">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="username" className="mb-1.5 block text-sm text-slate-300">
            用户名
          </label>
          <Input
            id="username"
            icon={<User className="h-4 w-4" />}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="请输入用户名"
            autoComplete="username"
            required
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm text-slate-300">
            密码
          </label>
          <Input
            id="password"
            icon={<Lock className="h-4 w-4" />}
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="请输入密码"
            autoComplete="current-password"
            required
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="rounded p-1 text-slate-400 hover:text-slate-200"
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
        </div>

        {error ? (
          <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger-dim">
            {error}
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => {
            setShowResendBox((v) => !v);
            setResendError('');
            setResendMessage('');
          }}
          className="text-xs text-accent hover:text-accent-dim"
        >
          收不到邮件或账号未激活？重发验证邮件
        </button>

        {showResendBox ? (
          <div className="space-y-3 rounded-lg border border-line bg-ink-900 p-3">
            <label htmlFor="verifyEmail" className="block text-sm text-slate-300">
              注册邮箱
            </label>
            <Input
              id="verifyEmail"
              icon={<Mail className="h-4 w-4" />}
              type="email"
              value={verifyEmail}
              onChange={(e) => setVerifyEmail(e.target.value)}
              placeholder="注册时使用的邮箱"
            />
            {resendError ? <p className="text-xs text-danger-dim">{resendError}</p> : null}
            {resendMessage ? <p className="text-xs text-ok-dim">{resendMessage}</p> : null}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
              loading={resendLoading}
              disabled={!verifyEmail}
              onClick={handleResendVerification}
            >
              发送验证邮件
            </Button>
          </div>
        ) : null}

        <Button type="submit" className="w-full" loading={isLoading}>
          安全登录
        </Button>

        <p className="text-center text-sm text-slate-400">
          没有账户？{' '}
          <a href="/register" className="text-accent hover:text-accent-dim">
            立即注册
          </a>
        </p>
      </form>
    </AuthShell>
  );
}
